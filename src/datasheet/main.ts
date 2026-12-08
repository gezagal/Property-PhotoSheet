import { prepareImage } from '../images';
import { loadLocal as loadPhotoSheetSession } from '../storage';
import { calculateAll, type Calculation, type ComparisonResult } from './calc';
import { escapeHtml as e, formatDecimal, formatFt, formatInt } from './format';
import {
  ATTACHMENT_KINDS,
  createComparable,
  createCostBuilding,
  createEmptySheet,
  createLandComparable,
  createRoom,
  createSampleSheet,
  newId,
  normalizeSheet,
  type DataSheet,
} from './model';
import { renderReport, reportPageCss } from './report';
import { loadAppraiserDefaults, loadCurrent, saveAppraiserDefaults, saveCurrent } from './storage';
import './datasheet.css';

type BlockKey = 'market' | 'rent';
type FieldType = 'text' | 'number' | 'date' | 'textarea';

interface FieldOptions {
  type?: FieldType;
  list?: string;
  wide?: boolean;
  suffix?: string;
  hint?: string;
}

const TABS = [
  { id: 'job', label: 'Megbízás' },
  { id: 'property', label: 'Ingatlan' },
  { id: 'building', label: 'Épület' },
  { id: 'rooms', label: 'Helyiségek' },
  { id: 'market', label: 'Piaci összehasonlítás' },
  { id: 'income', label: 'Hozam' },
  { id: 'cost', label: 'Költség' },
  { id: 'summary', label: 'Összesítés' },
  { id: 'attachments', label: 'Mellékletek' },
] as const;
type TabId = typeof TABS[number]['id'];

const MAX_COMPARABLES = 6;
const MAX_ATTACHMENT_BYTES = 900_000;

const element = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Hiányzó elem: ${id}`);
  return found as T;
};

const panel = element<HTMLElement>('panel');
const tabs = element<HTMLElement>('tabs');
const statusText = element<HTMLElement>('status');
const report = element<HTMLElement>('report');
const reportPageStyle = element<HTMLStyleElement>('reportPageStyle');
const jsonInput = element<HTMLInputElement>('jsonInput');

let sheet: DataSheet = createEmptySheet();
let activeTab: TabId = (TABS.find((tab) => `#${tab.id}` === location.hash)?.id) ?? 'job';
let saveTimer: number | undefined;

function getPath(path: string): unknown {
  return path.split('.').reduce<unknown>((target, key) => (target as Record<string, unknown> | undefined)?.[key], sheet);
}

function setPath(path: string, value: unknown): void {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce<unknown>((current, key) => (current as Record<string, unknown>)[key], sheet) as Record<string, unknown>;
  if (last && target) target[last] = value;
}

function field(path: string, label: string, options: FieldOptions = {}): string {
  const type = options.type ?? 'text';
  const value = getPath(path);
  const common = `id="f-${e(path)}" data-path="${e(path)}" data-type="${type}"`;
  const control = type === 'textarea'
    ? `<textarea ${common} rows="3">${e(value)}</textarea>`
    : `<input ${common} type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${e(value)}" ${options.list ? `list="${options.list}"` : ''}>`;
  return `<div class="field${options.wide || type === 'textarea' ? ' wide' : ''}">
      <label for="f-${e(path)}">${e(label)}</label>
      <div class="control">${control}${options.suffix ? `<span class="suffix">${e(options.suffix)}</span>` : ''}</div>
      ${options.hint ? `<small>${e(options.hint)}</small>` : ''}
    </div>`;
}

function cell(path: string, type: Exclude<FieldType, 'textarea'> = 'text', list?: string, ariaLabel = ''): string {
  return `<input class="cell" data-path="${e(path)}" data-type="${type}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${e(getPath(path))}" ${list ? `list="${list}"` : ''} aria-label="${e(ariaLabel)}">`;
}

const out = (key: string, className = 'out') => `<span class="${className}" data-out="${e(key)}"></span>`;

function card(title: string, body: string, actions = ''): string {
  return `<section class="ds-card"><div class="card-head"><h2>${e(title)}</h2>${actions}</div>${body}</section>`;
}

function resultTable(rows: Array<[string, string, boolean?]>): string {
  return `<table class="result-table"><tbody>${rows
    .map(([label, key, strong]) => `<tr${strong ? ' class="strong"' : ''}><th>${e(label)}</th><td>${out(key)}</td></tr>`)
    .join('')}</tbody></table>`;
}

function renderJob(): string {
  return card('Megbízás', `<div class="fields">
      ${field('job.client', 'Megbízó')}
      ${field('job.purpose', 'Az értékelés célja', { hint: 'pl. „az ingatlan megvásárlása” – a bizonyítványban: „… céljával”' })}
      ${field('job.valuedRight', 'Értékelt jog')}
      ${field('job.reportDate', 'Értékelés dátuma', { type: 'date' })}
      ${field('job.inspectionDate', 'Helyszíni szemle', { type: 'date' })}
      ${field('job.titleDeedDate', 'Tulajdoni lap dátuma', { type: 'date' })}
      ${field('job.providedDocuments', 'Megbízó által átadott dokumentumok', { wide: true })}
      ${field('job.place', 'Kelt (település)')}
      ${field('job.copyLabel', 'Példány jelölése')}
    </div>`)
    + card('Értékelő', `<div class="fields">
      ${field('appraiser.name', 'Név / cégnév')}
      ${field('appraiser.title', 'Megnevezés')}
      ${field('appraiser.registryNumber', 'Névjegyzék szám')}
      ${field('appraiser.taxNumber', 'Adószám')}
    </div><p class="note">Az értékelő adatait ez a böngésző megjegyzi, és új munkánál automatikusan kitölti.</p>`);
}

