import { METHODOLOGY_TEXT } from './boilerplate';
import type { Calculation, ComparisonResult } from './calc';
import { escapeHtml as e, formatArea, formatDate, formatDecimal, formatFt, formatInt, formatYearMonth, lines } from './format';
import type { ComparisonBlock, DataSheet } from './model';

function table(rows: Array<[string, string]>, className = 'kv'): string {
  return `<table class="${className}"><tbody>${rows
    .map(([label, value]) => `<tr><th>${e(label)}</th><td>${e(value || '–')}</td></tr>`)
    .join('')}</tbody></table>`;
}

function list(items: string[]): string {
  return items.length ? `<ul>${items.map((item) => `<li>${e(item)}</li>`).join('')}</ul>` : '';
}

function summaryTable(calc: Calculation): string {
  const rows = calc.summary
    .map((row) => `<tr><td>${e(row.label)}</td><td class="num">${formatInt(row.value)}</td><td class="num">${formatDecimal(row.weight)}</td><td class="num">${formatFt(row.weighted)}</td></tr>`)
    .join('');
  return `<table class="grid summary">
    <thead><tr><th>Módszer neve</th><th>Megállapított érték (Ft)</th><th>Súlyozás %</th><th>Számított érték</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><th colspan="3">Az ingatlan forgalmi értéke kerekítve</th><th class="num">${formatFt(calc.finalValue)}</th></tr></tfoot>
  </table>`;
}

function comparisonTable(block: ComparisonBlock, result: ComparisonResult, area: number, options: { priceLabel: string; unitLabel: string }): string {
  const comparables = block.comparables;
  const head = `<tr><th>Összehasonlítás szempontjai</th><th>Értékelendő</th>${comparables.map((_, index) => `<th>${index + 1}. összehasonlító</th>`).join('')}</tr>`;
  const textRow = (label: string, subject: string, values: string[]) =>
    `<tr><th>${e(label)}</th><td>${e(subject)}</td>${values.map((value) => `<td>${e(value)}</td>`).join('')}</tr>`;
  const numberRow = (label: string, subject: string, values: string[], className = '') =>
    `<tr class="${className}"><th>${e(label)}</th><td class="num">${e(subject)}</td>${values.map((value) => `<td class="num">${e(value)}</td>`).join('')}</tr>`;
  const section = (label: string) => `<tr class="section"><th colspan="${comparables.length + 2}">${e(label)}</th></tr>`;
  const rows = [
    textRow('Cím', block.subject.address, comparables.map((item) => item.address)),
    textRow('Környezet', block.subject.environment, comparables.map((item) => item.environment)),
    textRow('Jelleg, funkció', block.subject.type, comparables.map((item) => item.type)),
    textRow('Infrastrukturális adottságok', block.subject.infrastructure, comparables.map((item) => item.infrastructure)),
    textRow('Építés éve', block.subject.buildYear, comparables.map((item) => item.buildYear)),
    textRow('Műszaki állapot', block.subject.condition, comparables.map((item) => item.condition)),
    textRow('Megjegyzés', block.subject.note, comparables.map((item) => item.note)),
    textRow('Adat forrása', '', comparables.map((item) => item.source)),
    section('Gazdasági tényezők'),
    numberRow(options.priceLabel, '', comparables.map((item) => formatInt(item.price))),
    numberRow('Redukált terület (m²)', formatDecimal(area), result.items.map((item) => formatDecimal(item.reducedArea))),
    numberRow(`Fajlagos ár (${options.unitLabel})`, '', result.items.map((item) => formatInt(item.unitPrice))),
    textRow('Tulajdonátruházás típusa', '', comparables.map((item) => item.dealType)),
    numberRow('Korrekciós tényező', '', comparables.map((item) => formatDecimal(item.dealFactor))),
    textRow('Ajánlat / adásvétel időpontja', '', comparables.map((item) => formatDate(item.date))),
    numberRow('Korrekciós tényező (idő)', '', comparables.map((item) => formatDecimal(item.timeFactor))),
    numberRow(`Korrigált fajlagos ár (${options.unitLabel})`, '', result.items.map((item) => formatInt(item.correctedUnitPrice))),
    section('Értékkiigazítás az elhelyezkedés, mikrokörnyezet és minőség miatt'),
    ...block.adjustmentLabels.map((label, index) => textRow(
      label,
      '',
      comparables.map((item) => `${item.adjustments[index]?.text ?? ''} (${formatDecimal(item.adjustments[index]?.factor ?? 1)})`),
    )),
    numberRow('Összehasonlítás következtetése', '', result.items.map((item) => formatInt(item.concluded))),
    numberRow('Kerekített érték', '', result.items.map((item) => formatInt(item.rounded)), 'strong'),
  ];
  return `<table class="grid comparison"><thead>${head}</thead><tbody>${rows.join('')}</tbody></table>`;
}

