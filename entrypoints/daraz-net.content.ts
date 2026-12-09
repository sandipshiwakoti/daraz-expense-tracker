import { ORDER_PAGE_MATCHES } from '@/lib/regions';

/**
 * Runs in the page's own JavaScript world on Daraz's My Orders site, before Daraz's
 * scripts. Daraz renders orders from background requests, so this passes the
 * responses that mention orders to the extension's content script. Nothing
 * leaves the browser: messages only go to this same tab.
 */
export default defineContentScript({
  matches: ORDER_PAGE_MATCHES,
  world: 'MAIN',
  runAt: 'document_start',
  allFrames: true,

  main() {
    const w = window as unknown as Record<string, unknown> & Window;
    if (w.__detNet) return;
    const buffer: { url: string; text: string }[] = [];
    w.__detNet = buffer;

    const target = (() => {
      try {
        return window.top && window.top.location.origin === location.origin ? window.top : window;
      } catch {
        return window;
      }
    })();

    const relay = (url: string, text: string) => {
      if (!text || text.length > 5_000_000) return;
      if (!/order/i.test(url) && !/tradeOrderId|orderId|orderNumber/i.test(text.slice(0, 20000))) return;
      const msg = { __det: 'net', url, text, frame: window !== window.top };
      buffer.push(msg);
      if (buffer.length > 300) buffer.shift();
      target.postMessage(msg, location.origin);
    };

    // The scanner asks for everything seen so far when it starts.
    window.addEventListener('message', (e) => {
      if (e.origin === location.origin && e.data?.__det === 'net:dump') {
        for (const m of buffer) target.postMessage(m, location.origin);
      }
    });

    // fetch
    const origFetch = window.fetch;
    window.fetch = async function (...args: Parameters<typeof fetch>) {
      const res = await origFetch.apply(this, args);
      try {
        res.clone().text().then((t) => relay(res.url, t), () => {});
      } catch {}
      return res;
    };

    // XMLHttpRequest
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __detUrl?: string }, ...args: unknown[]) {
      this.__detUrl = String(args[1]);
      this.addEventListener('load', () => {
        try {
          const t = this.responseType === '' || this.responseType === 'text' ? this.responseText : this.responseType === 'json' ? JSON.stringify(this.response) : '';
          relay(this.responseURL || this.__detUrl || '', t);
        } catch {}
      });
      return (origOpen as (...a: unknown[]) => void).apply(this, args);
    } as typeof XMLHttpRequest.prototype.open;

    // JSONP (Daraz's mtop API often answers through <script src="...&callback=mtopjsonpN">)
    const wrapCallback = (src: string) => {
      const m = /[?&]callback=([A-Za-z_$][\w$]*)/.exec(src);
      if (!m) return;
      const name = m[1];
      const orig = w[name];
      if (typeof orig !== 'function' || (orig as { __det?: boolean }).__det) return;
      const wrapped = function (this: unknown, data: unknown) {
        try {
          relay(src, JSON.stringify(data));
        } catch {}
        return (orig as (d: unknown) => unknown).call(this, data);
      };
      (wrapped as unknown as { __det: boolean }).__det = true;
      w[name] = wrapped;
    };
    new MutationObserver((records) => {
      for (const r of records)
        r.addedNodes.forEach((n) => {
          if (n instanceof HTMLScriptElement && n.src && /callback=/.test(n.src)) wrapCallback(n.src);
        });
    }).observe(document, { childList: true, subtree: true });
  }
});