function renderProperty(): string {
  return card('3.1. Az ingatlan adatai', `<div class="fields">
      ${field('property.address', 'Cím', { wide: true })}
      ${field('property.hrsz', 'Helyrajzi szám')}
      ${field('property.zone', 'Helye', { list: 'zoneList' })}
      ${field('property.designation', 'Megnevezés')}
      ${field('property.landRegistryArea', 'Területe (tulajdoni lap szerint)')}
      ${field('property.ownershipShare', 'Tulajdoni hányad')}
      ${field('property.owner', 'Bejegyzett tulajdonos')}
      ${field('property.marginalNotes', 'Széljegyek')}
      ${field('property.entries', 'Bejegyzések')}
      ${field('property.encumbrances', 'Terhelések')}
      ${field('property.discrepancies', 'Esetleges eltérések')}
      ${field('property.identification', 'Beazonosíthatóság', { type: 'textarea' })}
    </div>`)
    + card('3.2. Az ingatlan környezete', `<div class="fields">
      ${field('environment.settlement', 'Település neve, típusa')}
      ${field('environment.access', 'Megközelíthetőség')}
      ${field('environment.location', 'Településen belüli elhelyezkedés', { type: 'textarea' })}
      ${field('environment.transport', 'Közlekedési eszközök', { wide: true })}
      ${field('environment.infrastructure', 'Infrastrukturális ellátottság', { type: 'textarea' })}
      ${field('environment.economy', 'Gazdasági, piaci környezet', { type: 'textarea' })}
      ${field('environment.surroundingUse', 'Környező ingatlanok jellemző használata')}
      ${field('environment.parking', 'Parkolás módja')}
      ${field('environment.utilities', 'Közműellátottság', { wide: true })}
    </div>`);
}

function renderBuilding(): string {
  const text = (key: string, label: string, options: FieldOptions = {}) => field(`building.${key}`, label, options);
  return card('3.3. Általános jellemzők', `<div class="fields">
      ${text('buildingType', 'Felépítmény típusa', { list: 'buildingTypeList' })}
      ${text('currentUse', 'Jelenlegi hasznosítás')}
      ${text('bestUse', 'Legcélszerűbb hasznosítás')}
      ${text('buildYear', 'Építés ideje')}
      ${text('renovation', 'Felújítás ideje és mértéke')}
      ${text('constructionMode', 'Beépítés módja')}
      ${text('floors', 'Szintek száma')}
      ${text('quality', 'Igényszint', { list: 'qualityList' })}
      ${text('physicalConditionPct', 'Fizikai állapot', { type: 'number', suffix: '%' })}
      ${text('description', 'Általános ismertetés', { type: 'textarea' })}
    </div>`)
    + card('Szerkezeti ismertetés', `<div class="fields">
      ${text('foundation', 'Alapozás')}
      ${text('insulation', 'Szigetelés')}
      ${text('verticalStructure', 'Függőleges teherhordó szerkezet')}
      ${text('horizontalStructure', 'Vízszintes teherhordó szerkezet')}
      ${text('partitions', 'Válaszfalak')}
      ${text('roof', 'Tető formája, szerkezete')}
      ${text('roofCover', 'Tetőfedés')}
      ${text('facade', 'Vakolat, külső burkolat')}
      ${text('flooring', 'Padlóburkolat')}
      ${text('windows', 'Nyílászárók szerkezete')}
      ${text('windowCondition', 'Nyílászárók állaga', { list: 'conditionList' })}
      ${text('walls', 'Belső falfelületek')}
      ${text('utilities', 'Közműellátottság')}
      ${text('heating', 'Fűtési mód')}
      ${text('hotWater', 'Melegvíz-ellátás')}
      ${text('telecom', 'Vezetékes távközlés')}
      ${text('elevator', 'Felvonó')}
      ${text('other', 'Egyéb', { type: 'textarea' })}
    </div>`);
}

function renderRooms(): string {
  const rows = sheet.rooms.map((_, index) => `<tr>
      <td>${cell(`rooms.${index}.name`, 'text', 'roomList', 'Helyiség')}</td>
      <td>${cell(`rooms.${index}.level`, 'text', 'levelList', 'Szint')}</td>
      <td>${cell(`rooms.${index}.flooring`, 'text', undefined, 'Padlóburkolat')}</td>
      <td>${cell(`rooms.${index}.condition`, 'text', 'conditionList', 'Műszaki állapot')}</td>
      <td class="narrow">${cell(`rooms.${index}.factor`, 'number', undefined, 'Korrekciós szorzó')}</td>
      <td class="narrow">${cell(`rooms.${index}.area`, 'number', undefined, 'Alapterület')}</td>
      <td class="num">${out(`rooms.${index}.reduced`)}</td>
      <td><button class="icon-btn" type="button" data-action="remove-room" data-index="${index}" aria-label="Sor törlése">✕</button></td>
    </tr>`).join('');
  return card('3.4. Alapterület-kimutatás', `<div class="table-scroll"><table class="ds-grid">
      <thead><tr><th>Helyiség</th><th>Szint</th><th>Padlóburkolat</th><th>Műszaki állapot</th><th>Korr. szorzó</th><th>Alapterület (m²)</th><th>Redukált (m²)</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th colspan="5">Összesen</th><td class="num">${out('rooms.net')}</td><td class="num">${out('rooms.reduced')}</td><td></td></tr></tfoot>
    </table></div>
    <button class="btn outline" type="button" data-action="add-room">＋ Helyiség</button>
    <p class="note">A redukált terület (alapterület × korrekciós szorzó, pl. erkély 0,1) az összes értékelési módszer számítási alapja.</p>
    <div class="fields">${field('property.manualArea', 'Kalkulálható alapterület helyiséglista nélkül', { type: 'number', suffix: 'm²', hint: 'Csak akkor használjuk, ha a helyiséglista üres.' })}</div>`);
}

