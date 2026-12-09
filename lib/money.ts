import { DEFAULT_REGION, type Region } from './regions';

/** All money is integer hundredths (paisa / poisha / cents): 1 rupee or taka = 100. */
export type Paisa = number;

/** Amounts as Daraz writes them in any supported country. */
const AMOUNT = /(-|−)?\s*(?:Rs\.?|NPR|PKR|LKR|BDT|Tk\.?|৳|रु\.?)\s*(-|−)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i;

/** "Rs. 1,299.50" or "৳ 1,299.50" → 129950, "-Rs. 30" → -3000, no amount → null. */
export function parseAmount(text: string): Paisa | null {
  const m = AMOUNT.exec(text);
  if (!m) return null;
  const [whole, frac = ''] = m[3].replace(/,/g, '').split('.');
  const paisa = Number(whole) * 100 + Number(frac.padEnd(2, '0').slice(0, 2));
  return m[1] || m[2] ? -paisa : paisa;
}

export const hasAmount = (text: string) => AMOUNT.test(text);

/**
 * The currency amounts are shown in. A report holds one country's orders
 * (each scan replaces it), so one setting per page is enough: the content
 * script sets it from the Daraz site, extension pages from the stored report.
 */
let current: Region = DEFAULT_REGION;
export const setMoneyRegion = (r: Region | null | undefined) => {
  if (r) current = r;
};
export const moneyRegion = () => current;

/** 129950 → "Rs 1,300" / "৳ 1,300" in a given country's currency (rounded, grouped the local way). */
export function formatMoney(p: Paisa, region: Region = current): string {
  return `${region.currency.symbol} ${Math.round(p / 100).toLocaleString(region.currency.locale)}`;
}

/** An amount in the current report's currency. */
export const rs = (p: Paisa) => formatMoney(p);

/** 129950 → "1299.50" for CSV. */
export const rupees = (p: Paisa) => (p / 100).toFixed(2);
