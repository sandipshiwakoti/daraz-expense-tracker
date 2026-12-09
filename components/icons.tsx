/** The receipt mark from the design canvas (logo option C). */
export function Mark({ size = 22, hero = false }: { size?: number; hero?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      <path fill="#FF5B14" d="M6 2.5h12v18l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z" />
      <path fill="none" stroke="#16171C" strokeWidth={hero ? 1.3 : 1.6} strokeLinecap="round" d="M9 6.5h6M9 9.5h3.5M9 16.5h6" />
      <rect x="2.5" y="12.1" width="19" height={hero ? 1.4 : 1.8} rx={hero ? 0.7 : 0.9} fill="#16171C" />
    </svg>
  );
}

export function Brand({ tile = 40, mark = 26, fontSize }: { tile?: number; mark?: number; fontSize?: number }) {
  return (
    <div className="brand">
      <div className="brand-tile" style={{ width: tile, height: tile, borderRadius: Math.round(tile * 0.27) }}>
        <Mark size={mark} />
      </div>
      <span className="brand-name" style={fontSize ? { fontSize } : undefined}>Daraz Expense Tracker</span>
    </div>
  );
}

const STATE_PATHS = {
  empty: ['M5 3h14v18l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21z', 'M9 8h6M9 12h6M9 16h3'],
  captcha: ['M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z', 'M9 12l2 2 4-4'],
  login: ['M16 8a4 4 0 11-8 0 4 4 0 018 0z', 'M4 21c1-4 4-6 8-6s7 2 8 6'],
  network: ['M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0', 'M3 3l18 18'],
  blocked: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M5.6 5.6l12.8 12.8']
} as const;

export type StateIconKind = keyof typeof STATE_PATHS;

export function StateIcon({ kind, size = 56 }: { kind: StateIconKind; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#16171C" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      {STATE_PATHS[kind].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function DownloadIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16171C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

/** Step 1: the order list being paged through. */
export function ListIcon({ size = 128 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#16171C" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

/** An order's receipt, shown while its page opens. */
export function ReceiptIcon({ size = 88 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#16171C" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 3h14v18l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </svg>
  );
}

/** Stand-in when an order has no product photo. */
export function BoxIcon({ size = 128 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#16171C" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />
    </svg>
  );
}