const DESCRIPTIVE_ROWS = [
  ['address', 'Ingatlan címe'],
  ['environment', 'Környezete'],
  ['type', 'Jelleg, funkció'],
  ['infrastructure', 'Infrastrukturális adottságok'],
  ['buildYear', 'Építés éve'],
  ['condition', 'Műszaki állapot'],
  ['note', 'Megjegyzés'],
  ['source', 'Adat forrása'],
] as const;

function comparisonEditor(key: BlockKey, labels: { price: string; unit: string }): string {
  const block = sheet[key];
  const comps = block.comparables;
  const columns = (render: (index: number) => string) => comps.map((_, index) => `<td>${render(index)}</td>`).join('');
  const sectionRow = (label: string, extra = '') => `<tr class="section"><th colspan="${comps.length + 2}">${e(label)} ${extra}</th></tr>`;
  const inputRow = (field: string, label: string, type: 'text' | 'number' | 'date' = 'number', list?: string, subject = '') =>
    `<tr><th>${e(label)}</th><td class="subject">${subject}</td>${columns((index) => cell(`${key}.comparables.${index}.${field}`, type, list, `${label} – ${index + 1}. összehasonlító`))}</tr>`;
  const outRow = (field: string, label: string, subject = '', strong = false) =>
    `<tr class="${strong ? 'strong' : ''}"><th>${e(label)}</th><td class="subject num">${subject}</td>${columns((index) => out(`${key}.${index}.${field}`))}</tr>`;

  const descriptive = DESCRIPTIVE_ROWS.map(([fieldKey, label]) => `<tr><th>${e(label)}</th>
      <td class="subject">${fieldKey === 'source' ? '' : cell(`${key}.subject.${fieldKey}`, 'text', undefined, `${label} – értékelendő`)}</td>
      ${columns((index) => cell(`${key}.comparables.${index}.${fieldKey}`, 'text', undefined, `${label} – ${index + 1}. összehasonlító`))}</tr>`).join('');
  const adjustments = block.adjustmentLabels.map((_, labelIndex) => `<tr>
      <th><div class="label-edit">${cell(`${key}.adjustmentLabels.${labelIndex}`, 'text', undefined, 'Korrekciós szempont')}<button class="icon-btn" type="button" data-action="remove-adjustment" data-block="${key}" data-index="${labelIndex}" aria-label="Szempont törlése">✕</button></div></th>
      <td class="subject"></td>
      ${columns((index) => `<div class="adj">${cell(`${key}.comparables.${index}.adjustments.${labelIndex}.text`, 'text', 'adjustmentList', 'Minősítés')}${cell(`${key}.comparables.${index}.adjustments.${labelIndex}.factor`, 'number', undefined, 'Szorzó')}</div>`)}
    </tr>`).join('');
  const head = comps.map((_, index) => `<th>${index + 1}. összehasonlító <button class="icon-btn light" type="button" data-action="remove-comparable" data-block="${key}" data-index="${index}" aria-label="${index + 1}. összehasonlító törlése">✕</button></th>`).join('');

  return `<div class="table-scroll"><table class="ds-grid compare">
      <thead><tr><th>Összehasonlítás szempontjai</th><th>Értékelendő</th>${head}</tr></thead>
      <tbody>
        ${descriptive}
        ${sectionRow('Gazdasági tényezők')}
        ${inputRow('price', labels.price)}
        ${inputRow('area', 'Alapterület (m²)', 'number', undefined, out(`${key}.subjectArea`))}
        ${inputRow('extraArea', 'Kiegészítő terület (m²)')}
        ${inputRow('extraFactor', 'Redukáló tényező')}
        ${outRow('reducedArea', 'Redukált terület (m²)')}
        ${outRow('unitPrice', `Fajlagos ár (${labels.unit})`)}
        ${inputRow('dealType', 'Tulajdonátruházás típusa', 'text', 'dealList')}
        ${inputRow('dealFactor', 'Korrekciós tényező')}
        ${inputRow('date', 'Ajánlat / adásvétel időpontja', 'date')}
        ${inputRow('timeFactor', 'Korrekciós tényező (idő)')}
        ${outRow('correctedPrice', key === 'market' ? 'Korrigált ár (Ft)' : 'Korrigált bérleti díj (Ft/hó)')}
        ${outRow('correctedUnitPrice', `Korrigált fajlagos ár (${labels.unit})`)}
        ${sectionRow('Értékkiigazítás az elhelyezkedés, mikrokörnyezet és minőség miatt', `<button class="btn small light" type="button" data-action="add-adjustment" data-block="${key}">＋ Szempont</button>`)}
        ${adjustments}
        ${outRow('adjustmentFactor', 'Korrekciók együttes szorzója')}
        ${outRow('concluded', 'Összehasonlítás következtetése')}
        ${outRow('rounded', 'Kerekített érték', '', true)}
      </tbody>
    </table></div>
    <div class="row-actions">
      <button class="btn outline" type="button" data-action="add-comparable" data-block="${key}" ${comps.length >= MAX_COMPARABLES ? 'disabled' : ''}>＋ Összehasonlító ingatlan</button>
      <span class="note">Az értékmódosító tényezők együttes hatása kivételes esettől eltekintve legfeljebb ±30% lehet – a túllépést pirossal jelezzük.</span>
    </div>`;
}

