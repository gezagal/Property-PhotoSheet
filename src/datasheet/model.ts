import { DEFAULT_LIMITING_CONDITIONS } from './boilerplate';

export const DATASHEET_VERSION = 1;

export interface Room {
  id: string;
  name: string;
  level: string;
  flooring: string;
  condition: string;
  factor: number;
  area: number;
}

export interface Adjustment {
  text: string;
  factor: number;
}

export interface Comparable {
  id: string;
  address: string;
  environment: string;
  type: string;
  infrastructure: string;
  buildYear: string;
  condition: string;
  note: string;
  source: string;
  price: number;
  area: number;
  extraArea: number;
  extraFactor: number;
  dealType: string;
  dealFactor: number;
  date: string;
  timeFactor: number;
  adjustments: Adjustment[];
}

export interface SubjectDescription {
  address: string;
  environment: string;
  type: string;
  infrastructure: string;
  buildYear: string;
  condition: string;
  note: string;
}

export interface ComparisonBlock {
  subject: SubjectDescription;
  adjustmentLabels: string[];
  comparables: Comparable[];
}

export interface IncomeParameters {
  occupancyPct: number;
  maintenancePct: number;
  managementPct: number;
  reservePct: number;
  buildingTax: number;
  investmentCost: number;
  capRatePct: number;
  capRateNote: string;
}

export interface LandComparable {
  id: string;
  location: string;
  zoning: string;
  utilities: string;
  source: string;
  price: number;
  area: number;
  priceCorrectionPct: number;
  correctionsPct: number[];
}

export interface CostBuilding {
  id: string;
  name: string;
  area: number;
  unitCost: number;
  physicalPct: number;
  functionalPct: number;
  marketPct: number;
}

export interface CostApproach {
  landArea: number;
  landCorrectionLabels: string[];
  landComparables: LandComparable[];
  buildings: CostBuilding[];
}

export type MethodKey = 'market' | 'income' | 'cost';

export interface Attachment {
  id: string;
  kind: string;
  caption: string;
  dataUrl: string;
}

export interface DataSheet {
  version: typeof DATASHEET_VERSION;
  updatedAt: number;
  job: {
    client: string;
    purpose: string;
    valuedRight: string;
    reportDate: string;
    inspectionDate: string;
    titleDeedDate: string;
    providedDocuments: string;
    place: string;
    copyLabel: string;
  };
  appraiser: {
    name: string;
    title: string;
    registryNumber: string;
    taxNumber: string;
  };
  property: {
    address: string;
    hrsz: string;
    zone: string;
    designation: string;
    landRegistryArea: string;
    ownershipShare: string;
    owner: string;
    marginalNotes: string;
    entries: string;
    encumbrances: string;
    discrepancies: string;
    identification: string;
    manualArea: number;
  };
  environment: {
    settlement: string;
    location: string;
    access: string;
    transport: string;
    infrastructure: string;
    economy: string;
    surroundingUse: string;
    parking: string;
    utilities: string;
  };
  building: {
    buildingType: string;
    currentUse: string;
    bestUse: string;
    buildYear: string;
    renovation: string;
    constructionMode: string;
    floors: string;
    description: string;
    foundation: string;
    insulation: string;
    verticalStructure: string;
    horizontalStructure: string;
    partitions: string;
    roof: string;
    roofCover: string;
    facade: string;
    flooring: string;
    windows: string;
    windowCondition: string;
    walls: string;
    utilities: string;
    heating: string;
    hotWater: string;
    telecom: string;
    elevator: string;
    quality: string;
    physicalConditionPct: number;
    other: string;
  };
  rooms: Room[];
  market: ComparisonBlock;
  rent: ComparisonBlock;
  income: IncomeParameters;
  cost: CostApproach;
  weights: Record<MethodKey, number>;
  texts: {
    certificateNotes: string;
    limitingConditions: string;
    methodNote: string;
    conclusion: string;
  };
  attachments: Attachment[];
}

export const ATTACHMENT_KINDS = ['Térképrészlet', 'Tulajdoni lap másolat', 'Alaprajz', 'Fotó', 'Összehasonlító ingatlan', 'Egyéb'];

