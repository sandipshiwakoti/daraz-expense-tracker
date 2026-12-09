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
    sidePanel: { open: async () => {} }
  };

  const day = 86400000;
  const now = Date.now();
  const iso = (d) => new Date(d).toISOString().slice(0, 10);
  const products = [
    ['Wireless Earbuds with Charging Case, Black', 189900, '#1F2A44'],
    ['Steel Water Bottle, 1 Litre', 75000, '#3B7A8F'],
    ['Cotton Bedsheet Set, Queen Size', 165000, '#C9A227'],
    ['Running Shoes for Men, Grey', 325000, '#5A5D68'],
    ['Desk Lamp with USB Charging Port', 120000, '#E07A2E'],
    ['Rice Cooker 1.8 L, Non-stick', 360000, '#B23A48'],
    ['Phone Case, Shockproof, Clear', 45000, '#7A9E7E'],
    ['Backpack 30 L, Water Resistant', 240000, '#2E4057'],
    ['USB-C Charger 33 W, Fast Charging', 99000, '#16171C'],
    ['Winter Jacket, Hooded, Navy', 390000, '#22336B'],
    ['Mechanical Keyboard, Blue Switches', 420000, '#444B59'],
    ['Power Bank 20000 mAh', 210000, '#4F6D7A']
  ];
  const thumb = (name, color) =>
    'data:image/svg+xml,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="6" fill="${color}"/><text x="20" y="26" font-family="Arial" font-size="16" font-weight="700" fill="#fff" text-anchor="middle">${name[0]}</text></svg>`);

  const items = [];
  const orders = [];
  let pos = 0;
  for (let k = 0; k < 18; k++) {
    const placed = now - (3 + k * 19) * day;
    const orderNo = String(217257766946562 - k * 61733);
    const n = k % 4 === 0 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const [name, price, color] = products[(k * 5 + j * 3) % products.length];
      const status = k === 1 ? 'refund pending' : k === 2 ? 'cancelled' : k === 4 && j === 1 ? 'in progress' : k === 6 && j === 0 ? 'refunded' : 'delivered';
      const counted = status === 'delivered';
      const delivery = counted ? 9000 + (k % 3) * 2000 : 0;
      const voucher = counted && k % 3 ? 15000 : 0;
      items.push({
        reportId: 'r-latest', id: `${orderNo}-${j}`, orderNo, placedAt: iso(placed), name, variant: '', qty: 1, unitPrice: price,
        deliveryShare: delivery, voucherShare: voucher, paid: counted ? price + delivery - voucher : 0, status, imageUrl: thumb(name, color), region: 'np', listPos: pos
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