function marketSection(sheet: DataSheet, calc: Calculation): string {
  const market = calc.market;
  return `<h2>5.2. A piaci összehasonlító adatokon alapuló értékelés</h2>
    ${comparisonTable(sheet.market, market, calc.area, { priceLabel: 'Nettó ár (Ft)', unitLabel: 'Ft/m²' })}
    ${table([
      ['Redukált alapterület', formatArea(market.area)],
      ['Fajlagos átlagár', `${formatInt(market.average)} Ft/m²`],
      ['Fajlagos átlagár kerekítve', `${formatInt(market.averageRounded)} Ft/m²`],
      ['Becsült érték', formatFt(market.value)],
      ['Becsült érték kerekítve', formatFt(market.valueRounded)],
    ], 'kv result')}`;
}

function incomeSection(sheet: DataSheet, calc: Calculation): string {
  const income = calc.income;
  const params = sheet.income;
  return `<h2>5.3. Hozam alapú értékelés</h2>
    <h3>Piaci bérleti díjak összehasonlítása</h3>
    ${comparisonTable(sheet.rent, income.rent, calc.area, { priceLabel: 'Havi bérleti díj (Ft)', unitLabel: 'Ft/m²/hó' })}
    <h3>Direkt tőkésítés</h3>
    ${table([
      ['Bérbeadható alapterület', formatArea(income.area)],
      ['Fajlagos bérleti díj', `${formatInt(income.monthlyUnitRent)} Ft/m²/hó`],
      ['Éves potenciális bevétel', formatFt(income.grossAnnual)],
      ['Kihasználtság', `${formatDecimal(params.occupancyPct)} %`],
      ['Figyelembe vehető bevétel', formatFt(income.effectiveIncome)],
      [`Tulajdonosi fenntartási költség (${formatDecimal(params.maintenancePct)} %)`, formatFt(income.maintenance)],
      [`Menedzselési költség (${formatDecimal(params.managementPct)} %)`, formatFt(income.management)],
      [`Felújítási költségalap (${formatDecimal(params.reservePct)} %)`, formatFt(income.reserve)],
      ['Építményadó', formatFt(income.buildingTax)],
      ['Éves üzemi eredmény', formatFt(income.netOperatingIncome)],
      ['Tőkésítési ráta', `${formatDecimal(params.capRatePct)} %`],
      ['Tőkésített érték', formatFt(income.capitalized)],
      ['Befektetési kiadások', formatFt(params.investmentCost)],
      ['Az ingatlan hozadéki értéke (kerekítve)', formatFt(income.valueRounded)],
    ], 'kv result')}
    ${params.capRateNote ? `<p>${e(params.capRateNote)}</p>` : ''}`;
}

