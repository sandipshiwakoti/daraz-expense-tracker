// Stand-ins for the Chrome APIs and a sample report, so the built extension
// pages can be screenshotted outside Chrome's extension system. Sample data
// only: made-up products and amounts.
(function () {
  const noop = () => {};
  const event = { addListener: noop, removeListener: noop };
  window.chrome = {
    runtime: { getURL: (p) => p, sendMessage: async () => ({ ok: true }), onMessage: event },
    tabs: { query: async () => [{ id: 1, url: 'https://my.daraz.com.np/customer/order/index' }], onActivated: event, onUpdated: event, create: noop },
    windows: { onFocusChanged: event, getCurrent: async () => ({ id: 1 }) },
    sidePanel: { open: async () => {} },
    // No scan running in the sample: the heartbeat store is empty.
    storage: { session: { get: async () => ({}) }, onChanged: event },
    permissions: { contains: async () => true, request: async () => true, onAdded: event, onRemoved: event }
  };

  const day = 86400000;
  const now = Date.now();
  const iso = (d) => new Date(d).toISOString().slice(0, 10);
  // Sample products, each with a hand-drawn illustration (no real photos,
  // brands or logos), on a soft tinted square like a shop thumbnail.
  const ART = {
    earbuds: ['#E8EEF7', '<rect x="18" y="30" width="44" height="32" rx="16" fill="#2B3445"/><rect x="18" y="30" width="44" height="12" rx="6" fill="#3A4558"/><circle cx="40" cy="52" r="2" fill="#7CE0A3"/><path d="M27 14c-6 0-9 5-8 10s5 7 8 7h3V14z" fill="#F5F7FA" stroke="#C9D1DC"/><path d="M53 14c6 0 9 5 8 10s-5 7-8 7h-3V14z" fill="#F5F7FA" stroke="#C9D1DC"/>'],
    bottle: ['#E3F1F4', '<rect x="33" y="8" width="14" height="9" rx="3" fill="#2F6F80"/><path d="M31 19h18l3 8v41a5 5 0 01-5 5H33a5 5 0 01-5-5V27z" fill="#B9C6CC"/><path d="M33 22h5v48h-5a3 3 0 01-3-3V28z" fill="#E4ECEF"/><rect x="28" y="40" width="24" height="10" fill="#3B7A8F"/>'],
    bedsheet: ['#F6EFDC', '<rect x="12" y="44" width="56" height="16" rx="3" fill="#E7D3A0"/><rect x="14" y="30" width="52" height="16" rx="3" fill="#C9A227"/><rect x="16" y="16" width="48" height="16" rx="3" fill="#F3E3B5"/><path d="M16 24h48M14 38h52M12 52h56" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>'],
    shoes: ['#ECECEF', '<path d="M10 52c0-8 6-12 12-14l10-10c3-3 8-2 10 1l4 6c4 5 12 7 20 8 6 1 8 5 8 9v2H10z" fill="#6B6E78"/><rect x="10" y="54" width="64" height="8" rx="4" fill="#FAFAFA" stroke="#D5D5DA"/><path d="M34 32l5 5M38 29l5 5M42 27l4 5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M22 46h14" stroke="#F85606" stroke-width="3" stroke-linecap="round"/>'],
    lamp: ['#FBEBDD', '<rect x="20" y="64" width="30" height="6" rx="3" fill="#3A3A3A"/><path d="M35 64L28 38l20-14" stroke="#3A3A3A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M44 18l18 8-8 14z" fill="#E07A2E"/><circle cx="54" cy="38" r="5" fill="#FFE08A"/>'],
    cooker: ['#F7E4E6', '<ellipse cx="40" cy="24" rx="24" ry="8" fill="#ECEFF2" stroke="#C9CED4"/><rect x="34" y="12" width="12" height="6" rx="3" fill="#3A3A3A"/><path d="M16 26h48v32a10 10 0 01-10 10H26a10 10 0 01-10-10z" fill="#C8434F"/><path d="M20 30h8v34a8 8 0 01-8-8z" fill="#DA6570"/><rect x="30" y="42" width="20" height="10" rx="3" fill="#F6F6F6"/><circle cx="36" cy="47" r="2" fill="#2BB673"/>'],
    phonecase: ['#E6F0E7', '<rect x="25" y="8" width="30" height="64" rx="7" fill="#D7E6D9" stroke="#9DB8A0" stroke-width="2"/><rect x="30" y="13" width="11" height="15" rx="4" fill="#7A9E7E"/><circle cx="35.5" cy="18" r="2.5" fill="#2F3B30"/><circle cx="35.5" cy="24" r="2.5" fill="#2F3B30"/>'],
    backpack: ['#E4E9F0', '<rect x="32" y="8" width="16" height="10" rx="5" fill="none" stroke="#2E4057" stroke-width="3"/><rect x="18" y="16" width="44" height="56" rx="12" fill="#2E4057"/><rect x="24" y="44" width="32" height="20" rx="6" fill="#3E5674"/><path d="M28 50h24" stroke="#F2A541" stroke-width="2"/>'],
    charger: ['#ECECEC', '<rect x="24" y="8" width="4" height="12" rx="1" fill="#9A9A9A"/><rect x="36" y="8" width="4" height="12" rx="1" fill="#9A9A9A"/><rect x="14" y="18" width="36" height="40" rx="8" fill="#262626"/><text x="32" y="42" font-family="Arial" font-size="10" font-weight="700" fill="#F2F2F2" text-anchor="middle">33W</text><path d="M50 48c10 0 16 4 16 11s-4 12-4 15" stroke="#262626" stroke-width="5" fill="none" stroke-linecap="round"/>'],
    jacket: ['#E3E7F2', '<path d="M28 12c4 6 20 6 24 0l14 10 6 30-10 2v18H18V54L8 52l6-30z" fill="#22336B"/><path d="M28 12c2 8 22 8 24 0" fill="none" stroke="#1A2754" stroke-width="3"/><path d="M40 20v52" stroke="#C9CEDD" stroke-width="2"/><rect x="24" y="44" width="10" height="3" rx="1.5" fill="#3A4C8A"/><rect x="46" y="44" width="10" height="3" rx="1.5" fill="#3A4C8A"/>'],
    keyboard: ['#E9EAEE', '<rect x="6" y="24" width="68" height="34" rx="6" fill="#444B59"/><g fill="#E9EAEE"><rect x="11" y="29" width="7" height="7" rx="1.5"/><rect x="20" y="29" width="7" height="7" rx="1.5"/><rect x="29" y="29" width="7" height="7" rx="1.5"/><rect x="38" y="29" width="7" height="7" rx="1.5"/><rect x="47" y="29" width="7" height="7" rx="1.5"/><rect x="56" y="29" width="13" height="7" rx="1.5"/><rect x="11" y="38" width="10" height="7" rx="1.5"/><rect x="23" y="38" width="7" height="7" rx="1.5"/><rect x="32" y="38" width="7" height="7" rx="1.5"/><rect x="41" y="38" width="7" height="7" rx="1.5"/><rect x="50" y="38" width="19" height="7" rx="1.5"/><rect x="20" y="47" width="40" height="6" rx="1.5"/></g><rect x="56" y="29" width="13" height="7" rx="1.5" fill="#5BA3F5"/>'],
    powerbank: ['#E2ECEF', '<rect x="20" y="10" width="40" height="60" rx="8" fill="#4F6D7A"/><rect x="24" y="14" width="32" height="52" rx="5" fill="#5C7D8B"/><circle cx="34" cy="60" r="2" fill="#7CE0A3"/><circle cx="40" cy="60" r="2" fill="#7CE0A3"/><circle cx="46" cy="60" r="2" fill="#7CE0A3"/><path d="M42 26l-8 12h6l-2 10 8-13h-6z" fill="#FFE08A"/>']
  };
  const products = [
    ['Wireless Earbuds with Charging Case, Black', 189900, 'earbuds'],
    ['Steel Water Bottle, 1 Litre', 75000, 'bottle'],
    ['Cotton Bedsheet Set, Queen Size', 165000, 'bedsheet'],
    ['Running Shoes for Men, Grey', 325000, 'shoes'],
    ['Desk Lamp with USB Charging Port', 120000, 'lamp'],
    ['Rice Cooker 1.8 L, Non-stick', 360000, 'cooker'],
    ['Phone Case, Shockproof, Clear', 45000, 'phonecase'],
    ['Backpack 30 L, Water Resistant', 240000, 'backpack'],
    ['USB-C Charger 33 W, Fast Charging', 99000, 'charger'],
    ['Winter Jacket, Hooded, Navy', 390000, 'jacket'],
    ['Mechanical Keyboard, Blue Switches', 420000, 'keyboard'],
    ['Power Bank 20000 mAh', 210000, 'powerbank']
  ];
  const thumb = (art) => {
    const [bg, body] = ART[art];
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${bg}"/>${body}</svg>`);
  };

  const items = [];
  const orders = [];
  let pos = 0;
  for (let k = 0; k < 18; k++) {
    const placed = now - (3 + k * 19) * day;
    const orderNo = String(200000000000202 - k * 61733);
    const n = k % 4 === 0 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const [name, price, art] = products[(k * 5 + j * 3) % products.length];
      const status = k === 1 ? 'refund pending' : k === 2 ? 'cancelled' : k === 4 && j === 1 ? 'in progress' : k === 6 && j === 0 ? 'refunded' : 'delivered';
      const counted = status === 'delivered';
      const delivery = counted ? 9000 + (k % 3) * 2000 : 0;
      const voucher = counted && k % 3 ? 15000 : 0;
      items.push({
        reportId: 'r-latest', id: `${orderNo}-${j}`, orderNo, placedAt: iso(placed), name, variant: '', qty: 1, unitPrice: price,
        deliveryShare: delivery, voucherShare: voucher, paid: counted ? price + delivery - voucher : 0, status, imageUrl: thumb(art), region: 'np', listPos: pos
      });
    }
    orders.push({ reportId: 'r-latest', orderNo, placedAt: iso(placed), status: 'delivered', subtotal: 0, deliveryFee: 0, voucher: 0, paidTotal: 0, itemCount: n, scannedAt: now, totalsMatched: true, listPos: pos, region: 'np' });
    pos++;
  }
  const counted = items.filter((x) => x.status === 'delivered');
  const reports = [
    { id: 'r-latest', createdAt: now - 2 * 3600000, updatedAt: now - 2 * 3600000, region: 'np', orderCount: new Set(counted.map((x) => x.orderNo)).size, itemCount: counted.length, totalPaid: counted.reduce((a, x) => a + x.paid, 0), updates: 0, listComplete: true },
    { id: 'r-old', createdAt: now - 60 * day, updatedAt: now - 60 * day, region: 'np', orderCount: 14, itemCount: 16, totalPaid: 3184000, updates: 0, listComplete: true }
  ];

  // The extension's database (Dexie version 4 = IndexedDB version 40), then the app.
  const open = indexedDB.open('daraz-expense-tracker', 40);
  open.onupgradeneeded = () => {
    const db = open.result;
    db.createObjectStore('reports', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
    db.createObjectStore('reportOrders', { keyPath: ['reportId', 'orderNo'] }).createIndex('reportId', 'reportId');
    const ri = db.createObjectStore('reportItems', { keyPath: ['reportId', 'id'] });
    ri.createIndex('reportId', 'reportId');
    ri.createIndex('[reportId+orderNo]', ['reportId', 'orderNo']);
    db.createObjectStore('scanState', { keyPath: 'id' });
    db.createObjectStore('stagedOrders', { keyPath: 'orderNo' });
    db.createObjectStore('stagedItems', { keyPath: 'id' }).createIndex('orderNo', 'orderNo');
  };
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction(['reports', 'reportOrders', 'reportItems'], 'readwrite');
    reports.forEach((r) => tx.objectStore('reports').put(r));
    orders.forEach((o) => tx.objectStore('reportOrders').put(o));
    items.forEach((x) => tx.objectStore('reportItems').put(x));
    tx.oncomplete = () => {
      db.close();
      const s = document.createElement('script');
      s.type = 'module';
      s.src = window.__APP__;
      document.body.appendChild(s);
    };
  };
})();