function renderMarket(): string {
  return card('5.2. Piaci összehasonlító adatokon alapuló értékelés', comparisonEditor('market', { price: 'Nettó ár (Ft)', unit: 'Ft/m²' })
    + resultTable([
      ['Redukált alapterület (m²)', 'market.area'],
      ['Fajlagos átlagár (Ft/m²)', 'market.average'],
      ['Fajlagos átlagár kerekítve (Ft/m²)', 'market.averageRounded'],
      ['Becsült érték', 'market.value'],
      ['Becsült érték kerekítve', 'market.valueRounded', true],
    ]));
}

function renderIncome(): string {
  return card('Piaci bérleti díjak összehasonlítása', comparisonEditor('rent', { price: 'Havi bérleti díj (Ft)', unit: 'Ft/m²/hó' })
    + resultTable([
      ['Fajlagos átlagos bérleti díj (Ft/m²/hó)', 'rent.average'],
      ['Kerekítve (Ft/m²/hó)', 'rent.averageRounded', true],
    ]))
    + card('Direkt tőkésítés', `<div class="fields">
      ${field('income.occupancyPct', 'Kihasználtság', { type: 'number', suffix: '%' })}
      ${field('income.maintenancePct', 'Tulajdonosi fenntartási költség', { type: 'number', suffix: '% a bevételből' })}
      ${field('income.managementPct', 'Menedzselési költség', { type: 'number', suffix: '% a bevételből' })}
      ${field('income.reservePct', 'Felújítási költségalap', { type: 'number', suffix: '% a bevételből' })}
      ${field('income.buildingTax', 'Építményadó', { type: 'number', suffix: 'Ft/év' })}
      ${field('income.capRatePct', 'Tőkésítési ráta', { type: 'number', suffix: '%' })}
      ${field('income.investmentCost', 'Befektetési kiadások', { type: 'number', suffix: 'Ft', hint: 'A hasznosításhoz szükséges ráfordítások összesen.' })}
      ${field('income.capRateNote', 'A tőkésítési ráta indoklása', { type: 'textarea' })}
    </div>${resultTable([
      ['Bérbeadható alapterület (m²)', 'income.area'],
      ['Éves potenciális bevétel', 'income.grossAnnual'],
      ['Figyelembe vehető bevétel', 'income.effectiveIncome'],
      ['Fenntartási költség', 'income.maintenance'],
      ['Menedzselési költség', 'income.management'],
      ['Felújítási költségalap', 'income.reserve'],
      ['Éves üzemi eredmény', 'income.netOperatingIncome'],
      ['Tőkésített érték', 'income.capitalized'],
      ['Hozadéki érték (millió Ft-ra kerekítve)', 'income.valueRounded', true],
    ])}`);
}

function renderCost(): string {
  const comps = sheet.cost.landComparables;
  const columns = (render: (index: number) => string) => comps.map((_, index) => `<td>${render(index)}</td>`).join('');
  const inputRow = (key: string, label: string, type: 'text' | 'number' = 'text') =>
    `<tr><th>${e(label)}</th>${columns((index) => cell(`cost.landComparables.${index}.${key}`, type, undefined, `${label} – ${index + 1}.`))}</tr>`;
  const outRow = (key: string, label: string, strong = false) =>
    `<tr class="${strong ? 'strong' : ''}"><th>${e(label)}</th>${columns((index) => out(`cost.land.${index}.${key}`))}</tr>`;
  const corrections = sheet.cost.landCorrectionLabels.map((_, labelIndex) => `<tr>
      <th><div class="label-edit">${cell(`cost.landCorrectionLabels.${labelIndex}`, 'text', undefined, 'Korrekció')}<button class="icon-btn" type="button" data-action="remove-land-correction" data-index="${labelIndex}" aria-label="Korrekció törlése">✕</button></div></th>
      ${columns((index) => `<div class="control">${cell(`cost.landComparables.${index}.correctionsPct.${labelIndex}`, 'number', undefined, 'Korrekció %')}<span class="suffix">%</span></div>`)}
    </tr>`).join('');
  const head = comps.map((_, index) => `<th>${index + 1}. összehasonlító <button class="icon-btn light" type="button" data-action="remove-land" data-index="${index}" aria-label="Törlés">✕</button></th>`).join('');
  const buildings = sheet.cost.buildings.map((_, index) => `<tr>
      <td>${cell(`cost.buildings.${index}.name`, 'text', undefined, 'Megnevezés')}</td>
      <td class="narrow">${cell(`cost.buildings.${index}.area`, 'number', undefined, 'Nettó alapterület')}</td>
      <td>${cell(`cost.buildings.${index}.unitCost`, 'number', undefined, 'Pótlási költség Ft/m²')}</td>
      <td class="num">${out(`cost.b.${index}.gross`)}</td>
      <td class="narrow">${cell(`cost.buildings.${index}.physicalPct`, 'number', undefined, 'Fizikai avulás %')}</td>
      <td class="narrow">${cell(`cost.buildings.${index}.functionalPct`, 'number', undefined, 'Erkölcsi avulás %')}</td>
      <td class="narrow">${cell(`cost.buildings.${index}.marketPct`, 'number', undefined, 'Piaci avulás %')}</td>
      <td class="num">${out(`cost.b.${index}.net`)}</td>
      <td class="actions-cell">
        <button class="icon-btn" type="button" data-action="building-area-from-rooms" data-index="${index}" title="Nettó terület átvétele a helyiséglistából" aria-label="Terület a helyiséglistából">⇣</button>
        <button class="icon-btn" type="button" data-action="remove-building" data-index="${index}" aria-label="Sor törlése">✕</button>
      </td>
    </tr>`).join('');

  return card('Telekérték (TÉ) meghatározása', `<div class="fields">
      ${field('cost.landArea', 'Figyelembe vett telekterület', { type: 'number', suffix: 'm²', hint: 'Társasházi lakásnál a tulajdoni hányadnak megfelelő telekrész.' })}
    </div>
    <div class="table-scroll"><table class="ds-grid compare">
      <thead><tr><th>Szempont</th>${head}</tr></thead>
      <tbody>
        ${inputRow('location', 'Elhelyezkedés, fekvés')}
        ${inputRow('zoning', 'Művelési ág, besorolás')}
        ${inputRow('utilities', 'Közművesítettség')}
        ${inputRow('source', 'Adat forrása, dátuma')}
        ${inputRow('area', 'Telekterület (m²)', 'number')}
        ${inputRow('price', 'Tranzakciós / kínálati ár (Ft)', 'number')}
        ${outRow('unitPrice', 'Fajlagos ár (Ft/m²)')}
        ${inputRow('priceCorrectionPct', 'Kínálati ár / árváltozási korrekció (%)', 'number')}
        ${outRow('correctedUnitPrice', 'Korrigált fajlagos ár (Ft/m²)')}
        <tr class="section"><th colspan="${comps.length + 1}">Korrekciók (%) <button class="btn small light" type="button" data-action="add-land-correction">＋ Korrekció</button></th></tr>
        ${corrections}
        ${outRow('totalCorrectionPct', 'Összes korrekció (%)')}
        ${outRow('modifiedUnitPrice', 'Módosított alapár (Ft/m²)', true)}
      </tbody>
    </table></div>
    <button class="btn outline" type="button" data-action="add-land" ${comps.length >= MAX_COMPARABLES ? 'disabled' : ''}>＋ Összehasonlító telek</button>
    ${resultTable([
      ['Módosított alapár átlaga (Ft/m²)', 'cost.landUnitAverage'],
      ['TÉ (10 ezer Ft-ra kerekítve)', 'cost.landValueRounded', true],
    ])}`)
    + card('Felépítmények (FÉ) értékének megállapítása', `<div class="table-scroll"><table class="ds-grid">
      <thead><tr><th>Megnevezés</th><th>Nettó alapterület (m²)</th><th>Pótlási költség (Ft/m²)</th><th>Pótlási költség (Ft)</th><th>Fizikai avulás %</th><th>Erkölcsi avulás %</th><th>Piaci avulás %</th><th>Nettó pótlási költség (Ft)</th><th></th></tr></thead>
      <tbody>${buildings}</tbody>
    </table></div>
    <button class="btn outline" type="button" data-action="add-building">＋ Felépítmény</button>
    <p class="note">Nettó pótlási költség = terület × fajlagos költség × (1 − fizikai) × (1 − erkölcsi) × (1 − piaci avulás). Ha a környezeti avulás meghaladja a 20%-ot, a módszer nem alkalmazható.</p>
    ${resultTable([
      ['FÉ (100 ezer Ft-ra kerekítve)', 'cost.buildingValueRounded'],
      ['Az ingatlan értéke költség módszerrel (TÉ + FÉ)', 'cost.total', true],
    ])}`);
}