function costSection(sheet: DataSheet, calc: Calculation): string {
  const cost = calc.cost;
  const comps = sheet.cost.landComparables;
  const landHead = `<tr><th>Szempont</th>${comps.map((_, index) => `<th>${index + 1}. összehasonlító</th>`).join('')}</tr>`;
  const row = (label: string, values: string[], numeric = false) =>
    `<tr><th>${e(label)}</th>${values.map((value) => `<td${numeric ? ' class="num"' : ''}>${e(value)}</td>`).join('')}</tr>`;
  const landRows = [
    row('Elhelyezkedés', comps.map((item) => item.location)),
    row('Övezeti besorolás', comps.map((item) => item.zoning)),
    row('Közművesítettség', comps.map((item) => item.utilities)),
    row('Adat forrása, dátuma', comps.map((item) => item.source)),
    row('Telekterület (m²)', comps.map((item) => formatDecimal(item.area)), true),
    row('Ár (Ft)', comps.map((item) => formatInt(item.price)), true),
    row('Fajlagos ár (Ft/m²)', cost.land.map((item) => formatInt(item.unitPrice)), true),
    row('Kínálati / árváltozási korrekció', comps.map((item) => `${formatDecimal(item.priceCorrectionPct)} %`), true),
    ...sheet.cost.landCorrectionLabels.map((label, index) => row(label, comps.map((item) => `${formatDecimal(item.correctionsPct[index] ?? 0)} %`), true)),
    row('Összes korrekció', cost.land.map((item) => `${formatDecimal(item.totalCorrectionPct)} %`), true),
    row('Módosított fajlagos ár (Ft/m²)', cost.land.map((item) => formatInt(item.modifiedUnitPrice)), true),
  ];
  const buildingRows = sheet.cost.buildings.map((building, index) => `<tr>
      <td>${e(building.name)}</td><td class="num">${formatDecimal(building.area)}</td><td class="num">${formatInt(building.unitCost)}</td>
      <td class="num">${formatInt(cost.buildings[index].grossCost)}</td><td class="num">${formatDecimal(building.physicalPct)}</td>
      <td class="num">${formatDecimal(building.functionalPct)}</td><td class="num">${formatDecimal(building.marketPct)}</td>
      <td class="num">${formatInt(cost.buildings[index].netCost)}</td></tr>`).join('');
  return `<h2>5.4. Az ingatlan költség alapú értéke</h2>
    <h3>Telekérték (TÉ) meghatározása</h3>
    <table class="grid comparison"><thead>${landHead}</thead><tbody>${landRows.join('')}</tbody></table>
    ${table([
      ['Figyelembe vett telekterület', formatArea(sheet.cost.landArea)],
      ['Módosított fajlagos átlagár', `${formatInt(cost.landUnitAverage)} Ft/m²`],
      ['TÉ (kerekítve)', formatFt(cost.landValueRounded)],
    ], 'kv result')}
    <h3>Felépítmények (FÉ) értékének megállapítása</h3>
    <table class="grid">
      <thead><tr><th>Megnevezés</th><th>Nettó alapterület (m²)</th><th>Pótlási költség (Ft/m²)</th><th>Pótlási költség (Ft)</th><th>Fizikai avulás %</th><th>Erkölcsi avulás %</th><th>Piaci avulás %</th><th>Nettó pótlási költség (Ft)</th></tr></thead>
      <tbody>${buildingRows}</tbody>
      <tfoot><tr><th>Összesen</th><th class="num">${formatDecimal(cost.buildingArea)}</th><th></th><th class="num">${formatInt(cost.buildingGross)}</th><th colspan="3"></th><th class="num">${formatInt(cost.buildingValue)}</th></tr></tfoot>
    </table>
    ${table([
      ['FÉ (kerekítve)', formatFt(cost.buildingValueRounded)],
      ['Az ingatlan értéke költség módszerrel (TÉ + FÉ)', formatFt(cost.total)],
    ], 'kv result')}`;
}

function attachmentsSection(sheet: DataSheet): string {
  if (!sheet.attachments.length) return '';
  const groups = new Map<string, typeof sheet.attachments>();
  for (const attachment of sheet.attachments) {
    groups.set(attachment.kind, [...(groups.get(attachment.kind) ?? []), attachment]);
  }
  return [...groups.entries()].map(([kind, items]) => `<section class="page attachments">
      <h2>${e(kind)}</h2>
      <div class="${kind === 'Fotó' ? 'photo-grid' : 'document-list'}">
        ${items.map((item) => `<figure><img src="${e(item.dataUrl)}" alt="${e(item.caption || kind)}">${item.caption ? `<figcaption>${e(item.caption)}</figcaption>` : ''}</figure>`).join('')}
      </div>
    </section>`).join('');
}

function methodologyHtml(): string {
  let inList = false;
  const parts: string[] = [];
  for (const block of METHODOLOGY_TEXT) {
    if (block.kind === 'li' && !inList) { parts.push('<ol class="plain">'); inList = true; }
    if (block.kind !== 'li' && inList) { parts.push('</ol>'); inList = false; }
    if (block.kind === 'h') parts.push(block.text.startsWith('4.2.') ? `<h2>${e(block.text)}</h2>` : `<h3>${e(block.text)}</h3>`);
    else if (block.kind === 'li') parts.push(`<li>${e(block.text)}</li>`);
    else parts.push(`<p>${e(block.text)}</p>`);
  }
  if (inList) parts.push('</ol>');
  return parts.join('');
}

