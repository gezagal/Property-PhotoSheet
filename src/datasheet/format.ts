const integerFormat = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat('hu-HU', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function formatFt(value: number): string {
  return `${integerFormat.format(Number.isFinite(value) ? value : 0)} Ft`;
}

export function formatInt(value: number): string {
  return integerFormat.format(Number.isFinite(value) ? value : 0);
}

export function formatDecimal(value: number): string {
  return decimalFormat.format(Number.isFinite(value) ? value : 0);
}

export function formatArea(value: number): string {
  return `${formatDecimal(value)} m²`;
}

export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[1]}.${match[2]}.${match[3]}.` : iso;
}

const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];

export function formatYearMonth(iso: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(iso);
  return match ? `${match[1]}. ${MONTHS[Number(match[2]) - 1] ?? ''}` : iso;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function lines(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}