function renderSummary(): string {
  const weights = (['market', 'income', 'cost'] as const).map((key) => `<tr>
      <th>${e({ market: 'Piaci összehasonlító', income: 'Hozamszámítás', cost: 'Költségszámítás' }[key])}</th>
      <td class="num">${out(`summary.${key}.value`)}</td>
      <td class="narrow">${cell(`weights.${key}`, 'number', undefined, 'Súlyozás %')}</td>
      <td class="num">${out(`summary.${key}.weighted`)}</td>
    </tr>`).join('');
  return card('5.5. Az eredmények összefoglalása', `<div class="table-scroll"><table class="ds-grid">
      <thead><tr><th>Módszer</th><th>Megállapított érték</th><th>Súlyozás %</th><th>Számított érték</th></tr></thead>
      <tbody>${weights}</tbody>
      <tfoot>
        <tr><th>Súlyok összege</th><td></td><td class="num">${out('summary.weightSum')}</td><td></td></tr>
        <tr class="strong"><th colspan="3">Az ingatlan forgalmi értéke kerekítve</th><td class="num">${out('summary.final')}</td></tr>
      </tfoot>
    </table></div>`)
    + card('Szöveges részek', `<div class="fields">
      ${field('texts.methodNote', '5.1. Az alkalmazott módszer, sajátosságok', { type: 'textarea' })}
      ${field('texts.conclusion', '5.5. Következtetés', { type: 'textarea' })}
      ${field('texts.certificateNotes', 'Értékelési bizonyítvány – megjegyzések (soronként egy pont)', { type: 'textarea' })}
      ${field('texts.limitingConditions', '2.2. Korlátozó feltételek (soronként egy pont)', { type: 'textarea' })}
    </div>`);
}

