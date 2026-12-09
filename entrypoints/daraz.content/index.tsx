import { createRoot, type Root } from 'react-dom/client';
import { SCAN_HASH } from '@/lib/config';
import { setMoneyRegion } from '@/lib/money';
import { ORDER_PAGE_MATCHES, regionOfUrl } from '@/lib/regions';
import { Scanner } from '@/lib/daraz/scanner';
import type { ToContent } from '@/lib/messages';
import type { ScanMode } from '@/lib/types';
import { ScanModal } from './ScanModal';
import './modal.css';

export default defineContentScript({
  matches: ORDER_PAGE_MATCHES,
  cssInjectionMode: 'ui',

  async main(ctx) {
    injectFonts();
    // Amounts in this tab use this Daraz site's currency.
    setMoneyRegion(regionOfUrl(location.href));
    let scanner: Scanner | null = null;
    let mounted: Awaited<ReturnType<typeof createShadowRootUi<Root>>> | null = null;

    const begin = async (mode: ScanMode = 'full') => {
      if (scanner?.isRunning()) return;
      if (!scanner) scanner = new Scanner();
      if (!mounted) {
        const s = scanner;
        mounted = await createShadowRootUi(ctx, {
          name: 'daraz-expense-tracker',
          position: 'modal',
          zIndex: 2147483647,
          anchor: 'html',
          append: 'last',
          onMount(container, _shadow, host) {
            const root = createRoot(container);
            // Every layer from the React root up to the host must let clicks
            // through when only a toast (or nothing) is showing.
            const layers: HTMLElement[] = [host];
            for (let el: HTMLElement | null = container; el; el = el.parentElement) layers.push(el);
            const passThrough = (on: boolean) => layers.forEach((el) => (el.style.pointerEvents = on ? 'none' : ''));
            // Daraz's page swallows mouse-wheel scrolling, so scroll our own boxes directly.
            container.addEventListener('wheel', (e) => scrollInside(e, container), { passive: false });
            root.render(<ScanModal scanner={s} passThrough={passThrough} />);
            return root;
          },
          onRemove(root) {
            root?.unmount();
          }
        });
        mounted.mount();
      }
      void scanner.run(mode);
    };

    chrome.runtime.onMessage.addListener((msg: ToContent) => {
      if (msg?.type === 'scan:begin') void begin(msg.mode);
    });

    if (location.hash.startsWith(SCAN_HASH)) {
      const token = location.hash.slice(SCAN_HASH.length);
      history.replaceState(null, '', location.pathname + location.search);
      // Only a code the extension itself just issued can start a scan.
      const res = await chrome.runtime.sendMessage({ type: 'scan:checkToken', token }).catch(() => null);
      if (res?.ok) void begin(res.mode ?? 'full');
    }

    ctx.onInvalidated(() => {
      mounted?.remove();
      scanner?.destroy();
      document.body.style.removeProperty('filter');
    });
  }
});

/** Fonts declared inside a shadow root don't load, so they go on the page. */
function injectFonts() {
  if (document.getElementById('det-fonts')) return;
  const url = (f: string) => chrome.runtime.getURL(`/fonts/${f}` as never);
  const style = document.createElement('style');
  style.id = 'det-fonts';
  style.textContent = `
@font-face{font-family:'DET Figtree';src:url('${url('Figtree.woff2')}') format('woff2');font-weight:300 900;font-display:swap}
@font-face{font-family:'DET Unbounded';src:url('${url('Unbounded.woff2')}') format('woff2');font-weight:200 900;font-display:swap}
@font-face{font-family:'DET Bricolage';src:url('${url('Bricolage-Grotesque.woff2')}') format('woff2');font-weight:200 800;font-display:swap}`;
  document.head.appendChild(style);
}

/** Scrolls the nearest scrollable box under the pointer inside the modal. */
function scrollInside(e: WheelEvent, root: HTMLElement) {
  const step = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
  const dy = e.deltaY * step;
  for (const node of e.composedPath()) {
    if (node === root) break;
    if (!(node instanceof HTMLElement)) continue;
    const st = getComputedStyle(node);
    if (!/(auto|scroll)/.test(st.overflowY) || node.scrollHeight <= node.clientHeight) continue;
    const atTop = node.scrollTop <= 0;
    const atEnd = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
    if ((dy < 0 && atTop) || (dy > 0 && atEnd)) continue; // let an outer box take it
    node.scrollTop += dy;
    node.dispatchEvent(new Event('scroll'));
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  // Nothing to scroll: keep the wheel from reaching the page behind.
  e.preventDefault();
  e.stopPropagation();
}
