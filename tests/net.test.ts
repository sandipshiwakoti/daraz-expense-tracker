import { describe, expect, it } from 'vitest';
import { orderIdsIn, parseLoose } from '../lib/daraz/net';
import { orderIdsInScripts } from '../lib/daraz/parser';

describe('order numbers from background data', () => {
  it('reads JSON and JSONP', () => {
    expect(parseLoose('{"a":1}')).toEqual({ a: 1 });
    expect(parseLoose('mtopjsonp3({"a":1})')).toEqual({ a: 1 });
    expect(parseLoose('<html>')).toBeNull();
  });

  it('finds order ids at any depth, in order, once each', () => {
    const data = { data: { module: { orders: [{ tradeOrderId: '204118015838', items: [{ orderId: 204118015838 }] }, { tradeOrderId: 204118007919 }] } } };
    expect(orderIdsIn(data)).toEqual(['204118015838', '204118007919']);
    expect(orderIdsIn({ itemId: '123456789012', sellerId: '123456789012' })).toEqual([]);
  });

  it('finds order ids in inline scripts', () => {
    const doc = new DOMParser().parseFromString('<script>window.__data={"tradeOrderId":"204118015838"}</script>', 'text/html');
    expect(orderIdsInScripts(doc)).toEqual(['204118015838']);
  });
});

describe('orders vs items', () => {
  it('uses tradeOrderId and ignores per-item orderIds when both exist', () => {
    const data = { orders: [{ tradeOrderId: '200000000000202', items: [{ orderId: '200000000000203' }, { orderId: '200000000000204' }] }] };
    expect(orderIdsIn(data)).toEqual(['200000000000202']);
  });
  it('falls back to orderId when no tradeOrderId exists', () => {
    expect(orderIdsIn({ list: [{ orderId: '200000000000202' }] })).toEqual(['200000000000202']);
  });
});

import { orderScope } from '../lib/daraz/net';

describe('products stay with their order', () => {
  it('scopes a list response to one order', () => {
    const list = { orders: [
      { tradeOrderId: '200000000000202', items: [{ title: 'Washing machine cover', pic: '//x/a.jpg' }] },
      { tradeOrderId: '200000000000101', items: [{ title: 'Shoe washing bag', pic: '//x/b.jpg' }, { title: 'Laundry bag', pic: '//x/c.jpg' }] }
    ] };
    expect(JSON.stringify(orderScope(list, '200000000000202'))).not.toContain('Shoe washing bag');
    expect(JSON.stringify(orderScope(list, '200000000000202'))).toContain('Washing machine cover');
    expect(orderScope(list, '999999999999')).toBeNull();
  });
});

import { productsIn } from '../lib/daraz/net';

/** Shaped like a real Daraz order-detail response (personal details removed). */
const detailPayload = (packages: { id: string; status: string; items: { line: string; title: string; price: string }[] }[]) => {
  const data: Record<string, unknown> = {
    root_555: { id: '555', tag: 'root', fields: {} },
    orderShop_ORDERLOGIC_555: { id: 'ORDERLOGIC_555', tag: 'orderShop', fields: { tradeOrderId: 555, name: 'Some Store', status: packages.every((p) => p.status === packages[0].status) ? packages[0].status : 'Completed' } },
    detailInfo_555: { id: '555', tag: 'detailInfo', fields: { tradeOrderId: 555, createdAt: 'Placed on 21 Dec 2024 10:46:48', extraParam: { orderSnapshot: { summaries: packages.flatMap((p) => p.items.map((it) => ({ itemTitle: it.title, picUrl: `https://static-01.daraz.com.np/p/${it.line}.png`, itemPrice: it.price, quantity: 1 }))) } } } }
  };
  for (const p of packages) {
    data[`package_${p.id}`] = { id: p.id, tag: 'package', fields: { title: 'Package 1', status: p.status } };
    for (const it of p.items) {
      data[`orderItem_${it.line}`] = {
        id: it.line,
        tag: 'orderItem',
        fields: {
          groupId: p.id, tradeOrderId: '555', title: it.title, picUrl: `https://static-01.daraz.com.np/p/${it.line}.png`, price: it.price, quantity: 1,
          sku: { skuText: 'Color Family:Red' }, delivery: { status: 'success' },
          reversible: { step: 'cancel', desc: 'Cancel', status: 'disable' },
          status: 'cancel'
        }
      };
    }
  }
  return { module: { data } };
};

describe('product status from Daraz order data', () => {
  it('a completed order whose products say "cancel" (the cancel button) counts them as delivered', () => {
    const items = productsIn(
      detailPayload([{ id: 'ORDERPHYSIC_555_A', status: 'Completed', items: [{ line: '1', title: 'Combo Mobile Charger Wire Protector', price: 'Rs. 225' }, { line: '2', title: 'Silicone Cable Straps Cord Organizer', price: 'Rs. 25' }] }]),
      '555'
    );
    expect(items.map((x) => [x.name, x.status])).toEqual([
      ['Combo Mobile Charger Wire Protector', 'delivered'],
      ['Silicone Cable Straps Cord Organizer', 'delivered']
    ]);
  });

  it('each product takes its own package status when packages differ', () => {
    const items = productsIn(
      detailPayload([
        { id: 'ORDERPHYSIC_555_A', status: 'Completed', items: [{ line: '1', title: 'Steel water bottle one litre', price: 'Rs. 500' }] },
        { id: 'ORDERPHYSIC_555_B', status: 'Cancelled', items: [{ line: '2', title: 'Phone case shockproof clear', price: 'Rs. 300' }] }
      ]),
      '555'
    );
    expect(items.map((x) => x.status)).toEqual(['delivered', 'cancelled']);
  });
});