function renderAttachments(): string {
  const items = sheet.attachments.map((item, index) => `<li class="attachment">
      <img src="${e(item.dataUrl)}" alt="">
      <div class="attachment-fields">
        <select class="cell" data-path="attachments.${index}.kind" data-type="text" aria-label="Típus">
          ${ATTACHMENT_KINDS.map((kind) => `<option${kind === item.kind ? ' selected' : ''}>${e(kind)}</option>`).join('')}
        </select>
        ${cell(`attachments.${index}.caption`, 'text', undefined, 'Felirat')}
      </div>
      <div class="actions-cell">
        <button class="icon-btn" type="button" data-action="move-attachment" data-index="${index}" data-step="-1" aria-label="Feljebb" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-btn" type="button" data-action="move-attachment" data-index="${index}" data-step="1" aria-label="Lejjebb" ${index === sheet.attachments.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="icon-btn" type="button" data-action="remove-attachment" data-index="${index}" aria-label="Törlés">✕</button>
      </div>
    </li>`).join('');
  return card('6. Mellékletek', `<div class="row-actions">
      <label class="inline-field">Típus
        <select id="attachmentKind">${ATTACHMENT_KINDS.map((kind) => `<option>${e(kind)}</option>`).join('')}</select>
      </label>
      <button class="btn outline" type="button" data-action="pick-attachments">＋ Képek hozzáadása</button>
      <button class="btn outline" type="button" data-action="import-photosheet">Fotólap aktuális munkájának átvétele</button>
      <button class="btn outline" type="button" data-action="import-photosheet-file">Fotólap JSON-munkafájl…</button>
      <input id="attachmentInput" type="file" accept="image/*" multiple hidden>
      <input id="photoSheetInput" type="file" accept=".json,application/json" hidden>
    </div>
    <p class="note">Térképrészlet, tulajdoni lap, alaprajz és fotók képként csatolhatók. A fotók a nyomtatásban oldalanként hatosával jelennek meg. A képek csak ebben a böngészőben és a mentett JSON-fájlban tárolódnak.</p>
    ${items ? `<ul class="attachment-list">${items}</ul>` : '<p class="empty">Még nincs melléklet.</p>'}`);
}

const RENDERERS: Record<TabId, () => string> = {
  job: renderJob,
  property: renderProperty,
  building: renderBuilding,
  rooms: renderRooms,
  market: renderMarket,
  income: renderIncome,
  cost: renderCost,
  summary: renderSummary,
  attachments: renderAttachments,
};

function comparisonOutputs(prefix: string, result: ComparisonResult, values: Map<string, string>, warnings: Set<string>): void {
  result.items.forEach((item, index) => {
    const key = `${prefix}.${index}`;
    values.set(`${key}.reducedArea`, item.valid ? formatDecimal(item.reducedArea) : '–');
    values.set(`${key}.unitPrice`, item.valid ? formatInt(item.unitPrice) : '–');
    values.set(`${key}.correctedPrice`, item.valid ? formatInt(item.correctedPrice) : '–');
    values.set(`${key}.correctedUnitPrice`, item.valid ? formatInt(item.correctedUnitPrice) : '–');
    values.set(`${key}.adjustmentFactor`, `${formatDecimal(item.adjustmentFactor)} (${item.adjustmentFactor >= 1 ? '+' : ''}${formatDecimal((item.adjustmentFactor - 1) * 100)}%)`);
    values.set(`${key}.concluded`, item.valid ? formatInt(item.concluded) : '–');
    values.set(`${key}.rounded`, item.valid ? formatInt(item.rounded) : '–');
    if (item.outOfRange) warnings.add(`${key}.adjustmentFactor`);
  });
  values.set(`${prefix}.average`, formatInt(result.average));
  values.set(`${prefix}.averageRounded`, formatInt(result.averageRounded));
}

function collectOutputs(calc: Calculation): { values: Map<string, string>; warnings: Set<string> } {
  const values = new Map<string, string>();
  const warnings = new Set<string>();
  sheet.rooms.forEach((room, index) => values.set(`rooms.${index}.reduced`, formatDecimal(room.area * room.factor)));
  values.set('rooms.net', formatDecimal(calc.rooms.netArea));
  values.set('rooms.reduced', formatDecimal(calc.rooms.reducedArea));

  comparisonOutputs('market', calc.market, values, warnings);
  comparisonOutputs('rent', calc.income.rent, values, warnings);
  values.set('market.subjectArea', formatDecimal(calc.area));
  values.set('rent.subjectArea', formatDecimal(calc.area));
  values.set('market.area', formatDecimal(calc.area));
  values.set('market.value', formatFt(calc.market.value));
  values.set('market.valueRounded', formatFt(calc.market.valueRounded));

  const income = calc.income;
  values.set('income.area', formatDecimal(income.area));
  for (const key of ['grossAnnual', 'effectiveIncome', 'maintenance', 'management', 'reserve', 'netOperatingIncome', 'capitalized', 'valueRounded'] as const) {
    values.set(`income.${key}`, formatFt(income[key]));
  }

  const cost = calc.cost;
  cost.land.forEach((item, index) => {
    values.set(`cost.land.${index}.unitPrice`, item.valid ? formatInt(item.unitPrice) : '–');
    values.set(`cost.land.${index}.correctedUnitPrice`, item.valid ? formatInt(item.correctedUnitPrice) : '–');
    values.set(`cost.land.${index}.totalCorrectionPct`, `${formatDecimal(item.totalCorrectionPct)} %`);
    values.set(`cost.land.${index}.modifiedUnitPrice`, item.valid ? formatInt(item.modifiedUnitPrice) : '–');
  });
  cost.buildings.forEach((item, index) => {
    values.set(`cost.b.${index}.gross`, formatInt(item.grossCost));
    values.set(`cost.b.${index}.net`, formatInt(item.netCost));
  });
  values.set('cost.landUnitAverage', formatInt(cost.landUnitAverage));
  values.set('cost.landValueRounded', formatFt(cost.landValueRounded));
  values.set('cost.buildingValueRounded', formatFt(cost.buildingValueRounded));
  values.set('cost.total', formatFt(cost.total));

  for (const row of calc.summary) {
    values.set(`summary.${row.key}.value`, formatFt(row.value));
    values.set(`summary.${row.key}.weighted`, formatFt(row.weighted));
  }
  values.set('summary.weightSum', `${formatDecimal(calc.weightSum)} %`);
  if (Math.abs(calc.weightSum - 100) > 1e-9) warnings.add('summary.weightSum');
  values.set('summary.final', formatFt(calc.finalValue));
  return { values, warnings };
}

