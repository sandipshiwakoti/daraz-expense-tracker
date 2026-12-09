/** All money is integer paisa (1 rupee = 100 paisa). */
export type Paisa = number;

const AMOUNT = /(-|−)?\s*(?:Rs\.?|NPR|रु\.?)\s*(-|−)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i;

/** "Rs. 1,299.50" → 129950, "-Rs. 30" → -3000, no amount → null. */
export function parseAmount(text: string): Paisa | null {
  const m = AMOUNT.exec(text);
  if (!m) return null;
  const [whole, frac = ''] = m[3].replace(/,/g, '').split('.');
  const paisa = Number(whole) * 100 + Number(frac.padEnd(2, '0').slice(0, 2));
  return m[1] || m[2] ? -paisa : paisa;
}

export const hasAmount = (text: string) => AMOUNT.test(text);

/** 129950 → "Rs 1,300" (rupees, rounded, Indian grouping as in the design). */
export function rs(p: Paisa): string {
  return 'Rs ' + Math.round(p / 100).toLocaleString('en-IN');
}

/** 129950 → "1299.50" for CSV. */
export const rupees = (p: Paisa) => (p / 100).toFixed(2);
