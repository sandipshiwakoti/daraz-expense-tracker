import { describe, expect, it } from 'vitest';
import { startNetCapture } from '../lib/daraz/net';
import { orderByPage } from '../lib/daraz/scanner';

const tick = () => new Promise((r) => setTimeout(r, 20));

describe('order of the list page', () => {
  it('follows the cards on screen, not the response, and handles a product bought twice', async () => {
    startNetCapture();
    // Response lists orders B, A, C; the page shows A, C, B. C repeats A's product.
    const data = { orders: [
      { tradeOrderId: '2000000000', items: [{ title: 'Steel water bottle', pic: '//img.drz.lazcdn.com/p/bottle.jpg' }] },
      { tradeOrderId: '1000000000', items: [{ title: 'Shoe washing bag', pic: '//img.drz.lazcdn.com/p/shoe.jpg' }] },
      { tradeOrderId: '3000000000', items: [{ title: 'Shoe washing bag', pic: '//img.drz.lazcdn.com/p/shoe.jpg' }] }
    ] };
    // jsdom leaves origin empty on postMessage (Chrome doesn't), so set it.
    window.dispatchEvent(new MessageEvent('message', { origin: location.origin, data: { __det: 'net', url: 'https://x/order/list', text: JSON.stringify(data), frame: true } }));
    await tick();
    const doc = new DOMParser().parseFromString(`<body>
      <div class="card"><img src="https://img.drz.lazcdn.com/p/shoe.jpg_200x200q80.jpg_.webp"><span>Shoe washing bag</span></div>
      <div class="card"><img src="https://img.drz.lazcdn.com/p/shoe.jpg_200x200q80.jpg_.webp"><span>Shoe washing bag</span></div>
      <div class="card"><img src="https://img.drz.lazcdn.com/p/bottle.jpg_200x200q80.jpg_.webp"><span>Steel water bottle</span></div>
    </body>`, 'text/html');
    expect(orderByPage(['2000000000', '1000000000', '3000000000'], doc)).toEqual(['1000000000', '3000000000', '2000000000']);
  });
});