function refreshOutputs(): void {
  const { values, warnings } = collectOutputs(calculateAll(sheet));
  document.querySelectorAll<HTMLElement>('[data-out]').forEach((node) => {
    const key = node.dataset.out ?? '';
    node.textContent = values.get(key) ?? '';
    node.classList.toggle('warn', warnings.has(key));
  });
}

function renderTabs(): void {
  tabs.innerHTML = TABS.map((tab) => `<button type="button" role="tab" data-tab="${tab.id}" aria-selected="${tab.id === activeTab}" class="${tab.id === activeTab ? 'active' : ''}">${e(tab.label)}</button>`).join('');
}

function renderPanel(): void {
  const scroll = window.scrollY;
  panel.innerHTML = RENDERERS[activeTab]();
  renderTabs();
  refreshOutputs();
  window.scrollTo({ top: scroll });
}

function setStatus(message: string): void {
  statusText.textContent = message;
}

function scheduleSave(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    sheet.updatedAt = Date.now();
    saveCurrent(sheet)
      .then(() => setStatus(`Helyben mentve: ${new Date().toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}`))
      .catch((error: unknown) => setStatus(error instanceof Error ? error.message : 'A helyi mentés nem sikerült.'));
  }, 400);
}

function structuralChange(): void {
  renderPanel();
  scheduleSave();
}

function replaceSheet(next: DataSheet, message: string): void {
  sheet = next;
  renderPanel();
  scheduleSave();
  setStatus(message);
}

function newSheet(): DataSheet {
  const next = createEmptySheet();
  const appraiser = loadAppraiserDefaults();
  if (appraiser) Object.assign(next.appraiser, Object.fromEntries(Object.entries(appraiser).filter(([key, value]) => key in next.appraiser && typeof value === 'string')));
  return next;
}

panel.addEventListener('input', (event) => {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  const path = target.dataset.path;
  if (!path) return;
  if (target.dataset.type === 'number') {
    const parsed = Number.parseFloat(target.value.replace(',', '.'));
    setPath(path, Number.isFinite(parsed) ? parsed : 0);
  } else {
    setPath(path, target.value);
  }
  if (path.startsWith('appraiser.')) saveAppraiserDefaults(sheet.appraiser);
  refreshOutputs();
  scheduleSave();
});

function blockOf(button: HTMLElement): BlockKey {
  return button.dataset.block === 'rent' ? 'rent' : 'market';
}

async function addAttachments(files: FileList, kind: string): Promise<void> {
  let added = 0;
  for (const file of Array.from(files)) {
    if (!file.type.startsWith('image/')) continue;
    const url = URL.createObjectURL(file);
    try {
      const prepared = await prepareImage(url, MAX_ATTACHMENT_BYTES, kind === 'Fotó' ? 1400 : 2000);
      sheet.attachments.push({ id: newId(), kind, caption: kind === 'Fotó' ? '' : kind, dataUrl: prepared.dataUrl });
      added += 1;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  structuralChange();
  setStatus(`${added} kép hozzáadva.`);
}

function importPhotoSheet(value: unknown): void {
  const session = value as { address?: unknown; hrsz?: unknown; photos?: unknown } | null;
  const photos = Array.isArray(session?.photos) ? session.photos as Array<{ dataUrl?: unknown; caption?: unknown }> : [];
  const valid = photos.filter((photo) => typeof photo.dataUrl === 'string' && photo.dataUrl.startsWith('data:image/'));
  if (!valid.length) throw new Error('A Fotólap munkában nincs átvehető fotó.');
  for (const photo of valid) {
    sheet.attachments.push({ id: newId(), kind: 'Fotó', caption: typeof photo.caption === 'string' ? photo.caption : '', dataUrl: photo.dataUrl as string });
  }
  if (!sheet.property.address && typeof session?.address === 'string') sheet.property.address = session.address;
  if (!sheet.property.hrsz && typeof session?.hrsz === 'string') sheet.property.hrsz = session.hrsz;
  structuralChange();
  setStatus(`${valid.length} fotó átvéve a Fotólapból.`);
}

panel.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!button) return;
  const index = Number(button.dataset.index);
  switch (button.dataset.action) {
    case 'add-room':
      sheet.rooms.push(createRoom({ level: sheet.rooms.at(-1)?.level ?? '', condition: sheet.rooms.at(-1)?.condition ?? '' }));
      break;
    case 'remove-room':
      sheet.rooms.splice(index, 1);
      break;
    case 'add-comparable': {
      const block = sheet[blockOf(button)];
      block.comparables.push(createComparable(block.adjustmentLabels.length));
      break;
    }
    case 'remove-comparable':
      if (!confirm(`Törlöd a(z) ${index + 1}. összehasonlító ingatlant?`)) return;
      sheet[blockOf(button)].comparables.splice(index, 1);
      break;
    case 'add-adjustment': {
      const block = sheet[blockOf(button)];
      block.adjustmentLabels.push('új szempont');
      block.comparables.forEach((comparable) => comparable.adjustments.push({ text: 'hasonló', factor: 1 }));
      break;
    }
    case 'remove-adjustment': {
      const block = sheet[blockOf(button)];
      block.adjustmentLabels.splice(index, 1);
      block.comparables.forEach((comparable) => comparable.adjustments.splice(index, 1));
      break;
    }
    case 'add-land':
      sheet.cost.landComparables.push(createLandComparable(sheet.cost.landCorrectionLabels.length));
      break;
    case 'remove-land':
      sheet.cost.landComparables.splice(index, 1);
      break;
    case 'add-land-correction':
      sheet.cost.landCorrectionLabels.push('új korrekció');
      sheet.cost.landComparables.forEach((comparable) => comparable.correctionsPct.push(0));
      break;
    case 'remove-land-correction':
      sheet.cost.landCorrectionLabels.splice(index, 1);
      sheet.cost.landComparables.forEach((comparable) => comparable.correctionsPct.splice(index, 1));
      break;
    case 'add-building':
      sheet.cost.buildings.push(createCostBuilding());
      break;
    case 'remove-building':
      sheet.cost.buildings.splice(index, 1);
      break;
    case 'building-area-from-rooms': {
      const building = sheet.cost.buildings[index];
      building.area = Math.round(calculateAll(sheet).rooms.netArea * 100) / 100;
      if (!building.name) building.name = sheet.property.designation;
      break;
    }
    case 'move-attachment': {
      const target = index + Number(button.dataset.step);
      if (target < 0 || target >= sheet.attachments.length) return;
      const [item] = sheet.attachments.splice(index, 1);
      sheet.attachments.splice(target, 0, item);
      break;
    }
    case 'remove-attachment':
      sheet.attachments.splice(index, 1);
      break;
    case 'pick-attachments':
      element<HTMLInputElement>('attachmentInput').click();
      return;
    case 'import-photosheet-file':
      element<HTMLInputElement>('photoSheetInput').click();
      return;
    case 'import-photosheet':
      loadPhotoSheetSession()
        .then((session) => {
          if (!session) throw new Error('Ebben a böngészőben nincs mentett Fotólap munka.');
          importPhotoSheet(session);
        })
        .catch((error: unknown) => setStatus(error instanceof Error ? error.message : 'A Fotólap munka nem olvasható.'));
      return;
    default:
      return;
  }
  structuralChange();
});

