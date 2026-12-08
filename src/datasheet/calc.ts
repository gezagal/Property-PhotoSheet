import type { ComparisonBlock, DataSheet, MethodKey } from './model';

// Az Excel ROUND függvényével egyező, nullától távolodó kerekítés; negatív digits a tizedesvessző előtt kerekít.
export function roundExcel(value: number, digits: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** Math.abs(digits);
  const scaled = digits < 0 ? Math.abs(value) / factor : Math.abs(value) * factor;
  const rounded = Math.round(scaled * (1 + Number.EPSILON));
  const result = digits < 0 ? rounded * factor : rounded / factor;
  return Math.sign(value) * result;
}

const num = (value: number): number => (Number.isFinite(value) ? value : 0);

export interface RoomTotals {
  netArea: number;
  reducedArea: number;
}

export function calculateRooms(sheet: DataSheet): RoomTotals {
  return sheet.rooms.reduce(
    (total, room) => ({
      netArea: total.netArea + num(room.area),
      reducedArea: total.reducedArea + num(room.area) * num(room.factor),
    }),
    { netArea: 0, reducedArea: 0 },
  );
}

export function subjectArea(sheet: DataSheet): number {
  const { reducedArea } = calculateRooms(sheet);
  return reducedArea > 0 ? reducedArea : num(sheet.property.manualArea);
}

export interface ComparableResult {
  valid: boolean;
  reducedArea: number;
  unitPrice: number;
  correctedPrice: number;
  correctedUnitPrice: number;
  adjustmentFactor: number;
  concluded: number;
  rounded: number;
  outOfRange: boolean;
}

export interface ComparisonResult {
  items: ComparableResult[];
  validCount: number;
  average: number;
  averageRounded: number;
}

// Az értékmódosító tényezők együttes hatása kivételes esettől eltekintve legfeljebb ±30% lehet.
export const ADJUSTMENT_LIMIT = 0.3;

export function calculateComparison(block: ComparisonBlock, unitDigits: number): ComparisonResult {
  const items = block.comparables.map((comparable): ComparableResult => {
    const reducedArea = num(comparable.area) + num(comparable.extraArea) * num(comparable.extraFactor);
    const valid = reducedArea > 0 && num(comparable.price) > 0;
    const unitPrice = valid ? num(comparable.price) / reducedArea : 0;
    const correctedUnitPrice = unitPrice * num(comparable.dealFactor) * num(comparable.timeFactor);
    const adjustmentFactor = block.adjustmentLabels.reduce(
      (product, _, index) => product * num(comparable.adjustments[index]?.factor ?? 1),
      1,
    );
    const concluded = correctedUnitPrice * adjustmentFactor;
    return {
      valid,
      reducedArea,
      unitPrice,
      correctedPrice: correctedUnitPrice * reducedArea,
      correctedUnitPrice,
      adjustmentFactor,
      concluded,
      rounded: roundExcel(concluded, unitDigits),
      outOfRange: Math.abs(adjustmentFactor - 1) > ADJUSTMENT_LIMIT + 1e-9,
    };
  });
  const validItems = items.filter((item) => item.valid);
  const average = validItems.length ? validItems.reduce((sum, item) => sum + item.rounded, 0) / validItems.length : 0;
  return { items, validCount: validItems.length, average, averageRounded: roundExcel(average, unitDigits) };
}

export interface MarketResult extends ComparisonResult {
  area: number;
  value: number;
  valueRounded: number;
}

export function calculateMarket(sheet: DataSheet): MarketResult {
  const comparison = calculateComparison(sheet.market, -2);
  const area = subjectArea(sheet);
  const value = area * comparison.averageRounded;
  return { ...comparison, area, value, valueRounded: roundExcel(value, -5) };
}

export interface IncomeResult {
  rent: ComparisonResult;
  area: number;
  monthlyUnitRent: number;
  grossAnnual: number;
  effectiveIncome: number;
  maintenance: number;
  management: number;
  reserve: number;
  buildingTax: number;
  netOperatingIncome: number;
  capitalized: number;
  value: number;
  valueRounded: number;
}

export function calculateIncome(sheet: DataSheet): IncomeResult {
  const rent = calculateComparison(sheet.rent, -1);
  const area = subjectArea(sheet);
  const income = sheet.income;
  const grossAnnual = area * rent.averageRounded * 12;
  const effectiveIncome = grossAnnual * num(income.occupancyPct) / 100;
  const maintenance = effectiveIncome * num(income.maintenancePct) / 100;
  const management = effectiveIncome * num(income.managementPct) / 100;
  const reserve = effectiveIncome * num(income.reservePct) / 100;
  const buildingTax = num(income.buildingTax);
  const netOperatingIncome = effectiveIncome - maintenance - management - reserve - buildingTax;
  const capitalized = num(income.capRatePct) > 0 ? netOperatingIncome / num(income.capRatePct) * 100 : 0;
  const value = capitalized - num(income.investmentCost);
  return {
    rent,
    area,
    monthlyUnitRent: rent.averageRounded,
    grossAnnual,
    effectiveIncome,
    maintenance,
    management,
    reserve,
    buildingTax,
    netOperatingIncome,
    capitalized,
    value,
    valueRounded: rent.validCount ? roundExcel(value, -6) : 0,
  };
}

