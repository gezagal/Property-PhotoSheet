import './style.css';
import { registerSW } from 'virtual:pwa-register';
import {
  allLabels,
  BUILT_IN_LABELS,
  DEFAULT_TEMPLATES,
  normalizeCustomLabels,
  normalizeTemplates,
  rankLabels,
  type PhotoTemplates,
  type TemplateName,
} from './labels';
import { buildPdf, formatAddress } from './pdf';
import { prepareImage } from './images';
import {
  getCurrentCoordinates,
  geocodeAddress,
  readPhotoCoordinates,
  reverseGeocode,
  type Coordinates,
} from './geolocation';
import { lookupHrsz, type HrszCandidate } from './hrsz';
import {
  loadCustomLabels,
  loadLocal,
  loadTemplates,
  saveCustomLabels,
  saveLocal,
  saveTemplates,
  type SessionData,
  type StoredPhoto,
} from './storage';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

interface JsonFileHandle {
  getFile(): Promise<File>;
}

interface FilePickerWindow extends Window {
  showOpenFilePicker?: (options: {
    multiple: boolean;
    excludeAcceptAllOption: boolean;
    types: Array<{
      description: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<JsonFileHandle[]>;
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Hiányzó felületi elem: #${id}`);
  return element as T;
}

const addressInput = byId<HTMLInputElement>('address');
const useCurrentLocationButton = byId<HTMLButtonElement>('useCurrentLocation');
const usePhotoLocationButton = byId<HTMLButtonElement>('usePhotoLocation');
const hrszInput = byId<HTMLInputElement>('hrsz');
const hrszCandidatesSelect = byId<HTMLSelectElement>('hrszCandidates');
const photoInput = byId<HTMLInputElement>('photoInput');
const sessionInput = byId<HTMLInputElement>('sessionInput');
const photoList = byId('photoList');
const miniPreview = byId('miniPreview');
const statusElement = byId('status');
const toast = byId('toast');
const requiredPhotoToast = byId('requiredPhotoToast');
byId('acknowledgeRequiredPhotos').addEventListener('click', () => {
  requiredPhotoToast.hidden = true;
});
const previewDialog = byId<HTMLDialogElement>('previewDialog');
const previewPages = byId('previewPages');
const orderDialog = byId<HTMLDialogElement>('orderDialog');
const orderDialogContent = byId('orderDialogContent');
const selectedPhotoCount = byId('selectedPhotoCount');
const labelsDialog = byId<HTMLDialogElement>('labelsDialog');
const templatesDialog = byId<HTMLDialogElement>('templatesDialog');
const customLabelInput = byId<HTMLInputElement>('customLabelInput');
const customLabelsList = byId('customLabelsList');
const templateItems = byId('templateItems');
const templateTabTitle = byId('templateTabTitle');
const templateItemCount = byId('templateItemCount');
const captionLabels = byId<HTMLDataListElement>('captionLabels');
const builtInLabels = byId('builtInLabels');
const saveSessionButton = byId<HTMLButtonElement>('saveSession');
const openOrderEditorButton = byId<HTMLButtonElement>('openOrderEditor');
const clearPhotosButton = byId<HTMLButtonElement>('clearPhotos');
const aiCaptionSuggestionsButton = byId<HTMLButtonElement>('aiCaptionSuggestions');
const aiSuggestionsMenu = byId('aiSuggestionsMenu');
const suggestWithOpenAiButton = byId<HTMLButtonElement>('suggestWithOpenAi');
const newWorkButton = byId<HTMLButtonElement>('newWork');
const loadingOverlay = byId('loadingOverlay');
const loadingProgress = byId('loadingProgress');
const loadingTitle = byId('loadingTitle');
const photoUploadCard = byId('photoUploadCard');
const dropZone = byId<HTMLButtonElement>('pickPhotos');
const openCameraButton = byId<HTMLButtonElement>('openCamera');
const cameraDialog = byId<HTMLDialogElement>('cameraDialog');
const cameraPreview = byId<HTMLVideoElement>('cameraPreview');
const cameraStatus = byId('cameraStatus');
const cameraPhotos = byId('cameraPhotos');
const capturePhotoButton = byId<HTMLButtonElement>('capturePhoto');
const restartCameraButton = byId<HTMLButtonElement>('restartCamera');
const checkRequiredButton = byId<HTMLButtonElement>('checkRequiredPhotos');
const cancelRequiredButton = byId<HTMLButtonElement>('cancelRequiredCheck');
const requiredCheckStatus = byId('requiredCheckStatus');
const togglePhotoUploadButton = byId<HTMLButtonElement>('togglePhotoUpload');
const scrollToTopButton = byId<HTMLButtonElement>('scrollToTop');
const scrollToBottomButton = byId<HTMLButtonElement>('scrollToBottom');
const settingsButton = byId<HTMLButtonElement>('settingsButton');
const settingsMenu = byId('settingsMenu');

let photos: StoredPhoto[] = [];
let customLabels: string[] = [];
let templates: PhotoTemplates = normalizeTemplates(undefined);
let activeTemplate: TemplateName = 'lakás';
let photoUploadExpanded = true;
let previousPhotoCount = 0;
let saveTimer = 0;
let toastTimer = 0;
let draggedPhotoId: string | null = null;
let draggedPhotoIds: string[] = [];
let orderDropTarget: { id: string; after: boolean } | null = null;
let orderDragSlots: Array<{ left: number; top: number; width: number; height: number }> = [];
let orderDragPointer: { x: number; y: number } | null = null;
let photoDragContainer: HTMLElement | null = null;
const selectedPhotoIds = new Set<string>();
let draggedTemplateItem: { name: TemplateName; index: number } | null = null;
let orderAutoScrollFrame = 0;
let orderAutoScrollSpeed = 0;
let deferredInstall: BeforeInstallPromptEvent | null = null;
let lockedScrollPosition = 0;
let suggestingCaptions = false;
let resolvingLocation = false;
let resolvingAddressHrsz = false;
let hrszCandidates: HrszCandidate[] = [];
let hrszGpsAccuracy = 0;
let hrszLookupSource: 'GPS' | 'cím' = 'GPS';
let addressLookupGeneration = 0;
let cameraStream: MediaStream | null = null;
let cameraGeneration = 0;
let cameraWakeLock: WakeLockSentinel | null = null;
let requiredCheckController: AbortController | null = null;
let lastCheckedPhotoIds: string[] | null = null;

interface ImportItem {
  index: number;
  name: string;
  status: 'pending' | 'success' | 'error';
  photoId?: string;
  error?: string;
  warning?: string;
}

interface ImportProgress {
  status: 'idle' | 'running' | 'completed';
  total: number;
  processed: number;
  items: ImportItem[];
}

let importProgress: ImportProgress = { status: 'idle', total: 0, processed: 0, items: [] };

const ORDER_AUTO_SCROLL_ZONE = 140;
const ORDER_AUTO_SCROLL_MAX_SPEED = 22;
const reducedPhotoMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const photoMoveAnimations = new Map<HTMLElement, Animation>();

function capturePhotoPositions(container: HTMLElement): Map<string, { left: number; top: number }> {
  const bounds = container.getBoundingClientRect();
  const positions = new Map<string, { left: number; top: number }>();
  container.querySelectorAll<HTMLElement>('[data-photo-id]:not(.dragging)').forEach((item) => {
    const rect = item.getBoundingClientRect();
    if (item.dataset.photoId && rect.width && rect.height) {
      positions.set(item.dataset.photoId, { left: rect.left - bounds.left, top: rect.top - bounds.top });
    }
  });
  return positions;
}

function animatePhotoPositions(
  container: HTMLElement,
  previous: Map<string, { left: number; top: number }>,
): void {
  photoMoveAnimations.forEach((animation, item) => {
    if (container.contains(item) || !item.isConnected) {
      animation.cancel();
      photoMoveAnimations.delete(item);
    }
  });
  if (reducedPhotoMotion.matches) return;
  const bounds = container.getBoundingClientRect();
  container.querySelectorAll<HTMLElement>('[data-photo-id]:not(.dragging)').forEach((item) => {
    const from = previous.get(item.dataset.photoId ?? '');
    if (!from) return;
    const rect = item.getBoundingClientRect();
    const x = from.left - (rect.left - bounds.left);
    const y = from.top - (rect.top - bounds.top);
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
    const animation = item.animate(
      [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }],
      { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    photoMoveAnimations.set(item, animation);
    animation.onfinish = () => {
      if (photoMoveAnimations.get(item) === animation) photoMoveAnimations.delete(item);
    };
  });
}

function renderReorderedPhotos(): void {
  const containers = [miniPreview, photoList];
  const positions = containers.map(capturePhotoPositions);
  renderPhotos();
  containers.forEach((container, index) => animatePhotoPositions(container, positions[index]));
}

reducedPhotoMotion.addEventListener('change', () => {
  if (!reducedPhotoMotion.matches) return;
  photoMoveAnimations.forEach((animation) => animation.cancel());
  photoMoveAnimations.clear();
});

function currentSession(): SessionData {
  return {
    version: 3,
    address: addressInput.value.trim(),
    hrsz: hrszInput.value.trim(),
    photos,
    customLabels,
    templates: normalizeTemplates(templates),
    updatedAt: Date.now(),
  };
}

function notify(text: string): void {
  window.clearTimeout(toastTimer);
  toast.textContent = text;
  toast.classList.add('show');
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2200);
}

function showLoadingOverlay(current: number, total: number, title = 'Képek betöltése…'): void {
  loadingTitle.textContent = title;
  loadingProgress.textContent = `${current} / ${total}`;
  loadingOverlay.hidden = false;
  document.body.classList.add('loading');
}

function hideLoadingOverlay(): void {
  loadingOverlay.hidden = true;
  document.body.classList.remove('loading');
}

function lockPageScroll(): void {
  if (document.body.classList.contains('modal-open')) return;
  lockedScrollPosition = window.scrollY;
  document.body.style.top = `-${lockedScrollPosition}px`;
  document.body.classList.add('modal-open');
}

function unlockPageScroll(): void {
  if (document.querySelector('dialog[open]')) return;
  document.body.classList.remove('modal-open');
  document.body.style.removeProperty('top');
  window.scrollTo({ top: lockedScrollPosition, behavior: 'auto' });
}

function openDialog(dialog: HTMLDialogElement): void {
  lockPageScroll();
  try {
    dialog.showModal();
  } catch (error) {
    unlockPageScroll();
    throw error;
  }
}

function updatePageScrollButtons(): void {
  const maximumScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  scrollToTopButton.classList.toggle('visible', window.scrollY > 240);
  scrollToBottomButton.classList.toggle('visible', window.scrollY < maximumScroll - 240);
}

function renderPhotoUploadSection(): void {
  photoUploadCard.classList.toggle('collapsed', !photoUploadExpanded);
  dropZone.hidden = !photoUploadExpanded;
  openCameraButton.hidden = !photoUploadExpanded;
  togglePhotoUploadButton.setAttribute('aria-expanded', String(photoUploadExpanded));
  byId('photoUploadToggleLabel').textContent = photoUploadExpanded ? 'Összecsukás' : 'Kinyitás';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ismeretlen hiba történt.';
}

function scheduleSave(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveLocal(currentSession()).catch((error: unknown) => {
      statusElement.textContent = `Az automatikus mentés nem sikerült: ${errorMessage(error)}`;
      statusElement.className = 'status error';
    });
  }, 350);
}

function createPhotoId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `photo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

function safeSession(value: unknown, fallbackTemplates: PhotoTemplates = templates): SessionData {
  if (!value || typeof value !== 'object') throw new Error('Érvénytelen munkafájl.');
  const candidate = value as Partial<SessionData> & { version?: number };

  if (
    typeof candidate.address !== 'string' ||
    typeof candidate.hrsz !== 'string' ||
    !Array.isArray(candidate.photos) ||
    candidate.photos.length > 150
  ) {
    throw new Error('Érvénytelen vagy túl nagy munkafájl.');
  }

  const validPhotos = candidate.photos.map((photo: unknown): StoredPhoto => {
    if (!photo || typeof photo !== 'object') throw new Error('A munkafájl hibás fotóadatot tartalmaz.');
    const item = photo as Partial<StoredPhoto>;
    if (
      typeof item.dataUrl !== 'string' ||
      !/^data:image\/(jpeg|png|webp);base64,/i.test(item.dataUrl) ||
      item.dataUrl.length > 12_000_000
    ) {
      throw new Error('A munkafájl nem támogatott vagy túl nagy képet tartalmaz.');
    }

    return {
      id: typeof item.id === 'string' && item.id ? item.id : createPhotoId(),
      dataUrl: item.dataUrl,
      caption: typeof item.caption === 'string' ? item.caption.slice(0, 160) : '',
      ...(item.location &&
      Number.isFinite(item.location.latitude) &&
      item.location.latitude >= -90 &&
      item.location.latitude <= 90 &&
      Number.isFinite(item.location.longitude) &&
      item.location.longitude >= -180 &&
      item.location.longitude <= 180
        ? { location: item.location }
        : {}),
    };
  });

  return {
    version: 3,
    address: candidate.address.slice(0, 240),
    hrsz: candidate.hrsz.slice(0, 80),
    photos: validPhotos,
    customLabels: normalizeCustomLabels(candidate.customLabels),
    templates: normalizeTemplates(candidate.templates, fallbackTemplates),
    updatedAt: Date.now(),
  };
}

function safeFileNamePart(value: string, fallback: string, maximumLength: number): string {
  const sanitized = value
    .normalize('NFC')
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._ ]+|[._ ]+$/g, '')
    .slice(0, maximumLength)
    .replace(/[._ ]+$/g, '');
  return sanitized || fallback;
}

function fileName(): string {
  return safeFileNamePart(formatAddress(addressInput.value), 'ingatlan', 140);
}

function pdfFileName(): string {
  const address = fileName();
  const propertyNumber = safeFileNamePart(hrszInput.value, 'hrsz', 70);
  return `${address}_${propertyNumber}_fotolap.pdf`;
}

function validateDetails(): void {
  if (!addressInput.value.trim() || !hrszInput.value.trim()) {
    throw new Error('Add meg a címet és a helyrajzi számot.');
  }
}

function validateDocument(): void {
  validateDetails();
  if (!photos.length) throw new Error('Adj hozzá legalább egy fotót.');
}

function updateStatus(): void {
  if (!photos.length) {
    photoUploadExpanded = true;
  } else if (previousPhotoCount === 0) {
    photoUploadExpanded = false;
  }
  previousPhotoCount = photos.length;
  renderPhotoUploadSection();
  statusElement.textContent = photos.length
    ? `${photos.length} fotó betöltve`
    : '';
  statusElement.className = photos.length ? 'status success' : 'status';
  saveSessionButton.disabled = !addressInput.value.trim() || !hrszInput.value.trim();
  openOrderEditorButton.disabled = photos.length < 2;
  clearPhotosButton.disabled = photos.length === 0;
  updateLocationButtons();
  requestAnimationFrame(updatePageScrollButtons);
}

function movePhoto(fromIndex: number, toIndex: number): void {
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= photos.length ||
    toIndex >= photos.length ||
    fromIndex === toIndex
  ) {
    return;
  }

  const [photo] = photos.splice(fromIndex, 1);
  photos.splice(toIndex, 0, photo);
  selectedPhotoIds.clear();
  renderReorderedPhotos();
  scheduleSave();
}

function photoGroupPlacement(photoIds: string[], targetId: string, after: boolean) {
  const movingIds = new Set(photoIds);
  if (!movingIds.size || movingIds.has(targetId)) return null;

  const movingPhotos = photos.filter((photo) => movingIds.has(photo.id));
  const remainingPhotos = photos.filter((photo) => !movingIds.has(photo.id));
  const targetIndex = remainingPhotos.findIndex((photo) => photo.id === targetId);
  if (!movingPhotos.length || targetIndex < 0) return null;

  const insertionIndex = targetIndex + (after ? 1 : 0);
  const reordered = [...remainingPhotos];
  reordered.splice(insertionIndex, 0, ...movingPhotos);
  if (reordered.every((photo, index) => photo.id === photos[index]?.id)) return null;
  return { reordered, insertionIndex, count: movingPhotos.length };
}

function movePhotoGroup(photoIds: string[], targetId: string, after: boolean): void {
  const placement = photoGroupPlacement(photoIds, targetId, after);
  if (!placement) return;

  photos = placement.reordered;
  selectedPhotoIds.clear();
  renderReorderedPhotos();
  scheduleSave();
}

function clearOrderDropPreview(animate = true): void {
  orderDropTarget = null;
  [miniPreview, photoList].forEach((container) => {
    const positions = animate && container.classList.contains('previewing-drop')
      ? capturePhotoPositions(container) : null;
    container.classList.remove('previewing-drop');
    container.querySelectorAll('.order-drop-placeholder').forEach((item) => item.remove());
    container.querySelectorAll<HTMLElement>('[data-photo-id]').forEach((item) => {
      item.style.removeProperty('order');
    });
    if (positions) animatePhotoPositions(container, positions);
  });
}

function isOutside(element: HTMLElement, event: MouseEvent): boolean {
  const bounds = element.getBoundingClientRect();
  return event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom;
}

function setPhotoDragPreview(event: DragEvent, item: HTMLElement): void {
  if (!event.dataTransfer || reducedPhotoMotion.matches) return;
  const bounds = item.getBoundingClientRect();
  const scale = 1.03;
  const preview = document.createElement('div');
  preview.className = item.classList.contains('photo-row')
    ? 'photo-list photo-drag-preview'
    : 'order-grid photo-drag-preview';
  preview.setAttribute('aria-hidden', 'true');
  preview.inert = true;
  preview.style.width = `${bounds.width * scale}px`;
  preview.style.height = `${bounds.height * scale}px`;
  const clone = item.cloneNode(true);
  if (!(clone instanceof HTMLElement)) return;
  clone.classList.remove('dragging');
  clone.style.width = `${bounds.width}px`;
  clone.style.height = `${bounds.height}px`;
  clone.style.transform = `scale(${scale})`;
  clone.style.transformOrigin = 'top left';
  preview.append(clone);
  document.body.append(preview);
  event.dataTransfer.setDragImage(
    preview,
    (event.clientX - bounds.left) * scale,
    (event.clientY - bounds.top) * scale,
  );
  requestAnimationFrame(() => preview.remove());
}

function beginPhotoDrag(container: HTMLElement, photoIds: string[]): void {
  photoMoveAnimations.forEach((animation) => animation.cancel());
  photoMoveAnimations.clear();
  photoDragContainer = container;
  draggedPhotoIds = photoIds;
  draggedPhotoId = photoIds[0] ?? null;
  const bounds = container.getBoundingClientRect();
  const items = Array.from(container.querySelectorAll<HTMLElement>('[data-photo-id]'));
  orderDragSlots = items.map((item) => {
    const slot = item.getBoundingClientRect();
    return { left: slot.left - bounds.left, top: slot.top - bounds.top, width: slot.width, height: slot.height };
  });
  items.forEach((item) => item.classList.toggle('dragging', photoIds.includes(item.dataset.photoId ?? '')));
}

function showOrderDropPreview(target: HTMLElement, targetId: string, after: boolean): void {
  const container = photoDragContainer;
  if (!container) return;
  if (orderDropTarget?.id === targetId && orderDropTarget.after === after) return;
  const placement = photoGroupPlacement(draggedPhotoIds, targetId, after);
  if (!placement) {
    clearOrderDropPreview();
    return;
  }

  const height = target.getBoundingClientRect().height;
  const positions = capturePhotoPositions(container);
  const items = new Map(
    Array.from(container.querySelectorAll<HTMLElement>('[data-photo-id]'))
      .map((item) => [item.dataset.photoId, item]),
  );
  container.querySelectorAll('.order-drop-placeholder').forEach((item) => item.remove());
  placement.reordered.forEach((photo, index) => {
    if (draggedPhotoIds.includes(photo.id)) {
      const placeholder = document.createElement('div');
      placeholder.className = 'order-drop-placeholder';
      placeholder.style.order = String(index);
      placeholder.style.height = `${height}px`;
      placeholder.setAttribute('aria-hidden', 'true');
      container.append(placeholder);
    } else {
      const item = items.get(photo.id);
      if (item) item.style.order = String(index);
    }
  });
  orderDropTarget = { id: targetId, after };
  container.classList.add('previewing-drop');
  animatePhotoPositions(container, positions);
}

function updateOrderDropPreview(pointerX: number, pointerY: number): void {
  if (!photoDragContainer || !orderDragSlots.length) return;
  orderDragPointer = { x: pointerX, y: pointerY };
  const bounds = photoDragContainer.getBoundingClientRect();
  const x = pointerX - bounds.left;
  const y = pointerY - bounds.top;
  let closestIndex = 0;
  let closestDistance = Infinity;
  // Frozen slots prevent shifted cards from changing the target under a stationary pointer.
  orderDragSlots.forEach((slot, index) => {
    const distance = Math.hypot(x - slot.left - slot.width / 2, y - slot.top - slot.height / 2);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });
  const remainingPhotos = photos.filter((photo) => !draggedPhotoIds.includes(photo.id));
  if (!remainingPhotos.length) return;
  const insertionIndex = Math.min(closestIndex, remainingPhotos.length);
  const targetPhoto = remainingPhotos[Math.min(insertionIndex, remainingPhotos.length - 1)];
  const target = Array.from(photoDragContainer.querySelectorAll<HTMLElement>('[data-photo-id]'))
    .find((item) => item.dataset.photoId === targetPhoto.id);
  if (target) showOrderDropPreview(target, targetPhoto.id, insertionIndex === remainingPhotos.length);
}

function finishOrderDrag(): void {
  stopOrderAutoScroll();
  clearOrderDropPreview();
  draggedPhotoId = null;
  draggedPhotoIds = [];
  orderDragSlots = [];
  orderDragPointer = null;
  photoDragContainer = null;
  [miniPreview, photoList].forEach((container) => {
    container.querySelectorAll('.dragging').forEach((element) => element.classList.remove('dragging'));
  });
}

function updateSelectedPhotoCount(): void {
  const count = selectedPhotoIds.size;
  selectedPhotoCount.textContent = `${count} ${count === 1 ? 'kép kijelölve' : 'kép kijelölve'}`;
}

function togglePhotoSelection(photoId: string): void {
  if (selectedPhotoIds.has(photoId)) selectedPhotoIds.delete(photoId);
  else selectedPhotoIds.add(photoId);
  miniPreview.querySelectorAll<HTMLElement>('.mini-preview-item').forEach((item) => {
    const selected = selectedPhotoIds.has(item.dataset.photoId ?? '');
    item.classList.toggle('selected', selected);
    const button = item.querySelector<HTMLButtonElement>('.mini-preview-select');
    if (!button) return;
    button.textContent = selected ? '✓' : '○';
    button.title = selected ? 'Kijelölés megszüntetése' : 'Kép kijelölése';
    button.setAttribute('aria-checked', String(selected));
  });
  updateSelectedPhotoCount();
}

function stopOrderAutoScroll(): void {
  orderAutoScrollSpeed = 0;
  if (orderAutoScrollFrame) cancelAnimationFrame(orderAutoScrollFrame);
  orderAutoScrollFrame = 0;
}

function runOrderAutoScroll(): void {
  if (!orderAutoScrollSpeed || !orderDialog.open) {
    stopOrderAutoScroll();
    return;
  }
  orderDialogContent.scrollTop += orderAutoScrollSpeed;
  orderAutoScrollFrame = requestAnimationFrame(runOrderAutoScroll);
}

function updateOrderAutoScroll(pointerY: number): void {
  const bounds = orderDialogContent.getBoundingClientRect();
  let speed = 0;

  if (pointerY < bounds.top + ORDER_AUTO_SCROLL_ZONE) {
    const intensity = Math.min(1, (bounds.top + ORDER_AUTO_SCROLL_ZONE - pointerY) / ORDER_AUTO_SCROLL_ZONE);
    speed = -Math.ceil(4 + intensity * (ORDER_AUTO_SCROLL_MAX_SPEED - 4));
  } else if (pointerY > bounds.bottom - ORDER_AUTO_SCROLL_ZONE) {
    const intensity = Math.min(1, (pointerY - (bounds.bottom - ORDER_AUTO_SCROLL_ZONE)) / ORDER_AUTO_SCROLL_ZONE);
    speed = Math.ceil(4 + intensity * (ORDER_AUTO_SCROLL_MAX_SPEED - 4));
  }

  orderAutoScrollSpeed = speed;
  if (speed && !orderAutoScrollFrame) orderAutoScrollFrame = requestAnimationFrame(runOrderAutoScroll);
  if (!speed) stopOrderAutoScroll();
}

function createRowButton(
  symbol: string,
  label: string,
  index: number,
  action: () => void,
  disabled = false,
  subject = 'fotó',
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn';
  if (label === 'Törlés') button.classList.add('delete-photo');
  else button.classList.add('move-photo');
  button.textContent = symbol;
  button.title = label;
  button.disabled = disabled;
  button.setAttribute('aria-label', `${label}: ${index + 1}. ${subject}`);
  button.addEventListener('click', action);
  return button;
}

function renderPhotos(): void {
  clearOrderDropPreview(false);
  photoMoveAnimations.forEach((animation) => animation.cancel());
  photoMoveAnimations.clear();
  photoList.replaceChildren();
  miniPreview.replaceChildren();
  const photoIds = new Set(photos.map((photo) => photo.id));
  selectedPhotoIds.forEach((id) => {
    if (!photoIds.has(id)) selectedPhotoIds.delete(id);
  });
  updateSelectedPhotoCount();
  updateAiSuggestionsAvailability();
  renderCameraPhotos();
  if (lastCheckedPhotoIds && (lastCheckedPhotoIds.length !== photos.length ||
    lastCheckedPhotoIds.some((id, index) => photos[index]?.id !== id))) {
    lastCheckedPhotoIds = null;
    requiredCheckStatus.textContent = 'A fotólista megváltozott; indítsd újra a villanyóra ellenőrzését.';
  }

  for (const [index, photo] of photos.entries()) {
    const row = document.createElement('article');
    row.className = 'photo-row';
    row.draggable = true;
    row.dataset.photoId = photo.id;

    const number = document.createElement('div');
    number.className = 'photo-number';
    number.innerHTML = `<span aria-hidden="true">⠿</span>${index + 1}`;

    const image = document.createElement('img');
    image.src = photo.dataUrl;
    image.alt = photo.caption || `${index + 1}. fotó`;

    let previewBadge: HTMLDivElement | null = null;
    const input = document.createElement('input');
    input.className = 'caption';
    input.setAttribute('list', 'captionLabels');
    input.placeholder = 'Felirat...';
    input.maxLength = 160;
    input.value = photo.caption;
    input.setAttribute('aria-label', `${index + 1}. fotó felirata`);
    input.addEventListener('focus', () => renderLabelOptions(input.value));
    input.addEventListener('input', () => {
      renderLabelOptions(input.value);
      photo.caption = input.value;
      updateAiSuggestionsAvailability();
      image.alt = photo.caption || `${index + 1}. fotó`;
      if (previewBadge) previewBadge.textContent = `${index + 1}. ${photo.caption || '–'}`;
      scheduleSave();
    });

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      createRowButton('↑', 'Feljebb', index, () => movePhoto(index, index - 1), index === 0),
      createRowButton('↓', 'Lejjebb', index, () => movePhoto(index, index + 1), index === photos.length - 1),
      createRowButton('✕', 'Törlés', index, () => {
        photos.splice(index, 1);
        renderPhotos();
        scheduleSave();
      }),
    );

    row.addEventListener('dragstart', (event) => {
      setPhotoDragPreview(event, row);
      beginPhotoDrag(photoList, [photo.id]);
      event.dataTransfer?.setData('text/plain', photo.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    });
    row.addEventListener('dragend', finishOrderDrag);

    row.append(number, image, input, actions);
    photoList.append(row);

    const previewItem = document.createElement('div');
    previewItem.className = 'mini-preview-item';
    previewItem.dataset.photoId = photo.id;
    previewItem.draggable = true;
    const previewImage = document.createElement('img');
    previewImage.src = photo.dataUrl;
    previewImage.alt = photo.caption || `${index + 1}. fotó`;
    previewImage.draggable = false;
    const badge = document.createElement('div');
    badge.className = 'mini-preview-badge';
    badge.textContent = `${index + 1}. ${photo.caption || '–'}`;
    previewBadge = badge;
    const previewActions = document.createElement('div');
    previewActions.className = 'mini-preview-actions';
    previewActions.append(
      createRowButton('↑', 'Feljebb', index, () => movePhoto(index, index - 1), index === 0),
      createRowButton('↓', 'Lejjebb', index, () => movePhoto(index, index + 1), index === photos.length - 1),
    );
    const deletePreviewButton = document.createElement('button');
    deletePreviewButton.type = 'button';
    deletePreviewButton.className = 'mini-preview-control mini-preview-delete';
    deletePreviewButton.textContent = '✕';
    deletePreviewButton.title = 'Kép törlése';
    deletePreviewButton.draggable = false;
    deletePreviewButton.setAttribute('aria-label', `Törlés: ${index + 1}. fotó`);
    deletePreviewButton.addEventListener('pointerdown', (event) => event.stopPropagation());
    deletePreviewButton.addEventListener('dragstart', (event) => event.preventDefault());
    deletePreviewButton.addEventListener('click', (event) => {
      event.stopPropagation();
      if (!window.confirm(`Biztosan törlöd a(z) ${index + 1}. képet?`)) return;
      photos.splice(index, 1);
      renderPhotos();
      scheduleSave();
      notify('Kép törölve.');
      if (!photos.length) orderDialog.close();
    });
    const selectPreviewButton = document.createElement('button');
    selectPreviewButton.type = 'button';
    selectPreviewButton.className = 'mini-preview-control mini-preview-select';
    selectPreviewButton.textContent = selectedPhotoIds.has(photo.id) ? '✓' : '○';
    selectPreviewButton.title = selectedPhotoIds.has(photo.id) ? 'Kijelölés megszüntetése' : 'Kép kijelölése';
    selectPreviewButton.draggable = false;
    selectPreviewButton.setAttribute('role', 'checkbox');
    selectPreviewButton.setAttribute('aria-checked', String(selectedPhotoIds.has(photo.id)));
    selectPreviewButton.setAttribute('aria-label', `Kijelölés: ${index + 1}. fotó`);
    selectPreviewButton.addEventListener('pointerdown', (event) => event.stopPropagation());
    selectPreviewButton.addEventListener('dragstart', (event) => event.preventDefault());
    selectPreviewButton.addEventListener('click', (event) => {
      event.stopPropagation();
      togglePhotoSelection(photo.id);
    });
    let dragged = false;
    previewItem.addEventListener('pointerdown', () => { dragged = false; });
    previewItem.addEventListener('click', (event) => {
      if (dragged || (event.target instanceof Element && event.target.closest('button'))) return;
      togglePhotoSelection(photo.id);
    });
    if (selectedPhotoIds.has(photo.id)) previewItem.classList.add('selected');
    previewItem.append(previewImage, badge, previewActions, deletePreviewButton, selectPreviewButton);
    previewItem.addEventListener('dragstart', (event) => {
      dragged = true;
      setPhotoDragPreview(event, previewItem);
      const movingIds = selectedPhotoIds.has(photo.id)
        ? photos.filter((item) => selectedPhotoIds.has(item.id)).map((item) => item.id)
        : [photo.id];
      beginPhotoDrag(miniPreview, movingIds);
      event.dataTransfer?.setData('text/plain', JSON.stringify(draggedPhotoIds));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    });
    previewItem.addEventListener('dragend', finishOrderDrag);
    miniPreview.append(previewItem);
  }

  const addRow = document.createElement('button');
  addRow.type = 'button';
  addRow.className = 'add-photo-row';
  addRow.innerHTML = '<span class="add-number">+</span><span class="add-box">+</span><span>Új kép hozzáadása</span>';
  addRow.addEventListener('click', () => photoInput.click());
  photoList.append(addRow);

  updateStatus();
}

function renderLabelOptions(query = ''): void {
  captionLabels.replaceChildren(
    ...rankLabels(allLabels(customLabels), query).map((label) => {
      const option = document.createElement('option');
      option.value = label;
      return option;
    }),
  );
  builtInLabels.textContent = BUILT_IN_LABELS.join(' · ');
}

function renderCustomLabels(): void {
  customLabelsList.replaceChildren();
  if (!customLabels.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-message';
    empty.textContent = 'Még nincs saját felirat.';
    customLabelsList.append(empty);
    return;
  }

  for (const label of customLabels) {
    const row = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = label;
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'btn danger small';
    removeButton.textContent = 'Törlés';
    removeButton.setAttribute('aria-label', `${label} saját felirat törlése`);
    removeButton.addEventListener('click', () => {
      customLabels = customLabels.filter((item) => item !== label);
      persistCustomLabels();
    });
    row.append(text, removeButton);
    customLabelsList.append(row);
  }
}

function persistCustomLabels(): void {
  customLabels = normalizeCustomLabels(customLabels);
  try {
    saveCustomLabels(customLabels);
  } catch (error) {
    notify(`A feliratlista nem menthető: ${errorMessage(error)}`);
  }
  renderLabelOptions();
  renderCustomLabels();
  scheduleSave();
}

function addCustomLabel(): void {
  const label = customLabelInput.value.trim().replace(/\s+/g, ' ').slice(0, 100);
  if (!label) {
    customLabelInput.focus();
    return;
  }

  const existing = allLabels(customLabels).some(
    (item) => item.localeCompare(label, 'hu', { sensitivity: 'base' }) === 0,
  );
  if (existing) {
    notify('Ez a felirat már szerepel a listában.');
    return;
  }

  customLabels.push(label);
  customLabelInput.value = '';
  persistCustomLabels();
  customLabelInput.focus();
}

function persistTemplates(render = true): void {
  templates = normalizeTemplates(templates);
  try {
    saveTemplates(templates);
  } catch (error) {
    notify(`A sablonok nem menthetők: ${errorMessage(error)}`);
  }
  if (render) renderTemplateEditor();
  scheduleSave();
}

function moveTemplateItem(fromIndex: number, toIndex: number): void {
  const items = templates[activeTemplate];
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) return;
  const [item] = items.splice(fromIndex, 1);
  items.splice(toIndex, 0, item);
  persistTemplates();
}

function renderTemplateEditor(): void {
  const items = templates[activeTemplate];
  const templateTitle = activeTemplate === 'lakás' ? 'Lakás sablon' : 'Ház sablon';
  templateTabTitle.textContent = templateTitle;
  templateItemCount.textContent = `${items.length} elem`;
  templateItems.replaceChildren();

  items.forEach((value, index) => {
    const row = document.createElement('div');
    row.className = 'template-item';

    const number = document.createElement('span');
    number.className = 'template-item-number';
    number.innerHTML = `<span aria-hidden="true">⠿</span>${index + 1}`;
    number.draggable = true;
    number.title = 'Húzd a sorrend módosításához';

    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.maxLength = 100;
    input.setAttribute('list', 'captionLabels');
    input.setAttribute('aria-label', `${templateTitle} ${index + 1}. eleme`);
    input.addEventListener('focus', () => renderLabelOptions(input.value));
    input.addEventListener('input', () => {
      renderLabelOptions(input.value);
      items[index] = input.value.slice(0, 100);
      try {
        saveTemplates(templates);
      } catch (error) {
        notify(`A sablonok nem menthetők: ${errorMessage(error)}`);
      }
      scheduleSave();
    });
    input.addEventListener('blur', () => {
      items[index] = input.value.trim().replace(/\s+/g, ' ');
      input.value = items[index];
      persistTemplates(false);
    });

    number.addEventListener('dragstart', (event) => {
      draggedTemplateItem = { name: activeTemplate, index };
      row.classList.add('dragging');
      event.dataTransfer?.setData('text/plain', `${activeTemplate}:${index}`);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    });
    row.addEventListener('dragenter', (event) => {
      if (!draggedTemplateItem || draggedTemplateItem.name !== activeTemplate) return;
      event.preventDefault();
      if (draggedTemplateItem.index !== index) row.classList.add('drag-over');
    });
    row.addEventListener('dragover', (event) => {
      if (!draggedTemplateItem || draggedTemplateItem.name !== activeTemplate) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    });
    row.addEventListener('dragleave', (event) => {
      if (!row.contains(event.relatedTarget as Node | null)) row.classList.remove('drag-over');
    });
    row.addEventListener('drop', (event) => {
      if (!draggedTemplateItem || draggedTemplateItem.name !== activeTemplate) return;
      event.preventDefault();
      row.classList.remove('drag-over');
      moveTemplateItem(draggedTemplateItem.index, index);
    });
    number.addEventListener('dragend', () => {
      draggedTemplateItem = null;
      row.classList.remove('dragging');
      templateItems.querySelectorAll('.drag-over').forEach((element) => element.classList.remove('drag-over'));
    });

    const controls = document.createElement('div');
    controls.className = 'template-item-controls';
    controls.append(
      createRowButton('↑', 'Feljebb', index, () => moveTemplateItem(index, index - 1), index === 0, 'sablonelem'),
      createRowButton('↓', 'Lejjebb', index, () => moveTemplateItem(index, index + 1), index === items.length - 1, 'sablonelem'),
      createRowButton('✕', 'Törlés', index, () => {
        items.splice(index, 1);
        persistTemplates();
      }, false, 'sablonelem'),
    );

    row.append(number, input, controls);
    templateItems.append(row);
  });
}

function selectTemplateTab(name: TemplateName): void {
  activeTemplate = name;
  document.querySelectorAll<HTMLButtonElement>('.template-tab').forEach((button) => {
    const isActive = button.dataset.template === name;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-selected', String(isActive));
  });
  renderTemplateEditor();
}

function closeSettingsMenu(): void {
  settingsMenu.hidden = true;
  settingsButton.setAttribute('aria-expanded', 'false');
}

function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 30_000_000) {
      reject(new Error(`${file.name}: a fájl túl nagy (maximum 30 MB).`));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`${file.name}: a fájl nem olvasható.`));
    reader.onabort = () => reject(new Error(`${file.name}: az olvasás megszakadt.`));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error(`${file.name}: nem támogatott képformátum.`));
      image.onload = () => {
        let width = image.naturalWidth;
        let height = image.naturalHeight;
        if (!width || !height) {
          reject(new Error(`${file.name}: a kép mérete érvénytelen.`));
          return;
        }

        const ratio = Math.min(1, 1800 / width, 1200 / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('A böngésző nem tudja feldolgozni a képet.'));
          return;
        }
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function addFiles(files: FileList | File[]): Promise<void> {
  if (importProgress.status === 'running') {
    notify('A képek betöltése már folyamatban van.');
    return;
  }
  const allFiles = Array.from(files);
  const items: ImportItem[] = allFiles.map((file, index) => ({
    index, name: file.name, status: 'pending',
  }));
  importProgress = { status: 'running', total: allFiles.length, processed: 0, items };
  const imageFiles = allFiles.flatMap((file, index) => {
    if (file.type.startsWith('image/')) return [{ file, item: items[index] }];
    items[index].status = 'error';
    items[index].error = 'Nem támogatott képfájl.';
    importProgress.processed += 1;
    return [];
  });
  if (import.meta.env.DEV && import.meta.env.VITE_PHOTOSHEET_AUTOMATION === '1' &&
    window.location.hostname === '127.0.0.1' && photos.length + imageFiles.length > 150) {
    imageFiles.forEach(({ item }) => {
      item.status = 'error';
      item.error = 'A munkafájl legfeljebb 150 képet tartalmazhat.';
      importProgress.processed += 1;
    });
    importProgress.status = 'completed';
    notify('A munkafájl legfeljebb 150 képet tartalmazhat.');
    return;
  }
  if (!imageFiles.length) {
    importProgress.status = 'completed';
    notify('Nem található támogatott képfájl.');
    return;
  }

  let failed = 0;
  let gpsReadFailures = 0;
  showLoadingOverlay(0, imageFiles.length);

  try {
    for (const [index, { file, item }] of imageFiles.entries()) {
      try {
        let location: Awaited<ReturnType<typeof readPhotoCoordinates>> = null;
        try {
          location = await readPhotoCoordinates(file);
        } catch {
          gpsReadFailures += 1;
          item.warning = 'A GPS-metaadat nem olvasható.';
        }
        const id = createPhotoId();
        photos.push({
          id,
          dataUrl: await resizeImage(file),
          caption: '',
          ...(location ? { location } : {}),
        });
        item.status = 'success';
        item.photoId = id;
      } catch (error) {
        failed += 1;
        item.status = 'error';
        item.error = errorMessage(error);
        notify(errorMessage(error));
      } finally {
        importProgress.processed += 1;
        showLoadingOverlay(index + 1, imageFiles.length);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }
  } finally {
    hideLoadingOverlay();
  }

  renderPhotos();
  scheduleSave();
  importProgress.status = 'completed';
  const warnings = [
    failed ? `${failed} kép nem tölthető be.` : '',
    gpsReadFailures ? `${gpsReadFailures} kép GPS-metaadata nem olvasható; a fotók betöltődtek.` : '',
  ].filter(Boolean);
  if (warnings.length) notify(warnings.join(' '));
}

function renderCameraPhotos(): void {
  cameraPhotos.replaceChildren();
  for (const [index, photo] of photos.entries()) {
    const item = document.createElement('div');
    item.className = 'camera-photo';
    const image = document.createElement('img');
    image.src = photo.dataUrl;
    image.alt = `${index + 1}. fotó`;
    const link = document.createElement('a');
    link.href = photo.dataUrl;
    const extension = photo.dataUrl.startsWith('data:image/png;') ? 'png'
      : photo.dataUrl.startsWith('data:image/webp;') ? 'webp' : 'jpg';
    link.download = `foto-${index + 1}.${extension}`;
    link.textContent = `${index + 1}. kép letöltése`;
    item.append(image, link);
    cameraPhotos.append(item);
  }
}

function stopCamera(): void {
  cameraGeneration += 1;
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  cameraPreview.srcObject = null;
  capturePhotoButton.disabled = true;
  if (cameraWakeLock) {
    void cameraWakeLock.release().catch((error: unknown) => {
      console.error('A képernyő ébren tartása nem kapcsolható ki:', error);
    });
    cameraWakeLock = null;
  }
}

async function startCamera(): Promise<void> {
  stopCamera();
  const generation = cameraGeneration;
  restartCameraButton.hidden = true;
  cameraStatus.textContent = 'A kamera indítása…';
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = 'A kamera nem érhető el. Használj HTTPS-kapcsolatot és kamerát támogató böngészőt.';
    restartCameraButton.hidden = false;
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    if (generation !== cameraGeneration || !cameraDialog.open || document.hidden) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    cameraStream = stream;
    cameraPreview.srcObject = stream;
    await cameraPreview.play();
    if (generation !== cameraGeneration || !cameraDialog.open || document.hidden) return;
    stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
      if (cameraStream !== stream) return;
      stopCamera();
      cameraStatus.textContent = 'A kamera leállt. Indítsd újra a folytatáshoz.';
      restartCameraButton.hidden = false;
    }));
    capturePhotoButton.disabled = false;
    cameraStatus.textContent = `${photos.length} fotó a listában.`;
    if ('wakeLock' in navigator) {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (generation !== cameraGeneration || !cameraDialog.open || document.hidden) {
          await lock.release();
        } else {
          cameraWakeLock = lock;
          lock.addEventListener('release', () => {
            if (cameraWakeLock === lock) cameraWakeLock = null;
          });
        }
      } catch {
        cameraStatus.textContent += ' A képernyő ébren tartása nem érhető el.';
      }
    } else {
      cameraStatus.textContent += ' A képernyő ébren tartása nem támogatott.';
    }
  } catch (error) {
    if (generation !== cameraGeneration) return;
    stopCamera();
    cameraStatus.textContent = `A kamera nem indítható. Ellenőrizd a jogosultságot és az eszközt: ${errorMessage(error)}`;
    restartCameraButton.hidden = false;
  }
}

function captureCameraPhoto(): void {
  if (!cameraStream || !cameraPreview.videoWidth || !cameraPreview.videoHeight) {
    cameraStatus.textContent = 'A kamera még nem áll készen a fotózásra.';
    return;
  }
  if (photos.length >= 150) {
    cameraStatus.textContent = 'A munkamenet legfeljebb 150 fotót tartalmazhat.';
    return;
  }
  try {
    const width = cameraPreview.videoWidth;
    const height = cameraPreview.videoHeight;
    const ratio = Math.min(1, 1800 / width, 1200 / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A böngésző nem tudja feldolgozni a képet.');
    context.drawImage(cameraPreview, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    canvas.width = 0;
    canvas.height = 0;
    photos.push({ id: createPhotoId(), dataUrl, caption: '' });
    renderPhotos();
    scheduleSave();
    cameraStatus.textContent = `${photos.length} fotó a listában.`;
  } catch (error) {
    cameraStatus.textContent = `A fotó nem készült el: ${errorMessage(error)}`;
  }
}

async function checkRequiredPhotos(): Promise<void> {
  if (requiredCheckController) return;
  const targets = photos.map(({ id, dataUrl }) => ({ id, dataUrl }));
  if (!targets.length) {
    requiredCheckStatus.textContent = 'Nincs ellenőrizhető fotó.';
    return;
  }
  if (!window.confirm(
    `A villanyóra ellenőrzése fizetős OpenAI-szolgáltatást használ.\n\n` +
    `Legfeljebb ${targets.length} kép tömörített másolatát továbbítjuk az OpenAI-nak. ` +
    `Címet és helyrajzi számot nem küldünk. Folytatod?`,
  )) {
    requiredCheckStatus.textContent = 'Az ellenőrzés nem indult el.';
    return;
  }

  const controller = new AbortController();
  lastCheckedPhotoIds = null;
  requiredCheckController = controller;
  checkRequiredButton.disabled = true;
  cancelRequiredButton.hidden = false;
  let found = false;
  try {
    for (const [index, target] of targets.entries()) {
      requiredCheckStatus.textContent = `Villanyóra ellenőrzése: ${index + 1} / ${targets.length}`;
      const image = await prepareImage(target.dataUrl, 300_000, 1280);
      if (controller.signal.aborted) throw new DOMException('Megszakítva', 'AbortError');
      const requestController = new AbortController();
      const abortRequest = () => requestController.abort();
      controller.signal.addEventListener('abort', abortRequest, { once: true });
      const timeout = window.setTimeout(abortRequest, 45_000);
      let response: Response;
      let result: unknown;
      try {
        response = await fetch('/.netlify/functions/suggest-label', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: image.dataUrl, labels: ['Villanyóra'] }),
          signal: requestController.signal,
        });
        result = await response.json();
      } finally {
        window.clearTimeout(timeout);
        controller.signal.removeEventListener('abort', abortRequest);
      }
      if (!response.ok) {
        throw new Error(result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
          ? result.error : `Az ellenőrzés sikertelen (HTTP ${response.status}).`);
      }
      if (!result || typeof result !== 'object' || !('label' in result) ||
        (result.label !== null && result.label !== 'Villanyóra')) {
        throw new Error('Az ellenőrzés érvénytelen választ adott.');
      }
      if (result.label === 'Villanyóra') {
        found = true;
        break;
      }
    }
    const changed = targets.length !== photos.length ||
      targets.some((target, index) => photos[index]?.id !== target.id);
    requiredCheckStatus.textContent = (found
      ? 'Az AI szerint valószínűleg látható villanyóra. Ellenőrizd az eredményt.'
      : 'Az AI nem tudta igazolni, hogy villanyóra látható. Ellenőrizd a képeket.') +
      (changed ? ' A fotólista időközben változott; indítsd újra az ellenőrzést.' : '');
    if (!changed) lastCheckedPhotoIds = targets.map((target) => target.id);
    if (!found && !changed) requiredPhotoToast.hidden = false;
  } catch (error) {
    requiredCheckStatus.textContent = controller.signal.aborted
      ? 'Az ellenőrzés megszakadt; nincs eredmény. Újraindítható.'
      : `Az ellenőrzés nem sikerült; nincs eredmény: ${errorMessage(error)}`;
  } finally {
    requiredCheckController = null;
    checkRequiredButton.disabled = false;
    cancelRequiredButton.hidden = true;
  }
}

async function suggestCaptions(): Promise<void> {
  if (suggestingCaptions) return;
  const targets = photos
    .filter((photo) => !photo.caption.trim())
    .map((photo) => ({ id: photo.id, dataUrl: photo.dataUrl }));
  if (!targets.length) {
    notify('Nincs üres feliratú kép.');
    return;
  }
  if (!window.confirm(
    `Az OpenAI használata plusz költséggel jár, amelyet az OpenAI API-fiókodban számolnak el.\n\n` +
    `${targets.length} üres feliratú kép tömörített másolatát továbbítjuk az OpenAI szolgáltatásának elemzésre.\n\n` +
    `Folytatod a fizetős feliratjavaslatot?`,
  )) return;

  suggestingCaptions = true;
  renderPhotos();
  let suggested = 0;
  let unmatched = 0;
  let failed = 0;
  let failureMessage = '';
  showLoadingOverlay(0, targets.length, 'AI-feliratjavaslat készítése…');

  try {
    for (const [index, target] of targets.entries()) {
      try {
        const aiImage = await prepareImage(target.dataUrl, 300_000, 1280);
        const response = await fetch('/.netlify/functions/suggest-label', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: aiImage.dataUrl, labels: allLabels(customLabels) }),
          signal: AbortSignal.timeout(45_000),
        });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message = result && typeof result === 'object' && 'error' in result &&
            typeof result.error === 'string'
            ? result.error
            : `A feliratjavaslat kérése sikertelen (HTTP ${response.status}).`;
          throw new Error(message);
        }
        if (
          !result ||
          typeof result !== 'object' ||
          !('label' in result) ||
          (result.label !== null && typeof result.label !== 'string')
        ) {
          throw new Error('Érvénytelen választ adott az AI-felirat szolgáltatás.');
        }

        const photo = photos.find((item) => item.id === target.id);
        if (photo && !photo.caption.trim()) {
          if (typeof result.label === 'string' && allLabels(customLabels).includes(result.label)) {
            photo.caption = result.label;
            suggested += 1;
            scheduleSave();
          } else {
            unmatched += 1;
          }
        }
        renderPhotos();
      } catch (error) {
        failed += 1;
        failureMessage ||= errorMessage(error);
        break;
      } finally {
        showLoadingOverlay(index + 1, targets.length, 'AI-feliratjavaslat készítése…');
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }
  } finally {
    suggestingCaptions = false;
    hideLoadingOverlay();
    renderPhotos();
    if (suggested || unmatched) scheduleSave();
  }

  if (failed) {
    notify(failureMessage || 'Az AI-feliratjavaslat kérése sikertelen.');
  } else if (unmatched) {
    notify(`${suggested} felirat javasolva; ${unmatched} képnél nem volt biztos találat.`);
  } else {
    notify(`${suggested} AI-feliratjavaslat elkészült.`);
  }
}

function applyTemplate(name: TemplateName): void {
  photos.forEach((photo, index) => {
    photo.caption = templates[name][index] ?? '';
  });
  renderPhotos();
  scheduleSave();
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function savePdf(): Promise<void> {
  const button = byId<HTMLButtonElement>('savePdf');
  try {
    validateDocument();
    button.disabled = true;
    statusElement.textContent = 'PDF készítése...';
    statusElement.className = 'status working';
    const document = await buildPdf(currentSession());
    document.save(pdfFileName());
    statusElement.textContent = `PDF elkészült (${Math.ceil(photos.length / 6)} oldal).`;
    statusElement.className = 'status success';
  } catch (error) {
    notify(errorMessage(error));
    statusElement.textContent = errorMessage(error);
    statusElement.className = 'status error';
  } finally {
    button.disabled = false;
  }
}

function showPreview(): void {
  try {
    validateDocument();
    previewPages.replaceChildren();

    for (let pageIndex = 0; pageIndex < Math.ceil(photos.length / 6); pageIndex += 1) {
      const page = document.createElement('section');
      page.className = 'preview-page';
      const header = document.createElement('div');
      header.className = 'preview-head';
      header.textContent = `${formatAddress(addressInput.value)}    hrsz: ${hrszInput.value}`;
      const grid = document.createElement('div');
      grid.className = 'preview-grid';

      for (const photo of photos.slice(pageIndex * 6, pageIndex * 6 + 6)) {
        const cell = document.createElement('div');
        cell.className = 'preview-cell';
        const image = document.createElement('img');
        image.src = photo.dataUrl;
        image.alt = photo.caption;
        const caption = document.createElement('div');
        caption.textContent = photo.caption || '\u00a0';
        cell.append(image, caption);
        grid.append(cell);
      }

      const pageNumber = document.createElement('div');
      pageNumber.className = 'preview-page-number';
      pageNumber.textContent = String(pageIndex + 1);
      page.append(header, grid, pageNumber);
      previewPages.append(page);
    }

    openDialog(previewDialog);
  } catch (error) {
    notify(errorMessage(error));
  }
}

function mergeSessionLabels(labels: string[]): void {
  customLabels = normalizeCustomLabels([...customLabels, ...labels]);
  persistCustomLabels();
}

async function importSessionFile(file: File): Promise<void> {
  if (!file.name.toLocaleLowerCase('hu').endsWith('.json')) {
    throw new Error('Csak JSON munkafájl nyitható meg.');
  }
  if (file.size > 200_000_000) throw new Error('A munkafájl túl nagy.');

  const session = safeSession(JSON.parse(await file.text()));
  clearHrszCandidates();
  addressInput.value = session.address;
  hrszInput.value = session.hrsz;
  photos = session.photos;
  mergeSessionLabels(session.customLabels);
  templates = session.templates;
  persistTemplates();
  renderPhotos();
  scheduleSave();
  notify('Munka és saját feliratok betöltve.');
}

async function restoreLocalState(): Promise<void> {
  clearHrszCandidates();
  try {
    customLabels = loadCustomLabels();
  } catch (error) {
    notify(errorMessage(error));
    customLabels = [];
  }

  try {
    templates = loadTemplates();
  } catch (error) {
    notify(errorMessage(error));
    templates = normalizeTemplates(undefined);
  }

  try {
    const stored = await loadLocal();
    if (stored) {
      const session = safeSession(stored, templates);
      addressInput.value = session.address;
      hrszInput.value = session.hrsz;
      photos = session.photos;
      customLabels = normalizeCustomLabels([...customLabels, ...session.customLabels]);
      templates = session.templates;
    }
  } catch (error) {
    notify(`A helyi munka nem tölthető be: ${errorMessage(error)}`);
  }

  renderLabelOptions();
  renderCustomLabels();
  renderTemplateEditor();
  renderPhotos();
}

byId('pickPhotos').addEventListener('click', () => photoInput.click());
openCameraButton.addEventListener('click', () => {
  openDialog(cameraDialog);
  renderCameraPhotos();
  void startCamera();
});
byId('closeCamera').addEventListener('click', () => {
  stopCamera();
  cameraDialog.close();
});
byId('finishCamera').addEventListener('click', () => {
  stopCamera();
  cameraDialog.close();
  void checkRequiredPhotos();
});
capturePhotoButton.addEventListener('click', captureCameraPhoto);
restartCameraButton.addEventListener('click', () => { void startCamera(); });
checkRequiredButton.addEventListener('click', () => { void checkRequiredPhotos(); });
cancelRequiredButton.addEventListener('click', () => requiredCheckController?.abort());
cameraDialog.addEventListener('cancel', stopCamera);
cameraDialog.addEventListener('close', () => {
  if (!cameraDialog.open) stopCamera();
});
document.addEventListener('visibilitychange', () => {
  if (!cameraDialog.open) return;
  if (document.hidden) {
    stopCamera();
    cameraStatus.textContent = 'A kamera szünetel. Visszatérés után indítsd újra.';
    restartCameraButton.hidden = false;
  }
});
togglePhotoUploadButton.addEventListener('click', () => {
  photoUploadExpanded = !photoUploadExpanded;
  renderPhotoUploadSection();
  requestAnimationFrame(updatePageScrollButtons);
});
photoInput.addEventListener('change', async () => {
  if (photoInput.files) await addFiles(photoInput.files);
  photoInput.value = '';
});

function updateLocationButtons(): void {
  const geotaggedCount = photos.filter((photo) => photo.location).length;
  const isBusy = resolvingLocation || resolvingAddressHrsz;
  useCurrentLocationButton.disabled = isBusy;
  useCurrentLocationButton.textContent = isBusy
    ? resolvingAddressHrsz
      ? 'HRSZ frissítése…'
      : 'Cím és HRSZ lekérése…'
    : 'Aktuális GPS-hely';
  usePhotoLocationButton.disabled = isBusy || geotaggedCount === 0;
  usePhotoLocationButton.textContent = geotaggedCount
    ? isBusy
      ? 'Cím lekérése…'
      : `Fotó GPS-e (${geotaggedCount})`
    : 'Fotó GPS-e';
}

async function setAddressFromCoordinates(
  getCoordinates: () => Promise<Coordinates>,
): Promise<void> {
  if (resolvingLocation || resolvingAddressHrsz) return;
  resolvingLocation = true;
  const generation = ++addressLookupGeneration;
  updateLocationButtons();
  try {
    const coordinates = await getCoordinates();
    const address = await reverseGeocode(coordinates);
    if (generation !== addressLookupGeneration) return;
    if (
      addressInput.value.trim() &&
      addressInput.value.trim() !== address &&
      !window.confirm('A GPS alapján talált cím lecserélje a jelenlegi címet?')
    ) {
      return;
    }
    addressInput.value = address;
    addressInput.dispatchEvent(new Event('input', { bubbles: true }));
    const accuracyMessage = coordinates.accuracy
      ? ` GPS-pontosság: kb. ${Math.ceil(coordinates.accuracy)} m.`
      : '';
    notify(`A GPS alapján címjavaslat készült.${accuracyMessage} Ellenőrizd a címet.`);
  } catch (error) {
    notify(errorMessage(error));
  } finally {
    resolvingLocation = false;
    updateLocationButtons();
  }
}

useCurrentLocationButton.addEventListener('click', () => {
  void setPropertyDetailsFromCurrentLocation();
});
usePhotoLocationButton.addEventListener('click', () => {
  const location = photos.find((photo) => photo.location)?.location;
  if (!location) return;
  if (
    photos.filter((photo) => photo.location).length > 1 &&
    !window.confirm('Több fotó tartalmaz GPS-adatot. Az első GPS-es fotó helyét használjam?')
  ) {
    return;
  }
  void setAddressFromCoordinates(async () => location);
});

function applyHrszCandidate(candidate: HrszCandidate, showNotification = true): boolean {
  if (
    hrszInput.value.trim() &&
    hrszInput.value.trim() !== candidate.hrsz &&
    !window.confirm('A GPS alapján talált helyrajzi szám lecserélje a jelenlegi értéket?')
  ) {
    return false;
  }
  hrszInput.value = candidate.hrsz;
  hrszInput.dispatchEvent(new Event('input', { bubbles: true }));
  hrszCandidatesSelect.hidden = true;
  if (showNotification) {
    notify(
      `HRSZ-javaslat: ${candidate.hrsz} (${candidate.telepules}, ${candidate.fekves}); ` +
      `${hrszLookupSource === 'GPS' ? `GPS-pontosság: kb. ${hrszGpsAccuracy} m.` : 'A cím alapján.'} ` +
      'Ellenőrizd az adatot.',
    );
  }
  return true;
}

function clearHrszCandidates(): void {
  hrszCandidates = [];
  hrszCandidatesSelect.replaceChildren();
  hrszCandidatesSelect.hidden = true;
}

function showHrszCandidates(candidates: HrszCandidate[]): void {
  hrszCandidates = candidates;
  hrszCandidatesSelect.replaceChildren(
    new Option('Több találat – válassz…', ''),
    ...candidates.map((candidate, index) => {
      const option = new Option(
        `${candidate.hrsz} · ${candidate.telepules} · ${candidate.fekves}`,
        String(index),
      );
      return option;
    }),
  );
  hrszCandidatesSelect.value = '';
  hrszCandidatesSelect.hidden = false;
}

hrszCandidatesSelect.addEventListener('change', () => {
  if (!hrszCandidatesSelect.value.trim()) return;
  const index = Number(hrszCandidatesSelect.value);
  if (!Number.isInteger(index) || index < 0) return;
  const candidate = hrszCandidates[index];
  if (candidate) applyHrszCandidate(candidate);
});

async function refreshHrszFromAddress(address: string, generation: number): Promise<void> {
  if (!address.trim()) return;
  resolvingAddressHrsz = true;
  hrszLookupSource = 'cím';
  hrszGpsAccuracy = 0;
  clearHrszCandidates();
  updateLocationButtons();
  try {
    const coordinates = await geocodeAddress(address);
    if (generation !== addressLookupGeneration || addressInput.value.trim() !== address) return;
    const candidates = await lookupHrsz(coordinates);
    if (generation !== addressLookupGeneration || addressInput.value.trim() !== address) return;
    if (candidates.length === 1) {
      if (applyHrszCandidate(candidates[0], false)) {
        notify(`A cím alapján HRSZ-javaslat: ${candidates[0].hrsz}. Ellenőrizd az adatot.`);
      }
    } else {
      showHrszCandidates(candidates);
      notify(`${candidates.length} HRSZ-találat a cím alapján; válassz közülük.`);
    }
  } catch (error) {
    if (generation === addressLookupGeneration) {
      notify(`A cím alapján nem sikerült frissíteni a HRSZ-t: ${errorMessage(error)}`);
    }
  } finally {
    if (generation === addressLookupGeneration) {
      resolvingAddressHrsz = false;
      updateLocationButtons();
    }
  }
}

async function setPropertyDetailsFromCurrentLocation(): Promise<void> {
  if (resolvingLocation || resolvingAddressHrsz) return;
  resolvingLocation = true;
  const generation = ++addressLookupGeneration;
  hrszLookupSource = 'GPS';
  clearHrszCandidates();
  updateLocationButtons();
  try {
    const coordinates = await getCurrentCoordinates();
    hrszGpsAccuracy = Math.ceil(coordinates.accuracy ?? 0);
    const [addressResult, hrszResult] = await Promise.allSettled([
      reverseGeocode(coordinates),
      lookupHrsz(coordinates),
    ]);
    if (generation !== addressLookupGeneration) return;
    const messages: string[] = [];

    if (addressResult.status === 'fulfilled') {
      if (
        !addressInput.value.trim() ||
        addressInput.value.trim() === addressResult.value ||
        window.confirm('A GPS alapján talált cím lecserélje a jelenlegi címet?')
      ) {
        addressInput.value = addressResult.value;
        addressInput.dispatchEvent(new Event('input', { bubbles: true }));
        messages.push('A cím frissült.');
      } else {
        messages.push('A jelenlegi cím megmaradt.');
      }
    } else {
      messages.push(`A cím nem tölthető be: ${errorMessage(addressResult.reason)}`);
    }

    if (hrszResult.status === 'fulfilled') {
      if (hrszResult.value.length === 1) {
        messages.push(
          applyHrszCandidate(hrszResult.value[0], false)
            ? `HRSZ-javaslat: ${hrszResult.value[0].hrsz}.`
            : 'A jelenlegi helyrajzi szám megmaradt.',
        );
      } else {
        showHrszCandidates(hrszResult.value);
        messages.push(`${hrszResult.value.length} HRSZ-találat; válassz közülük.`);
      }
    } else {
      messages.push(`A HRSZ nem tölthető be: ${errorMessage(hrszResult.reason)}`);
    }

    const accuracyMessage = `GPS-pontosság: kb. ${hrszGpsAccuracy} m.`;
    notify(`${messages.join(' ')} ${accuracyMessage} Ellenőrizd a javaslatokat.`);
  } catch (error) {
    notify(errorMessage(error));
  } finally {
    resolvingLocation = false;
    updateLocationButtons();
  }
}

dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('drag');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag'));
dropZone.addEventListener('drop', async (event) => {
  event.preventDefault();
  dropZone.classList.remove('drag');
  if (event.dataTransfer?.files) await addFiles(event.dataTransfer.files);
});

byId('flatTemplate').addEventListener('click', () => applyTemplate('lakás'));
byId('houseTemplate').addEventListener('click', () => applyTemplate('ház'));
function updateAiSuggestionsAvailability(): void {
  aiCaptionSuggestionsButton.disabled = suggestingCaptions || !photos.some((photo) => !photo.caption.trim());
  suggestWithOpenAiButton.disabled = aiCaptionSuggestionsButton.disabled;
  if (aiCaptionSuggestionsButton.disabled) closeAiSuggestionsMenu();
}

function closeAiSuggestionsMenu(): void {
  aiSuggestionsMenu.hidden = true;
  aiCaptionSuggestionsButton.setAttribute('aria-expanded', 'false');
}

aiCaptionSuggestionsButton.addEventListener('click', (event) => {
  event.stopPropagation();
  closeSettingsMenu();
  const willOpen = aiSuggestionsMenu.hidden;
  aiSuggestionsMenu.hidden = !willOpen;
  aiCaptionSuggestionsButton.setAttribute('aria-expanded', String(willOpen));
});
aiSuggestionsMenu.addEventListener('click', (event) => event.stopPropagation());
suggestWithOpenAiButton.addEventListener('click', () => {
  closeAiSuggestionsMenu();
  aiCaptionSuggestionsButton.focus();
  void suggestCaptions();
});
document.addEventListener('click', closeAiSuggestionsMenu);
document.addEventListener('focusin', (event) => {
  if (event.target instanceof Node && !aiSuggestionsMenu.parentElement?.contains(event.target)) {
    closeAiSuggestionsMenu();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !aiSuggestionsMenu.hidden) {
    closeAiSuggestionsMenu();
    aiCaptionSuggestionsButton.focus();
  }
});
aiCaptionSuggestionsButton.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    closeSettingsMenu();
    aiSuggestionsMenu.hidden = false;
    aiCaptionSuggestionsButton.setAttribute('aria-expanded', 'true');
    suggestWithOpenAiButton.focus();
  }
});
byId('clearCaptions').addEventListener('click', () => {
  if (!photos.some((photo) => photo.caption) || window.confirm('Biztosan törlöd az összes fotó feliratát?')) {
    photos.forEach((photo) => {
      photo.caption = '';
    });
    renderPhotos();
    scheduleSave();
  }
});

saveSessionButton.addEventListener('click', () => {
  try {
    validateDetails();
    download(
      new Blob([JSON.stringify(currentSession())], { type: 'application/json' }),
      `${fileName()}_fotolap.json`,
    );
    notify('Munka exportálva.');
  } catch (error) {
    notify(errorMessage(error));
  }
});

newWorkButton.addEventListener('click', async () => {
  const hasCurrentWork = Boolean(addressInput.value.trim() || hrszInput.value.trim() || photos.length);
  if (!hasCurrentWork) {
    notify('Nincs törölhető aktuális munka.');
    return;
  }

  const confirmed = window.confirm(
    'Biztosan új munkát kezdesz?\n\nHa a jelenlegi munkát nem mentetted el, minden adat és kép végleg elvész.',
  );
  if (!confirmed) return;

  window.clearTimeout(saveTimer);
  clearHrszCandidates();
  addressInput.value = '';
  hrszInput.value = '';
  photoInput.value = '';
  photos = [];
  renderPhotos();

  try {
    await saveLocal(currentSession());
    notify('Új munka létrehozva.');
    addressInput.focus();
  } catch (error) {
    notify(`Az új munka helyi mentése sikertelen: ${errorMessage(error)}`);
  }
});

byId('loadSession').addEventListener('click', async () => {
  const pickerWindow = window as FilePickerWindow;
  if (!pickerWindow.showOpenFilePicker) {
    sessionInput.click();
    return;
  }

  try {
    const [handle] = await pickerWindow.showOpenFilePicker({
      multiple: false,
      excludeAcceptAllOption: true,
      types: [{
        description: 'JSON munkafájl',
        accept: { 'application/json': ['.json'] },
      }],
    });
    if (handle) await importSessionFile(await handle.getFile());
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    notify(errorMessage(error));
  }
});
sessionInput.addEventListener('change', async () => {
  try {
    const file = sessionInput.files?.[0];
    if (!file) return;
    await importSessionFile(file);
  } catch (error) {
    notify(errorMessage(error));
  } finally {
    sessionInput.value = '';
  }
});

byId('previewPdf').addEventListener('click', showPreview);
byId('savePdf').addEventListener('click', savePdf);
byId('closePreview').addEventListener('click', () => previewDialog.close());
byId('savePdfFromPreview').addEventListener('click', () => {
  previewDialog.close();
  void savePdf();
});

openOrderEditorButton.addEventListener('click', () => openDialog(orderDialog));
byId('closeOrderEditor').addEventListener('click', () => orderDialog.close());
[miniPreview, photoList].forEach((container) => {
  container.addEventListener('dragover', (event) => {
    if (photoDragContainer !== container) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    updateOrderDropPreview(event.clientX, event.clientY);
  });
  container.addEventListener('dragleave', (event) => {
    if (photoDragContainer === container && isOutside(container, event)) {
      orderDragPointer = null;
      clearOrderDropPreview();
    }
  });
  container.addEventListener('drop', (event) => {
    if (photoDragContainer !== container) return;
    event.preventDefault();
    if (orderDropTarget) movePhotoGroup(draggedPhotoIds, orderDropTarget.id, orderDropTarget.after);
    finishOrderDrag();
  });
});
orderDialogContent.addEventListener('scroll', () => {
  if (orderDragPointer) updateOrderDropPreview(orderDragPointer.x, orderDragPointer.y);
});
window.addEventListener('scroll', () => {
  if (photoDragContainer === photoList && orderDragPointer) {
    updateOrderDropPreview(orderDragPointer.x, orderDragPointer.y);
  }
});
orderDialog.addEventListener('dragover', (event) => {
  if (!draggedPhotoId) return;
  event.preventDefault();
  updateOrderAutoScroll(event.clientY);
  if (!(event.target instanceof Node) || !miniPreview.contains(event.target)) {
    orderDragPointer = null;
    clearOrderDropPreview();
  }
});
orderDialog.addEventListener('dragleave', (event) => {
  if (isOutside(orderDialog, event)) {
    stopOrderAutoScroll();
    orderDragPointer = null;
    clearOrderDropPreview();
  }
});
orderDialog.addEventListener('drop', finishOrderDrag);
clearPhotosButton.addEventListener('click', () => {
  if (!photos.length || !window.confirm(`Biztosan törlöd mind a(z) ${photos.length} képet?`)) return;
  photos = [];
  orderDialog.close();
  renderPhotos();
  scheduleSave();
  notify('Minden kép törölve.');
});

settingsButton.addEventListener('click', (event) => {
  event.stopPropagation();
  closeAiSuggestionsMenu();
  const willOpen = settingsMenu.hidden;
  settingsMenu.hidden = !willOpen;
  settingsButton.setAttribute('aria-expanded', String(willOpen));
});
settingsMenu.addEventListener('click', (event) => event.stopPropagation());
document.addEventListener('click', closeSettingsMenu);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSettingsMenu();
});

byId('manageLabels').addEventListener('click', () => {
  closeSettingsMenu();
  renderCustomLabels();
  openDialog(labelsDialog);
  customLabelInput.focus();
});
byId('closeLabels').addEventListener('click', () => labelsDialog.close());
byId('addCustomLabel').addEventListener('click', addCustomLabel);
customLabelInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    addCustomLabel();
  }
});

byId('manageTemplates').addEventListener('click', () => {
  closeSettingsMenu();
  selectTemplateTab(activeTemplate);
  openDialog(templatesDialog);
});
byId('closeTemplates').addEventListener('click', () => templatesDialog.close());
document.querySelectorAll<HTMLButtonElement>('.template-tab').forEach((button) => {
  button.addEventListener('click', () => selectTemplateTab(button.dataset.template as TemplateName));
});
byId('addTemplateItem').addEventListener('click', () => {
  templates[activeTemplate].push('');
  persistTemplates();
  requestAnimationFrame(() => {
    templateItems.querySelectorAll<HTMLInputElement>('input').item(templates[activeTemplate].length - 1)?.focus();
  });
});
byId('resetTemplate').addEventListener('click', () => {
  const name = activeTemplate === 'lakás' ? 'Lakás' : 'Ház';
  if (!window.confirm(`Biztosan visszaállítod a ${name} sablon alapértelmezett elemeit és sorrendjét?`)) return;
  templates[activeTemplate] = [...DEFAULT_TEMPLATES[activeTemplate]];
  persistTemplates();
  notify(`${name} sablon visszaállítva.`);
});

[orderDialog, previewDialog, labelsDialog, templatesDialog, cameraDialog].forEach((dialog) => {
  dialog.addEventListener('close', unlockPageScroll);
});
orderDialog.addEventListener('close', finishOrderDrag);

addressInput.addEventListener('input', () => {
  addressLookupGeneration += 1;
  resolvingAddressHrsz = false;
  updateLocationButtons();
  updateStatus();
  scheduleSave();
});
addressInput.addEventListener('change', () => {
  const address = addressInput.value.trim();
  if (!address) return;
  const generation = ++addressLookupGeneration;
  void refreshHrszFromAddress(address, generation);
});
hrszInput.addEventListener('input', () => {
  clearHrszCandidates();
  updateStatus();
  scheduleSave();
});

const installButton = byId<HTMLButtonElement>('installBtn');
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches || standaloneNavigator.standalone === true;

if (isIos && !isStandalone) installButton.hidden = false;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstall = event as BeforeInstallPromptEvent;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (deferredInstall) {
    await deferredInstall.prompt();
    deferredInstall = null;
  } else {
    notify('iPhone-on: Safari → Megosztás → Főképernyőhöz adás');
  }
});

window.addEventListener('scroll', updatePageScrollButtons, { passive: true });
window.addEventListener('resize', updatePageScrollButtons, { passive: true });
scrollToTopButton.addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
});
scrollToBottomButton.addEventListener('click', () => {
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
});
updatePageScrollButtons();

const updateServiceWorker = registerSW({
  immediate: true,
  onNeedRefresh() {
    void updateServiceWorker(true);
  },
  onOfflineReady() {
    notify('Az alkalmazás offline használatra kész.');
  },
});

if (new URLSearchParams(window.location.search).has('loading-demo')) {
  let demoProgress = 5;
  const demoTotal = 50;
  showLoadingOverlay(demoProgress, demoTotal);
  window.setInterval(() => {
    demoProgress = demoProgress >= demoTotal ? 1 : demoProgress + 1;
    showLoadingOverlay(demoProgress, demoTotal);
  }, 700);
}

void restoreLocalState().then(() => {
  openCameraButton.disabled = false;
  if (
    import.meta.env.DEV &&
    import.meta.env.VITE_PHOTOSHEET_AUTOMATION === '1' &&
    window.location.hostname === '127.0.0.1'
  ) {
    const ensureIdle = (): void => {
      if (importProgress.status === 'running') throw new Error('A képek betöltése még folyamatban van.');
    };
    const automation = {
      version: 1,
      getState() {
        return {
          address: addressInput.value.trim(),
          hrsz: hrszInput.value.trim(),
          photos: photos.map((photo, index) => ({ id: photo.id, index, caption: photo.caption })),
        };
      },
      getImportProgress() {
        return {
          ...importProgress,
          succeeded: importProgress.items.filter((item) => item.status === 'success').length,
          failed: importProgress.items.filter((item) => item.status === 'error').length,
          items: importProgress.items.map((item) => ({ ...item })),
        };
      },
      setPropertyDetails(address: string, hrsz: string) {
        ensureIdle();
        if (typeof address !== 'string' || address.length > 240 ||
          typeof hrsz !== 'string' || hrsz.length > 80) {
          throw new Error('Érvénytelen cím vagy helyrajzi szám.');
        }
        addressInput.value = address;
        hrszInput.value = hrsz;
        addressInput.dispatchEvent(new Event('input', { bubbles: true }));
        hrszInput.dispatchEvent(new Event('input', { bubbles: true }));
      },
      setCaption(id: string, caption: string) {
        ensureIdle();
        if (typeof caption !== 'string' || caption.length > 160) throw new Error('Érvénytelen felirat.');
        const photo = photos.find((item) => item.id === id);
        if (!photo) throw new Error('A fotó nem található.');
        photo.caption = caption;
        renderPhotos();
        scheduleSave();
      },
      setPhotoOrder(ids: string[]) {
        ensureIdle();
        if (!Array.isArray(ids) || ids.length !== photos.length ||
          new Set(ids).size !== ids.length || new Set(photos.map((photo) => photo.id)).size !== photos.length) {
          throw new Error('Érvénytelen fotósorrend.');
        }
        const byPhotoId = new Map(photos.map((photo) => [photo.id, photo]));
        const reordered = ids.map((id) => {
          const photo = byPhotoId.get(id);
          if (!photo) throw new Error('A fotósorrend ismeretlen azonosítót tartalmaz.');
          return photo;
        });
        photos = reordered;
        selectedPhotoIds.clear();
        renderReorderedPhotos();
        scheduleSave();
      },
      async flush() {
        ensureIdle();
        window.clearTimeout(saveTimer);
        await saveLocal(currentSession());
      },
      downloadJson() {
        ensureIdle();
        validateDetails();
        const name = `${fileName()}_fotolap.json`;
        download(new Blob([JSON.stringify(currentSession())], { type: 'application/json' }), name);
        return name;
      },
      async downloadPdf() {
        ensureIdle();
        validateDocument();
        const name = pdfFileName();
        const document = await buildPdf(currentSession());
        document.save(name);
        return name;
      },
    };
    Object.assign(window, { photoSheetAutomation: automation });
  }
}).catch((error: unknown) => {
  notify(`A munkamenet nem állítható helyre: ${errorMessage(error)}`);
});