panel.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.id === 'attachmentInput' && input.files?.length) {
    const kind = element<HTMLSelectElement>('attachmentKind').value;
    void addAttachments(input.files, kind).catch((error: unknown) => setStatus(error instanceof Error ? error.message : 'A kép nem tölthető be.'));
    input.value = '';
  }
  if (input.id === 'photoSheetInput' && input.files?.[0]) {
    input.files[0].text()
      .then((text) => importPhotoSheet(JSON.parse(text)))
      .catch((error: unknown) => setStatus(error instanceof Error ? error.message : 'A Fotólap munkafájl nem olvasható.'));
    input.value = '';
  }
});

tabs.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-tab]');
  if (!button) return;
  activeTab = button.dataset.tab as TabId;
  history.replaceState(null, '', `#${activeTab}`);
  window.scrollTo({ top: 0 });
  renderPanel();
});

function reportProblems(calc: Calculation): string[] {
  const problems: string[] = [];
  if (!sheet.property.address.trim()) problems.push('hiányzik az ingatlan címe');
  if (!sheet.property.hrsz.trim()) problems.push('hiányzik a helyrajzi szám');
  if (!sheet.appraiser.name.trim() || !sheet.appraiser.registryNumber.trim()) problems.push('hiányoznak az értékelő adatai');
  if (Math.abs(calc.weightSum - 100) > 1e-9) problems.push(`a súlyok összege ${formatDecimal(calc.weightSum)}% (100% helyett)`);
  if (calc.summary.some((row) => row.weight > 0 && row.value <= 0)) problems.push('súlyozott módszerhez nincs számított érték');
  return problems;
}

function buildReport(): boolean {
  const calc = calculateAll(sheet);
  const problems = reportProblems(calc);
  if (problems.length && !confirm(`Figyelem:\n- ${problems.join('\n- ')}\n\nFolytatod?`)) return false;
  report.innerHTML = renderReport(sheet, calc);
  reportPageStyle.textContent = reportPageCss(sheet);
  return true;
}

function printReport(): void {
  const title = document.title;
  document.title = `Értékbecslés – ${sheet.property.address || 'ingatlan'}`;
  window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
  window.print();
}

element('previewReport').addEventListener('click', () => {
  if (!buildReport()) return;
  document.body.classList.add('preview-mode');
  window.scrollTo({ top: 0 });
});

element('printReport').addEventListener('click', () => {
  if (buildReport()) printReport();
});

element('printFromPreview').addEventListener('click', printReport);

element('closePreview').addEventListener('click', () => {
  document.body.classList.remove('preview-mode');
});

element('saveJson').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(sheet, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  const slug = (sheet.property.address || 'ertekbecsles').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').slice(0, 60);
  link.href = URL.createObjectURL(blob);
  link.download = `adatlap_${slug}_${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  setStatus('Munkafájl letöltve.');
});

element('openJson').addEventListener('click', () => jsonInput.click());

jsonInput.addEventListener('change', () => {
  const file = jsonInput.files?.[0];
  jsonInput.value = '';
  if (!file) return;
  file.text()
    .then((text) => replaceSheet(normalizeSheet(JSON.parse(text)), `Megnyitva: ${file.name}`))
    .catch((error: unknown) => setStatus(error instanceof Error ? error.message : 'A munkafájl nem olvasható.'));
});

element('loadSample').addEventListener('click', () => {
  if (!confirm('A minta betöltése felülírja az aktuális munkát. Folytatod?')) return;
  replaceSheet(createSampleSheet(), 'Mintaadatok betöltve.');
});

element('newSheet').addEventListener('click', () => {
  if (!confirm('Új munkát kezdesz? A jelenlegi adatok törlődnek (előtte érdemes JSON-ba menteni).')) return;
  replaceSheet(newSheet(), 'Új munka.');
});

async function init(): Promise<void> {
  try {
    const stored = await loadCurrent();
    sheet = stored ? normalizeSheet(stored) : newSheet();
    setStatus(stored ? 'Az utolsó munka betöltve.' : 'Új munka.');
  } catch (error) {
    sheet = newSheet();
    setStatus(error instanceof Error ? `A helyi munka nem tölthető be: ${error.message}` : 'A helyi munka nem tölthető be.');
  }
  renderPanel();
}

void init();
