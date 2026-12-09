/**
 * One place that decides, from Daraz's wording, whether an item counts as
 * money spent. Used on the text of an item's row (buttons and links left
 * out) and on the stored status of saved items.
 *
 * The rule: count what you paid for and kept. Leave out anything cancelled,
 * refunded, returned, refund-in-progress, unpaid, not yet delivered, or
 * failed in delivery. A partial refund keeps the item but lowers what it cost.
 */

export type StatusKey =
  | 'delivered'
  | 'partially refunded'
  | 'refunded'
  | 'returned'
  | 'refund pending'
  | 'cancelled'
  | 'cancellation pending'
  | 'delivery failed'
  | 'unpaid'
  | 'in progress'
  | '';

export interface StatusInfo {
  key: StatusKey;
  counted: boolean;
  /** Why it isn't counted, in a few words, for badges and lists. */
  reason: string;
  /** The same, as a sentence for someone asking "why isn't this in my total?" */
  why: string;
}

/**
 * Wording that cancels a request rather than the order: a return that was
 * withdrawn or rejected, a refund request that was declined, payment
 * confirmations. Removed before anything else is matched, so "Return
 * cancelled" doesn't read as "cancelled" and "Payment completed" doesn't read
 * as "completed".
 */
const NEUTRAL =
  /\b(?:return|refund|cancellation|exchange)(?:\s+request)?\s+(?:has\s+been\s+|was\s+)?(?:rejected|declined|denied|withdrawn|cancell?ed|closed|failed|revoked)\b|\bpayment\s+(?:completed|successful|success|received|confirmed|done)\b|\bpaid\s+successfully\b/gi;

/** Checked in order: the first rule that matches decides. */
const RULES: [StatusKey, RegExp][] = [
  ['partially refunded', /\bpartial(?:ly)?\s+refund(?:ed)?\b/i],
  [
    'refunded',
    /\brefunded\b|\brefund\s+(?:has\s+been\s+|was\s+|is\s+)?(?:successful|success|completed|complete|processed|issued|credited|approved|done|paid)\b/i
  ],
  // Before "returned": a parcel "returned to seller" never reached the buyer.
  [
    'delivery failed',
    /\b(?:delivery\s+failed|failed\s+(?:delivery|to\s+deliver)|undeliverable|returned\s+to\s+(?:seller|sender)|lost\s+in\s+transit|package\s+lost|parcel\s+lost)\b/i
  ],
  ['returned', /\breturned\b|\breturn\s+(?:has\s+been\s+|was\s+)?(?:successful|completed|complete|received|approved|accepted)\b/i],
  [
    'refund pending',
    /\b(?:return|refund)\s+(?:requested|request\s+(?:submitted|sent|received|in\s+progress|pending)|in\s+progress|processing|pending|initiated|under\s+review|submitted|being\s+processed|on\s+the\s+way)\b|\bawaiting\s+(?:return|refund)\b/i
  ],
  ['cancellation pending', /\bcancell?ation\s+(?:requested|pending|in\s+progress|processing|under\s+review)\b/i],
  ['cancelled', /\bcancell?ed\b|\bcancell?ation\s+(?:successful|success|approved|completed|complete)\b/i],
  ['unpaid', /\b(?:unpaid|awaiting\s+payment|payment\s+pending|pending\s+payment|to\s+pay)\b/i],
  [
    'delivered',
    /\b(?:delivered|completed|order\s+complete|received|picked\s+up|collected|(?:order|top-?up|recharge|purchase)\s+successful)\b/i
  ],
  [
    'in progress',
    /\b(?:in\s+progress|shipped|shipping|processing|packed|packing|pending|to\s+ship|to\s+receive|ready\s+(?:to\s+ship|for\s+pickup|for\s+collection)|out\s+for\s+delivery|in\s+transit|confirmed|pre-?order|handed\s+(?:over\s+)?to\s+(?:courier|logistics))\b/i
  ]
];

// Old saved statuses ('delivered', 'refund requested', 'shipped'…) classify the same way.
const REASONS: Record<StatusKey, string> = {
  delivered: '',
  'partially refunded': '',
  refunded: 'Refunded',
  returned: 'Returned',
  'refund pending': 'Refund in progress',
  cancelled: 'Cancelled',
  'cancellation pending': 'Cancellation pending',
  'delivery failed': 'Delivery failed',
  unpaid: 'Unpaid',
  'in progress': 'Not delivered yet',
  '': 'No status found'
};

const WHY: Record<StatusKey, string> = {
  delivered: '',
  'partially refunded': '',
  refunded: "Refunded, so it isn't money you spent.",
  returned: 'You sent this back.',
  'refund pending': "A return or refund is in progress. It's checked again on your next scan.",
  cancelled: 'This order was cancelled.',
  'cancellation pending': "A cancellation is in progress. It's checked again on your next scan.",
  'delivery failed': 'This never reached you.',
  unpaid: 'Not paid for yet.',
  'in progress': "Still on the way. It's added once delivered and you scan again.",
  '': "No status was found on this order's page, so it's left out to be safe."
};

const info = (key: StatusKey): StatusInfo => ({ key, counted: key === 'delivered' || key === 'partially refunded', reason: REASONS[key], why: WHY[key] });

export function classifyStatus(text: string): StatusInfo {
  const cleaned = (text || '').replace(NEUTRAL, ' ');
  for (const [key, re] of RULES) {
    if (re.test(cleaned)) return info(key);
  }
  return info('');
}

/** Left out for good (vs. may still change on the next scan). */
export const isFinalLeftOut = (key: StatusKey) => key === 'refunded' || key === 'returned' || key === 'cancelled' || key === 'delivery failed';
