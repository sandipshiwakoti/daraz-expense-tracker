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
    const data = { orders: [{ tradeOrderId: '217257766946562', items: [{ orderId: '217257766946563' }, { orderId: '217257766946564' }] }] };
    expect(orderIdsIn(data)).toEqual(['217257766946562']);
  });
  it('falls back to orderId when no tradeOrderId exists', () => {
    expect(orderIdsIn({ list: [{ orderId: '217257766946562' }] })).toEqual(['217257766946562']);
  });
});

import { orderScope } from '../lib/daraz/net';

describe('products stay with their order', () => {
  it('scopes a list response to one order', () => {
    const list = { orders: [
      { tradeOrderId: '217257766946562', items: [{ title: 'Washing machine cover', pic: '//x/a.jpg' }] },
      { tradeOrderId: '217129571546562', items: [{ title: 'Shoe washing bag', pic: '//x/b.jpg' }, { title: 'Laundry bag', pic: '//x/c.jpg' }] }
    ] };
    expect(JSON.stringify(orderScope(list, '217257766946562'))).not.toContain('Shoe washing bag');
    expect(JSON.stringify(orderScope(list, '217257766946562'))).toContain('Washing machine cover');
    expect(orderScope(list, '999999999999')).toBeNull();
  });
});