export interface LandComparableResult {
  valid: boolean;
  unitPrice: number;
  correctedUnitPrice: number;
  totalCorrectionPct: number;
  modifiedUnitPrice: number;
}

export interface BuildingResult {
  grossCost: number;
  netCost: number;
}

export interface CostResult {
  land: LandComparableResult[];
  landUnitAverage: number;
  landValue: number;
  landValueRounded: number;
  buildings: BuildingResult[];
  buildingArea: number;
  buildingGross: number;
  buildingValue: number;
  buildingValueRounded: number;
  total: number;
}

export function calculateCost(sheet: DataSheet): CostResult {
  const land = sheet.cost.landComparables.map((comparable): LandComparableResult => {
    const valid = num(comparable.area) > 0 && num(comparable.price) > 0;
    const unitPrice = valid ? num(comparable.price) / num(comparable.area) : 0;
    const correctedUnitPrice = unitPrice * (1 + num(comparable.priceCorrectionPct) / 100);
    const totalCorrectionPct = sheet.cost.landCorrectionLabels.reduce(
      (sum, _, index) => sum + num(comparable.correctionsPct[index] ?? 0),
      0,
    );
    return { valid, unitPrice, correctedUnitPrice, totalCorrectionPct, modifiedUnitPrice: correctedUnitPrice * (1 + totalCorrectionPct / 100) };
  });
  const validLand = land.filter((item) => item.valid);
  const landUnitAverage = validLand.length ? validLand.reduce((sum, item) => sum + item.modifiedUnitPrice, 0) / validLand.length : 0;
  const landValue = num(sheet.cost.landArea) * landUnitAverage;
  const buildings = sheet.cost.buildings.map((building): BuildingResult => {
    const grossCost = num(building.area) * num(building.unitCost);
    const netCost = grossCost
      * (1 - num(building.physicalPct) / 100)
      * (1 - num(building.functionalPct) / 100)
      * (1 - num(building.marketPct) / 100);
    return { grossCost, netCost };
  });
  const buildingValue = buildings.reduce((sum, item) => sum + item.netCost, 0);
  const landValueRounded = roundExcel(landValue, -4);
  const buildingValueRounded = roundExcel(buildingValue, -5);
  return {
    land,
    landUnitAverage,
    landValue,
    landValueRounded,
    buildings,
    buildingArea: sheet.cost.buildings.reduce((sum, item) => sum + num(item.area), 0),
    buildingGross: buildings.reduce((sum, item) => sum + item.grossCost, 0),
    buildingValue,
    buildingValueRounded,
    total: landValueRounded + buildingValueRounded,
  };
}

export interface SummaryRow {
  key: MethodKey;
  label: string;
  value: number;
  weight: number;
  weighted: number;
}

export interface Calculation {
  rooms: RoomTotals;
  area: number;
  market: MarketResult;
  income: IncomeResult;
  cost: CostResult;
  summary: SummaryRow[];
  weightSum: number;
  finalValue: number;
}

export const METHOD_LABELS: Record<MethodKey, string> = {
  market: 'Piaci összehasonlító adatokkal becsült érték',
  income: 'Hozamszámítással becsült érték',
  cost: 'Költségszámítással becsült érték',
};

export function calculateAll(sheet: DataSheet): Calculation {
  const market = calculateMarket(sheet);
  const income = calculateIncome(sheet);
  const cost = calculateCost(sheet);
  const values: Record<MethodKey, number> = { market: market.valueRounded, income: income.valueRounded, cost: cost.total };
  const summary = (Object.keys(METHOD_LABELS) as MethodKey[]).map((key): SummaryRow => {
    const weight = num(sheet.weights[key]);
    return { key, label: METHOD_LABELS[key], value: values[key], weight, weighted: values[key] * weight / 100 };
  });
  return {
    rooms: calculateRooms(sheet),
    area: subjectArea(sheet),
    market,
    income,
    cost,
    summary,
    weightSum: summary.reduce((sum, row) => sum + row.weight, 0),
    finalValue: roundExcel(summary.reduce((sum, row) => sum + row.weighted, 0), -5),
  };
}