export function renderReport(sheet: DataSheet, calc: Calculation): string {
  const { job, appraiser, property, environment: env, building } = sheet;
  const included = new Set(calc.summary.filter((row) => row.weight > 0 || row.value > 0).map((row) => row.key));
  const address = property.address || 'Cím megadása szükséges';
  const signature = `<div class="signature">
      <p>${e(job.place)}, ${e(formatDate(job.reportDate))}</p>
      <div class="sign-line"></div>
      <p><strong>${e(appraiser.name)}</strong><br>${e(appraiser.title)}<br>Névjegyzék szám: ${e(appraiser.registryNumber)}${appraiser.taxNumber ? `<br>Adószám: ${e(appraiser.taxNumber)}` : ''}</p>
    </div>`;
  const methodSections = [
    included.has('market') ? marketSection(sheet, calc) : '',
    included.has('income') ? incomeSection(sheet, calc) : '',
    included.has('cost') ? costSection(sheet, calc) : '',
  ].join('');
  const roomRows = sheet.rooms.map((room) => `<tr><td>${e(room.name)}</td><td>${e(room.level)}</td><td>${e(room.flooring)}</td><td>${e(room.condition)}</td><td class="num">${formatDecimal(room.factor)}</td><td class="num">${formatDecimal(room.area)}</td><td class="num">${formatDecimal(room.area * room.factor)}</td></tr>`).join('');

  return `
  <section class="page cover">
    <p class="cover-title">Ingatlan-értékbecslés</p>
    <p class="cover-address">${e(address.toLocaleUpperCase('hu-HU'))}</p>
    <p>Hrsz. ${e(property.hrsz)}</p>
    <p>alatti ingatlan forgalmi értékéről</p>
    <p class="cover-copy">${e(job.copyLabel)}</p>
    <p class="cover-date">${e(job.place)}, ${e(formatYearMonth(job.reportDate))}</p>
  </section>

  <section class="page">
    <h1>Tartalomjegyzék</h1>
    <ol class="toc">
      <li>Értékelési bizonyítvány</li>
      <li>Kiindulási alapadatok és korlátozó feltételek</li>
      <li>Az ingatlan ismertetése</li>
      <li>Értékmegállapítás általános jellemzése</li>
      <li>Az ingatlan forgalmi értékének meghatározása</li>
      ${sheet.attachments.length ? '<li>Mellékletek</li>' : ''}
    </ol>
  </section>

  <section class="page">
    <h1>1. Értékelési bizonyítvány</h1>
    <p>${e(job.client)} megbízásából, ${e(job.purpose)} céljával ${e(appraiser.name)} (névjegyzék szám: ${e(appraiser.registryNumber)}) elkészítette a(z)</p>
    <p class="center"><strong>${e(address)}</strong><br>Hrsz. ${e(property.hrsz)}</p>
    <p>alatti ingatlan forgalmi értékbecslését.</p>
    ${summaryTable(calc)}
    <p class="final-value">Az ingatlan forgalmi értéke: <strong>${formatFt(calc.finalValue)}</strong></p>
    <h3>Megjegyzések</h3>
    ${list(lines(sheet.texts.certificateNotes))}
    ${property.identification ? `<p>${e(property.identification)}</p>` : ''}
    ${signature}
  </section>

  <section class="page">
    <h1>2. Kiindulási alapadatok és korlátozó feltételek</h1>
    <h2>2.1. Az értékeléshez felhasznált információk</h2>
    <p>Megbízó az értékelés elkészítéséhez átadta: ${e(job.providedDocuments)}${job.titleDeedDate ? ` (${e(formatDate(job.titleDeedDate))})` : ''}.</p>
    <p>Megbízott az ingatlan értékalkotó adottságainak számbavételére, illetve az adatok egyeztetésére ${e(formatDate(job.inspectionDate))} napon helyszíni szemlét tartott. A szemle során feljegyzéseket készített, az ingatlan műszaki állapotát fényképfelvételeken rögzítette és az alaprajzi méreteket ellenőrizte.</p>
    <p>A szakvélemény a fenti dokumentációk, az ingatlanforgalmazói rendszerekben elérhető összehasonlító adatok, a helyszíni bejáráson tapasztaltak és a Megbízótól kapott információk alapján készült.</p>
    <h2>2.2. Korlátozó feltételek</h2>
    ${list(lines(sheet.texts.limitingConditions))}
  </section>

  <section class="page">
    <h1>3. Az ingatlan ismertetése</h1>
    <h2>3.1. Az ingatlan adatai</h2>
    ${table([
      ['Cím', property.address], ['Helye', property.zone], ['Helyrajzi száma', property.hrsz], ['Megnevezése', property.designation],
      ['Területe', property.landRegistryArea], ['Értékelt jog', job.valuedRight], ['Tulajdoni hányad', property.ownershipShare], ['Bejegyzett tulajdonos', property.owner],
      ['Széljegyek', property.marginalNotes], ['Bejegyzések', property.entries], ['Terhelések', property.encumbrances], ['Esetleges eltérések', property.discrepancies],
    ])}
    <h2>3.2. Az ingatlan környezetének leírása</h2>
    ${table([
      ['Település neve, típusa', env.settlement], ['Településen belüli elhelyezkedés', env.location], ['Megközelíthetőség', env.access],
      ['Közlekedési eszközök', env.transport], ['Infrastrukturális ellátottság', env.infrastructure], ['Gazdasági, piaci környezet', env.economy],
      ['Környező ingatlanok jellemző használata', env.surroundingUse], ['Parkolás módja', env.parking], ['Közműellátottság', env.utilities],
    ])}
    <h2>3.3. A felépítmény adatai</h2>
    ${table([
      ['Felépítmény típusa', building.buildingType], ['Jelenlegi hasznosítás', building.currentUse], ['Legcélszerűbb hasznosítás', building.bestUse],
      ['Építés ideje', building.buildYear], ['Felújítás ideje és mértéke', building.renovation], ['Beépítés módja', building.constructionMode],
      ['Szintek száma', building.floors], ['Összes nettó alapterület', formatArea(calc.rooms.netArea)], ['Kalkulálható alapterület', formatArea(calc.area)],
    ])}
    ${building.description ? `<h3>Általános ismertetés</h3><p>${e(building.description)}</p>` : ''}
    <h3>Szerkezeti ismertetés</h3>
    ${table([
      ['Alapozás', building.foundation], ['Szigetelés', building.insulation], ['Függőleges teherhordó szerkezet', building.verticalStructure],
      ['Vízszintes teherhordó szerkezet', building.horizontalStructure], ['Válaszfalak', building.partitions], ['Tető formája, szerkezete', building.roof],
      ['Tetőfedés', building.roofCover], ['Vakolat, külső burkolat', building.facade], ['Padlóburkolat', building.flooring],
      ['Nyílászárók szerkezete', building.windows], ['Nyílászárók állaga', building.windowCondition], ['Belső falfelületek', building.walls],
      ['Közműellátottság', building.utilities], ['Fűtési mód', building.heating], ['Melegvíz-ellátás', building.hotWater],
      ['Vezetékes távközlési kapcsolat', building.telecom], ['Felvonó', building.elevator], ['Igényszint', building.quality],
      ['Fizikai állapot', building.physicalConditionPct ? `${formatDecimal(building.physicalConditionPct)} %` : ''], ['Egyéb', building.other],
    ])}
    <h2>3.4. Alapterület-kimutatás</h2>
    <table class="grid">
      <thead><tr><th>Helyiség</th><th>Szint</th><th>Padlóburkolat</th><th>Műszaki állapot</th><th>Korr. szorzó</th><th>Alapterület (m²)</th><th>Redukált terület (m²)</th></tr></thead>
      <tbody>${roomRows}</tbody>
      <tfoot><tr><th colspan="5">Összesen</th><th class="num">${formatDecimal(calc.rooms.netArea)}</th><th class="num">${formatDecimal(calc.rooms.reducedArea)}</th></tr></tfoot>
    </table>
  </section>

  <section class="page methodology">
    <h1>4. Értékmegállapítás általános jellemzése</h1>
    <h2>4.1. A forgalmi érték meghatározása a TEGOVA ajánlása (EVS 2012.) többször módosított 25/1997. VIII. 1. PM rendelet alapján</h2>
    ${methodologyHtml()}
  </section>

  <section class="page">
    <h1>5. Az ingatlan forgalmi értékének meghatározása</h1>
    <h2>5.1. Az alkalmazott módszer, sajátosságok</h2>
    <p>${e(sheet.texts.methodNote)}</p>
    ${methodSections}
    <h2>5.5. Az eredmények összefoglalása</h2>
    ${summaryTable(calc)}
    <p>${e(sheet.texts.conclusion)}</p>
    ${signature}
  </section>

  ${attachmentsSection(sheet)}`;
}

// A futó fejléc a nyomtatási margóban jelenik meg (Chromium 131+ támogatja az @page margódobozokat).
export function reportPageCss(sheet: DataSheet): string {
  const header = `${sheet.property.address} – Hrsz. ${sheet.property.hrsz}`.replace(/[\\"]/g, '\\$&').replace(/[\r\n]+/g, ' ');
  return `@page { @top-center { content: "${header}"; font-size: 8pt; color: #555; } }`;
}