export const DEFAULT_CERTIFICATE_NOTES = [
  'Fenti értékek ÁFA-t nem tartalmaznak, az ingatlan 1/1 tulajdonjogára, per-, igény- és tehermentes állapotra vonatkoznak.',
  'Az ingatlanértékelés érvényességi ideje: 3 hónap.',
  'Az értékelés célja az ingatlan forgalmi (piaci) értékének megállapítása.',
  'A forgalmi érték megállapításának módszere, az értékelési dokumentáció tartalmi és formai követelményeinek leírása és az értékmeghatározás menete a dokumentációban megtalálható.',
].join('\n');

const DEFAULT_METHOD_NOTE = 'Az ingatlan adottságait figyelembe véve a forgalmi értéket a piaci összehasonlító adatok alapján, valamint ellenőrző jelleggel hozam alapú számítással becsültük meg. Az összehasonlított ingatlanok áraiból és méreteiből következő fajlagos árakat az elsődleges adottságok (méretek, jogi helyzet, időtényező stb.) szerint azonos értékelési alapra hoztuk, majd az értékmódosító tényezők hatásaival korrigáltuk.';

const DEFAULT_CONCLUSION = 'Az ingatlan végső forgalmi értékét a piaci összehasonlító adatok alapján számított módszerrel határoztuk meg.';

const DEFAULT_CAP_RATE_NOTE = 'A rátaképzést ún. build-up módszerrel határoztuk meg, amely során a kockázatmentes befektetések hozamából indultunk ki, mely alapját az 5 éves magyar állampapír (fix kamatozású) referenciahozama szolgáltatta, és erre építve határoztuk meg a szektorra jellemző kockázatokat, valamint az ingatlan adottságaira tekintettel a kamatfelárat.';

export function newId(): string {
  return crypto.randomUUID();
}

export function createRoom(partial: Partial<Room> = {}): Room {
  return { id: newId(), name: '', level: '', flooring: '', condition: '', factor: 1, area: 0, ...partial };
}

export function createComparable(adjustmentCount: number, partial: Partial<Comparable> = {}): Comparable {
  return {
    id: newId(),
    address: '',
    environment: '',
    type: '',
    infrastructure: '',
    buildYear: '',
    condition: '',
    note: '',
    source: '',
    price: 0,
    area: 0,
    extraArea: 0,
    extraFactor: 0,
    dealType: 'kínálat',
    dealFactor: 0.95,
    date: '',
    timeFactor: 1,
    adjustments: Array.from({ length: adjustmentCount }, () => ({ text: 'hasonló', factor: 1 })),
    ...partial,
  };
}

export function createLandComparable(correctionCount: number, partial: Partial<LandComparable> = {}): LandComparable {
  return {
    id: newId(),
    location: '',
    zoning: '',
    utilities: '',
    source: '',
    price: 0,
    area: 0,
    priceCorrectionPct: -10,
    correctionsPct: Array.from({ length: correctionCount }, () => 0),
    ...partial,
  };
}

export function createCostBuilding(partial: Partial<CostBuilding> = {}): CostBuilding {
  return { id: newId(), name: '', area: 0, unitCost: 0, physicalPct: 0, functionalPct: 0, marketPct: 0, ...partial };
}

function emptySubject(): SubjectDescription {
  return { address: '', environment: '', type: '', infrastructure: '', buildYear: '', condition: '', note: '' };
}

export function createEmptySheet(): DataSheet {
  const marketLabels = ['parkolóhelyek', 'alapterület', 'műszaki állapot', 'alaprajzi elrendezés', 'épület műszaki állapota', 'épületen belüli elhelyezkedés'];
  const rentLabels = ['felszereltség', 'alapterület', 'környezeti korrekció', 'műszaki állapot', 'épület műszaki állapota'];
  const landLabels = ['Alapterületi eltérés', 'Elhelyezkedés', 'Beépíthetőség', 'Bontandó építmény', 'Építési engedély', 'Közművek'];
  return {
    version: DATASHEET_VERSION,
    updatedAt: Date.now(),
    job: {
      client: '',
      purpose: 'forgalmi érték megállapítása',
      valuedRight: '1/1 tulajdonjog',
      reportDate: new Date().toISOString().slice(0, 10),
      inspectionDate: '',
      titleDeedDate: '',
      providedDocuments: 'az ingatlan tulajdoni lap másolatát',
      place: 'Budapest',
      copyLabel: '1. sz. példány',
    },
    appraiser: { name: '', title: 'Ingatlanvagyon-értékelő', registryNumber: '', taxNumber: '' },
    property: {
      address: '',
      hrsz: '',
      zone: 'Belterület',
      designation: 'lakás',
      landRegistryArea: '',
      ownershipShare: '1/1',
      owner: '',
      marginalNotes: 'nincs',
      entries: 'nincs',
      encumbrances: 'nincs',
      discrepancies: 'nincs',
      identification: '',
      manualArea: 0,
    },
    environment: {
      settlement: '',
      location: '',
      access: '',
      transport: '',
      infrastructure: '',
      economy: '',
      surroundingUse: '',
      parking: '',
      utilities: 'villany, víz, csatorna, gáz',
    },
    building: {
      buildingType: 'társasház',
      currentUse: 'lakás',
      bestUse: 'jelenlegi',
      buildYear: '',
      renovation: '',
      constructionMode: '',
      floors: '',
      description: '',
      foundation: '',
      insulation: '',
      verticalStructure: '',
      horizontalStructure: '',
      partitions: '',
      roof: '',
      roofCover: '',
      facade: '',
      flooring: '',
      windows: '',
      windowCondition: '',
      walls: '',
      utilities: '',
      heating: '',
      hotWater: '',
      telecom: '',
      elevator: '',
      quality: '',
      physicalConditionPct: 0,
      other: 'Az értékelés csak a felépítményre vonatkozik, a berendezések, felszerelések értékét nem tartalmazza.',
    },
    rooms: [createRoom()],
    market: {
      subject: emptySubject(),
      adjustmentLabels: marketLabels,
      comparables: [1, 2, 3].map(() => createComparable(marketLabels.length)),
    },
    rent: {
      subject: emptySubject(),
      adjustmentLabels: rentLabels,
      comparables: [1, 2, 3].map(() => createComparable(rentLabels.length)),
    },
    income: {
      occupancyPct: 95,
      maintenancePct: 2,
      managementPct: 0,
      reservePct: 1.5,
      buildingTax: 0,
      investmentCost: 0,
      capRatePct: 5.2,
      capRateNote: DEFAULT_CAP_RATE_NOTE,
    },
    cost: {
      landArea: 0,
      landCorrectionLabels: landLabels,
      landComparables: [1, 2, 3].map(() => createLandComparable(landLabels.length)),
      buildings: [createCostBuilding()],
    },
    weights: { market: 100, income: 0, cost: 0 },
    texts: {
      certificateNotes: DEFAULT_CERTIFICATE_NOTES,
      limitingConditions: DEFAULT_LIMITING_CONDITIONS.join('\n'),
      methodNote: DEFAULT_METHOD_NOTE,
      conclusion: DEFAULT_CONCLUSION,
    },
    attachments: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Hiányzó mezőket az alapértelmezéssel tölt fel, hogy régebbi vagy kézzel szerkesztett munkafájl is betölthető legyen.
function mergeDefaults<T>(defaults: T, value: unknown): T {
  if (Array.isArray(defaults)) return (Array.isArray(value) ? value : defaults) as T;
  if (isRecord(defaults)) {
    const source = isRecord(value) ? value : {};
    const result: Record<string, unknown> = {};
    for (const [key, defaultValue] of Object.entries(defaults)) {
      result[key] = mergeDefaults(defaultValue, source[key]);
    }
    return result as T;
  }
  if (typeof defaults === 'number') {
    const numeric = typeof value === 'number' ? value : Number(value);
    return (Number.isFinite(numeric) ? numeric : defaults) as T;
  }
  if (typeof defaults === 'string') return (typeof value === 'string' ? value : defaults) as T;
  return (value ?? defaults) as T;
}

export function normalizeSheet(value: unknown): DataSheet {
  if (!isRecord(value) || value.version !== DATASHEET_VERSION) {
    throw new Error('A fájl nem értékbecslési adatlap munkafájl.');
  }
  const sheet = mergeDefaults(createEmptySheet(), value);
  sheet.rooms = sheet.rooms.map((room) => mergeDefaults(createRoom(), room));
  for (const block of [sheet.market, sheet.rent]) {
    block.adjustmentLabels = block.adjustmentLabels.map(String);
    block.comparables = block.comparables.map((item) => {
      const comparable = mergeDefaults(createComparable(0), item);
      comparable.adjustments = block.adjustmentLabels.map((_, index) =>
        mergeDefaults({ text: 'hasonló', factor: 1 }, comparable.adjustments[index]));
      return comparable;
    });
  }
  sheet.cost.landCorrectionLabels = sheet.cost.landCorrectionLabels.map(String);
  sheet.cost.landComparables = sheet.cost.landComparables.map((item) => {
    const comparable = mergeDefaults(createLandComparable(0), item);
    comparable.correctionsPct = sheet.cost.landCorrectionLabels.map((_, index) => mergeDefaults(0, comparable.correctionsPct[index]));
    return comparable;
  });
  sheet.cost.buildings = sheet.cost.buildings.map((item) => mergeDefaults(createCostBuilding(), item));
  sheet.attachments = sheet.attachments
    .map((item) => mergeDefaults({ id: newId(), kind: 'Fotó', caption: '', dataUrl: '' }, item))
    .filter((item) => item.dataUrl.startsWith('data:image/'));
  return sheet;
}

// Anonimizált minta: a számadatok egy valós (2026. szeptemberi) budapesti panellakás-értékelésből származnak.
export function createSampleSheet(): DataSheet {
  const sheet = createEmptySheet();
  Object.assign(sheet.job, {
    client: 'Minta Megbízó',
    purpose: 'az ingatlan megvásárlása',
    reportDate: '2026-09-16',
    inspectionDate: '2026-09-16',
    titleDeedDate: '2026-08-12',
  });
  Object.assign(sheet.appraiser, { name: 'Minta Értékelő e.v.', registryNumber: '000000/2025', taxNumber: '00000000-0-00' });
  Object.assign(sheet.property, {
    address: '1043 Budapest, Minta utca 1. földszint 1/A',
    hrsz: '00000/0/A/0',
    landRegistryArea: '68 m²',
    owner: 'Minta Tulajdonos',
    identification: 'Az ingatlan beazonosítása lehetséges, a társasházon házszám, a lakás bejárata mellett lakásszám található.',
  });
  Object.assign(sheet.environment, {
    settlement: 'Budapest, főváros',
    location: 'Városias, teljes közműellátottságú utca, kiépített úthálózattal és széles körű kereskedelmi-szolgáltatási infrastruktúrával.',
    access: 'Szabályozott, szilárd burkolatú úton jó',
    transport: 'Tömegközlekedés (busz, villamos, metró), személygépkocsi',
    infrastructure: 'Kifejezetten jó, városias, teljes körű szolgáltatási háttérrel.',
    economy: 'Stabil, városias és folyamatosan aktív ingatlanpiaci környezet.',
    surroundingUse: 'Lakás',
    parking: 'Közterületen, ingyenes',
  });
  Object.assign(sheet.building, {
    buildYear: '1980',
    renovation: '-',
    constructionMode: 'tömb',
    floors: '11 (fszt. + 10 emelet)',
    description: 'A társasház nagypaneles technológiával épült, tízszintes, lifttel ellátott, homlokzati hőszigetelés nélküli lakóépület. A lakás fűtése és melegvíz-ellátása távhős. A nyílászárók régi, fa szerkezetűek, a bejárati ajtó biztonsági. A lakás 1 + 2 félszobás, jó elosztású, felújítandó állapotú.',
    foundation: 'vasbeton',
    verticalStructure: 'vasbeton panel',
    horizontalStructure: 'vasbeton szerkezetű',
    partitions: 'beton',
    roof: 'lapostető',
    roofCover: 'bitumenes szigetelőlemez, kavicsréteg',
    facade: 'nem vakolt',
    flooring: 'PVC, szőnyegpadló',
    windows: 'fa',
    windowCondition: 'közepes',
    walls: 'tapétázott',
    utilities: 'villany, víz, csatorna, gáz',
    heating: 'távhő',
    hotWater: 'távmelegvíz',
    telecom: 'van',
    elevator: 'van',
    quality: 'közepes',
    physicalConditionPct: 65,
  });
  sheet.rooms = ([
    ['Előszoba', 1, 5.52], ['Erkély', 0.1, 3.91], ['Étkező', 1, 8.93], ['Fürdőszoba', 1, 2.63], ['Kamra', 1, 2.1],
    ['Konyha', 1, 5.24], ['Közlekedő', 1, 2.05], ['Szoba', 1, 10.7], ['Szoba', 1, 10.37], ['Szoba', 1, 19.58], ['WC', 1, 0.91],
  ] as const).map(([name, factor, area]) => createRoom({ name, level: 'földszint', condition: 'közepes', factor, area }));

  const subject: SubjectDescription = {
    address: sheet.property.address,
    environment: 'nagyvárosias lakó',
    type: 'panel lakás',
    infrastructure: 'Jó infrastrukturális kapcsolatokkal',
    buildYear: '1980',
    condition: 'közepes',
    note: 'Felújítandó állapotú panel lakás',
  };
  sheet.market.subject = { ...subject };
  const marketData = [
    ['Budapest IV. kerület, Tél utca', '10. emeleti panel lakás', 'Régi nyílászárók, felújítandó állapot', 74_000_000, 73, ['hasonló', 'hasonló', 'jobb', 'hasonló', 'hasonló', 'hasonló'], [1, 1, 0.95, 1, 1, 1]],
    ['Budapest IV. kerület, Erzsébet utca', '8. emeleti panel lakás', 'Hőszigetelt nyílászárók, szigetelt homlokzat', 74_000_000, 71, ['kedvezőbb', 'hasonló', 'hasonló', 'hasonló', 'jobb', 'jobb'], [1, 1, 1, 1, 0.95, 0.95]],
    ['Budapest IV. kerület, Virág utca', '1. emeleti panel lakás', 'Klímás panel lakás, régi nyílászárókkal', 67_000_000, 71, ['hasonló', 'hasonló', 'jobb', 'hasonló', 'hasonló', 'jobb'], [1, 1, 0.95, 1, 1, 0.95]],
  ] as const;
  sheet.market.comparables = marketData.map(([address, infrastructure, note, price, area, texts, factors]) => createComparable(6, {
    address, environment: 'nagyvárosias lakó', type: 'panel lakás', infrastructure, buildYear: '1980', condition: 'közepes', note,
    source: 'ingatlan.com', price, area, date: '2026-09-16',
    adjustments: texts.map((text, index) => ({ text, factor: factors[index] })),
  }));

  sheet.rent.subject = { ...subject };
  const rentData = [
    ['Budapest IV. kerület, Káposztásmegyer', 'Jó állapotú, 2 szobás, 4. emeleti panel lakás', 58, ['jobb', 'kisebb', 'kedvezőtlenebb', 'jobb', 'hasonló'], [0.95, 0.95, 1.05, 0.95, 1]],
    ['Budapest IV. kerület, Erdősor út', 'Jó állapotú, karbantartott 2 szobás panel lakás', 68, ['jobb', 'hasonló', 'kedvezőtlenebb', 'jobb', 'hasonló'], [0.95, 1, 1.05, 0.95, 1]],
    ['Budapest IV. kerület, Rózsa utca', 'Jó állapotú, karbantartott 2 szobás panel lakás', 60, ['jobb', 'hasonló', 'hasonló', 'jobb', 'jobb'], [0.95, 1, 1, 0.95, 0.95]],
  ] as const;
  sheet.rent.comparables = rentData.map(([address, note, area, texts, factors]) => createComparable(5, {
    address, environment: 'nagyvárosias lakó', type: 'panel lakás', infrastructure: 'Jó infrastrukturális kapcsolatokkal', buildYear: '1980',
    condition: 'jó', note, source: 'ingatlan.com', price: 250_000, area, date: '2026-09-17',
    adjustments: texts.map((text, index) => ({ text, factor: factors[index] })),
  }));
  sheet.weights = { market: 100, income: 0, cost: 0 };
  return sheet;
}
