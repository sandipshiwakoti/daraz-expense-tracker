/**
 * Scan engine. Runs in the content script on a Daraz My Orders page, because that is
 * the only place Daraz pages can be read with the user's session and parsed
 * with a DOM (service workers have no DOMParser). Storage goes through the
 * background, which owns IndexedDB.
 */
import { MAX_LIST_PAGES, ONLY_LIST_PAGE, READ_GAP, RECENT_DAYS, TIMING } from '../config';
import { darazUrls, DEFAULT_REGION, isOrdersList, LOGIN_URL_RE, regionOfUrl, type Region } from '../regions';
import type { KnownOrders, ReportData, ResumeState, SavedOrder, ScanBase } from '../messages';
import { send } from '../messages';
import { plural } from '../format';
import { durationText, EST_MS_PER_ORDER } from '../insights';
import { isCounted, needsRead } from '../spend';
import type { Item, OrderPreview, ParsedOrder, ScanMode, ScanStart } from '../types';
import { capturedPayloads, idsSince, netMark, payloadShapes, productsFromPayloads, startNetCapture } from './net';
import { allowedPage, BlockedUrlError, clearVisits, clickNextPage, openInFrame, readPage, safeImageUrl } from './guard';
import { describePage, describePager, detectBlock, findNextPage, isPlaceholder, listIsEmpty, orderIdsInScripts, parseOrderDetail, parseOrderList, reconcilePrices, type Block } from './parser';

export type NeedKind = 'captcha' | 'login' | 'network' | 'blocked';

export interface Tick {
  orderNo: string;
  paid: number | null;
  month: number | null;
}

export interface ScanView {
  /** 'paused': Pause pressed mid-read, progress kept; 'stopped': cancelled before any order was read. */
  phase: 'prep' | 'reading' | 'done' | 'needs' | 'paused' | 'stopped';
  total: number;
  /** 0-based index of the order being read. */
  index: number;
  /** The order just read: all its items (counted or not), and what counted. */
  current: { placedAt: string; items: Item[]; counted: number; deliveryFee: number; voucher: number; paid: number } | null;
  /** Items read in this run, oldest read first. */
  readItems: Item[];
  ticks: Tick[];
  etaMs: number | null;
  need: { kind: NeedKind; orderIndex: number } | null;
  /** Revealed: the Daraz page is unblurred for a check. */
  revealed: boolean;
  report: Item[];
  /** What the last unreadable page looked like (no names or addresses). */
  diagnostic: string | null;
  /** 'update' refreshes the latest report; 'full' reads everything into a new one. */
  scanMode: ScanMode;
  /** Update scans: orders already in the report and finished, so not read again. */
  upToDate: number;
  /** Plain-language log of what the scan is doing, newest last. */
  activity: string[];
  /** The order being opened, from the list's own data: photos and names, before its page loads. */
  preview: OrderPreview[] | null;
  /** While reading the order list: page number and orders found so far. */
  listPage: number;
  listFound: number;
  /** Why the scan ended without reading (e.g. nothing to continue), for the closing message. */
  endNote?: string;
}

class BlockError extends Error {
  constructor(public kind: Exclude<Block, null> | 'blocked') {
    super(kind);
  }
}
class LoadError extends Error {}
/** The user pressed Pause (or Cancel, before any order was read). */
class StopError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const gap = () => sleep(READ_GAP.min + Math.random() * (READ_GAP.max - READ_GAP.min));

export class Scanner {
  private frame: HTMLIFrameElement;
  private listeners = new Set<(v: ScanView) => void>();
  private retryResolve: (() => void) | null = null;
  private running = false;
  private pagingNote: string | null = null;
  private stopRequested = false;
  /** Whether the last run saved its queue, so Retry continues it instead of starting over. */
  private hasQueue = false;
  private lastHow: ScanStart = 'full';
  /** The Daraz country this tab is on; scans read that country's orders. */
  readonly region: Region = regionOfUrl(location.href) ?? DEFAULT_REGION;
  private readonly urls = darazUrls(this.region);
  view: ScanView = Scanner.blank();

  static blank(): ScanView {
    return { phase: 'prep', total: 0, index: 0, current: null, readItems: [], ticks: [], etaMs: null, need: null, revealed: false, report: [], diagnostic: null, activity: [], listPage: 0, listFound: 0, preview: null, scanMode: 'full', upToDate: 0 };
  }

  constructor() {
    startNetCapture();
    // Rendered fallback for pages whose data only appears after scripts run,
    // and the surface the user completes a Daraz check on. Same origin, so readable.
    this.frame = document.createElement('iframe');
    this.frame.title = 'Daraz page being read';
    this.frame.setAttribute('aria-hidden', 'true');
    Object.assign(this.frame.style, {
      position: 'fixed', inset: '0', width: '100vw', height: '100vh', border: '0',
      zIndex: '2147483646', background: '#fff', opacity: '0', pointerEvents: 'none'
    });
    document.documentElement.appendChild(this.frame);
  }

  subscribe(fn: (v: ScanView) => void) {
    this.listeners.add(fn);
    fn(this.view);
    return () => this.listeners.delete(fn);
  }

  private log(line: string) {
    this.set({ activity: [...this.view.activity, line].slice(-8) });
  }

  private set(patch: Partial<ScanView>) {
    this.view = { ...this.view, ...patch };
    this.listeners.forEach((fn) => fn(this.view));
  }

  isRunning = () => this.running;

  /** Pause button: finish the current step, keep what's read, and close. Continue picks up from the next order. */
  stop() {
    if (this.running) this.stopRequested = true;
    this.retryResolve?.();
  }

  private checkStop() {
    if (this.stopRequested) throw new StopError('stopped');
  }

  /** Called from the "Show the check" button. */
  reveal() {
    this.set({ revealed: true });
    Object.assign(this.frame.style, { opacity: '1', pointerEvents: 'auto' });
  }

  private hideFrame() {
    Object.assign(this.frame.style, { opacity: '0', pointerEvents: 'none' });
    if (this.view.revealed) this.set({ revealed: false });
  }

  /** Called from the "Retry order N" button. */
  retry() {
    if (this.retryResolve) this.retryResolve();
    // The run ended: continue the saved scan, or (if the order list itself failed) start it again.
    else void this.run(this.hasQueue ? 'resume' : this.lastHow);
  }

  destroy() {
    this.frame.remove();
  }

  // ---------- Loading pages ----------

  /** The hidden frame's page, or null while it's on another site or mid-navigation. */
  private frameDocOrNull(): Document | null {
    try {
      return this.frame.contentDocument;
    } catch {
      return null;
    }
  }

  private frameDoc(): Document {
    const doc = this.frameDocOrNull();
    if (!doc) throw new LoadError('frame not readable');
    return doc;
  }

  /** Is the user really signed out? Asks Daraz directly instead of guessing from a page. */
  private async signedOut(): Promise<boolean> {
    try {
      const res = await readPage(this.urls.ordersUrl);
      return LOGIN_URL_RE.test(res.url);
    } catch {
      return false;
    }
  }

  private loadFrame(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        this.set({ diagnostic: JSON.stringify({ reason: 'Page did not finish loading in 30 s', url }, null, 2) });
        reject(new LoadError('timeout'));
      }, TIMING.pageLoadTimeout);
      this.frame.onload = () => {
        clearTimeout(t);
        resolve();
      };
      openInFrame(this.frame, url);
    });
  }

  /** Waits until `ready(doc)` in the frame. A Daraz check pauses here until it's solved. */
  private async waitInFrame<T>(ready: (doc: Document) => T | null, timeoutMs: number = TIMING.pageReadyTimeout): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    let checkedLogin = false;
    for (;;) {
      const doc = this.frameDocOrNull();
      if (!doc) {
        // On another site (or between pages). Only a real sign-out stops the scan.
        if (!checkedLogin && Date.now() > deadline - timeoutMs + TIMING.signInCheckAfter) {
          checkedLogin = true;
          if (await this.signedOut()) throw new BlockError('login');
        }
        if (Date.now() > deadline) {
          this.set({ diagnostic: JSON.stringify({ reason: 'The hidden page went to an address the extension cannot read', src: this.frame.src }, null, 2) });
          throw new LoadError('frame not readable');
        }
        await sleep(TIMING.pollMs);
        continue;
      }
      const block = detectBlock(doc, this.frame.contentWindow?.location.href || '');
      if (block === 'login' && (await this.signedOut())) throw new BlockError('login');
      if (block === 'captcha') {
        await this.solveCheck();
        continue;
      }
      this.checkStop();
      const got = ready(doc);
      if (got != null) return got;
      if (Date.now() > deadline) {
        this.diagnose(doc, this.frame.contentWindow?.location.href || this.frame.src, 'Page loaded but did not parse');
        throw new LoadError('not ready');
      }
      await sleep(TIMING.pollMs);
    }
  }

  /** Shows "Daraz wants to check it's you" and waits for the check to go away. */
  private async solveCheck() {
    this.set({ phase: 'needs', need: { kind: 'captcha', orderIndex: this.view.index } });
    const deadline = Date.now() + TIMING.checkTimeout;
    for (;;) {
      await sleep(TIMING.checkPollMs);
      let doc: Document;
      try {
        doc = this.frameDoc();
      } catch {
        continue; // mid-navigation after the check
      }
      if (detectBlock(doc, this.frame.contentWindow?.location.href || '') !== 'captcha') break;
      if (Date.now() > deadline) throw new LoadError('check not completed');
    }
    this.hideFrame();
    this.set({ phase: this.view.total ? 'reading' : 'prep', need: null });
  }

  /** Detail page: try a plain fetch first, then the rendered page. */
  private async loadDetail(orderNo: string) {
    const url = this.urls.detailUrl(orderNo);
    let fetched: Document | null = null;
    try {
      const res = await readPage(url);
      if (LOGIN_URL_RE.test(res.url)) throw new BlockError('login');
      if (res.ok) {
        fetched = new DOMParser().parseFromString(await res.text(), 'text/html');
        const block = detectBlock(fetched, res.url);
        if (block === 'login') throw new BlockError('login');
        if (!block) {
          const parsed = parseOrderDetail(fetched, orderNo);
          if (parsed && !isPlaceholder(parsed.items, orderNo)) return parsed;
          if (parsed) {
            // Totals came with the HTML, products didn't: render the page to get them.
            try {
              await this.loadFrame(url);
              const rendered = await this.waitInFrame((doc) => {
                const r = parseOrderDetail(doc, orderNo);
                return r && !isPlaceholder(r.items, orderNo) ? r : null;
              }, TIMING.renderedDetailTimeout);
              return { ...parsed, items: rendered.items.length ? rendered.items : parsed.items };
            } catch (err) {
              if (err instanceof BlockError) throw err;
            }
            return this.withNetProducts(parsed);
          }
        }
      }
    } catch (err) {
      if (err instanceof BlockError || err instanceof BlockedUrlError) throw err;
      // Network error: fall through to the frame, which reports its own failure.
    }
    const xfo = fetched?.querySelector('meta[http-equiv="X-Frame-Options" i]');
    if (xfo && /deny/i.test(xfo.getAttribute('content') || '')) throw new BlockError('blocked');
    await this.loadFrame(url);
    const parsed = await this.waitInFrame((doc) => parseOrderDetail(doc, orderNo));
    return isPlaceholder(parsed.items, orderNo) ? this.withNetProducts(parsed) : parsed;
  }

  /** Fills in products from Daraz's background order data when the page showed none. */
  private withNetProducts(parsed: ParsedOrder): ParsedOrder {
    const items = productsFromPayloads(parsed.orderNo);
    if (!items.length) return parsed;
    if (items.length === 1) items[0].unitPrice = Math.round((parsed.subtotal ?? 0) / items[0].qty);
    else reconcilePrices(items, parsed.subtotal ?? 0);
    return { ...parsed, items };
  }

  /**
   * Every order number, in Daraz's list order. The list is loaded fresh in the
   * hidden frame, so it always starts at page 1 whatever the visible tab
   * shows. Daraz's list has no order numbers as text: they come from the
   * responses the page receives, collected per page from the moment it loads.
   */
  /**
   * `updating`: the report an Update scan refreshes. If that report covered
   * the whole list (`stopEarly`), paging stops once a whole list page holds
   * only orders it already has, finished, since every older page will too.
   * Returns the order numbers and whether the list was read to its end.
   */
  private async collectOrderList(updating: string | null = null, stopEarly = false): Promise<{ ids: string[]; complete: boolean; testPage: string[] | null }> {
    this.log('Opening your order list');
    let mark = netMark();
    // The same list address the user is on (Daraz's own link), else the default.
    const here = location.href.split('#')[0];
    const listUrl = isOrdersList(here) && allowedPage(here) === 'order list' ? here : this.urls.ordersUrl;
    await this.loadFrame(listUrl);

    // A page is read once responses stop adding orders for a moment.
    const pageIds = (since: number, ms: number, firstPage = false) => {
      let last = -1;
      let changedAt = Date.now();
      return this.waitInFrame((doc) => {
        this.checkStop();
        let ids = idsSince(since);
        // Fallback for list pages that do show order numbers or embed them.
        if (!ids.length && firstPage) {
          ids = parseOrderList(doc);
          for (const id of orderIdsInScripts(doc)) if (!ids.includes(id)) ids.push(id);
        }
        if (ids.length !== last) {
          last = ids.length;
          changedAt = Date.now();
          return null;
        }
        const quiet = Date.now() - changedAt;
        if (ids.length && quiet > TIMING.listQuietMs) return ids;
        if (!ids.length && listIsEmpty(doc) && quiet > TIMING.emptyListQuietMs) return ids;
        return null;
      }, ms);
    };

    const all: string[] = [];
    const addFresh = (ids: string[]) => {
      const fresh = ids.filter((id) => !all.includes(id));
      all.push(...fresh);
      return fresh;
    };

    let fresh = addFresh(orderByPage(await pageIds(mark, 30000, true), this.frameDoc()));
    // Each page's new orders, for the ONLY_LIST_PAGE test setting.
    const byPage: string[][] = [fresh];
    let pages = 1;
    let stopReason = 'no next-page control found';
    this.set({ listPage: 1, listFound: all.length });
    this.log(`Page 1: found ${all.length} orders`);

    while (fresh.length && pages < 500) {
      if (ONLY_LIST_PAGE) {
        // Testing: page through to the chosen page, ignoring early stops and the page limit.
        if (pages >= ONLY_LIST_PAGE) {
          stopReason = `test page ${ONLY_LIST_PAGE}`;
          break;
        }
      } else if (updating && stopEarly) {
        const { known } = await send<KnownOrders>({ type: 'scan:known', orderNos: fresh, reportId: updating });
        if (fresh.every((id) => known[id] && !needsRead(known[id], RECENT_DAYS))) {
          stopReason = 'reached orders already in your report';
          this.log(`Page ${pages}: all already in your report, so older pages are too`);
          break;
        }
      }
      if (!ONLY_LIST_PAGE && pages >= MAX_LIST_PAGES) {
        stopReason = `test limit of ${MAX_LIST_PAGES} pages`;
        this.log(`Stopped after ${pages} pages (test limit)`);
        break;
      }
      const doc = this.frameDoc();
      const next = findNextPage(doc);
      mark = netMark();
      if (next) {
        this.log(`Going to page ${pages + 1}`);
        clickNextPage(next);
      } else scrollToEnd(doc);

      let ids: string[] = [];
      try {
        ids = await pageIds(mark, next ? TIMING.nextPageTimeout : TIMING.scrollLoadTimeout);
      } catch (err) {
        if (err instanceof BlockError || err instanceof StopError) throw err;
      }
      fresh = addFresh(orderByPage(ids, this.frameDoc()));
      if (!fresh.length) {
        if (next) stopReason = 'next page showed no new orders';
        break;
      }
      pages++;
      byPage.push(fresh);
      this.set({ listPage: pages, listFound: all.length });
      this.log(`Page ${pages}: ${fresh.length} more orders (${all.length} so far)`);
      await sleep(TIMING.betweenListPages);
    }

    if (pages === 1 && MAX_LIST_PAGES > 1 && !updating) {
      const info = { reason: `Only one page of orders read: ${stopReason}`, orders: all.length, pager: describePager(this.frameDoc()) };
      console.warn('[Daraz Expense Tracker]', info);
      this.pagingNote = JSON.stringify(info, null, 2);
    } else this.pagingNote = null;
    // The end of the list was reached, or an Update stopped at orders a
    // complete report already has. A page limit leaves the list incomplete.
    const complete = !stopReason.startsWith('test');
    if (ONLY_LIST_PAGE) {
      const only = byPage[ONLY_LIST_PAGE - 1] ?? [];
      this.log(only.length ? `Test: reading only page ${ONLY_LIST_PAGE} (${plural(only.length, 'order')})` : `Test: the list has no page ${ONLY_LIST_PAGE}`);
      return { ids: all, complete, testPage: only };
    }
    return { ids: all, complete, testPage: null };
  }

  /** Records what a page looked like when it didn't parse, for the modal's "Copy details". */
  private diagnose(doc: Document, url: string, reason: string) {
    const info = { reason, ...describePage(doc, url), captured: capturedPayloads().length, capturedShapes: payloadShapes() };
    console.warn('[Daraz Expense Tracker]', info);
    this.set({ diagnostic: JSON.stringify(info, null, 2) });
  }

  // ---------- The run ----------

  async run(how: ScanStart = 'full') {
    if (this.running) return;
    this.running = true;
    this.lastHow = how;
    this.pagingNote = null;
    this.stopRequested = false;
    clearVisits();
    this.set({ ...Scanner.blank() });
    // Set once the queue is saved: from then on, Pause keeps what's read.
    let queued = false;
    // Tell the extension this scan is alive. If the tab closes or the extension
    // reloads, the heartbeat stops and the popup offers Continue instead of "Scanning…".
    const beat = () => void send({ type: 'scan:alive' }).catch(() => {});
    beat();
    const heartbeat = setInterval(beat, TIMING.heartbeatMs);
    try {
      // Continue: a paused scan from this Daraz country carries on where it got to.
      const resume = how === 'resume' ? await send<ResumeState | null>({ type: 'scan:resumeState' }) : null;
      const mode: ScanMode = how === 'resume' ? 'full' : how;

      let queue: string[];
      let start = 0;
      let previews = new Map<string, OrderPreview[]>();
      const seen = new Set<string>();
      if (how === 'resume' && (!resume || resume.region !== this.region.id)) {
        // Nothing to continue here: say so, rather than quietly starting a new scan.
        this.hideFrame();
        this.set({
          phase: 'stopped',
          endNote: resume ? `That paused scan is for another Daraz country. Open its My Orders page to continue it.` : 'There is no paused scan to continue. Start a new scan from the extension.'
        });
        return;
      }
      if (resume) {
        queue = resume.orderQueue;
        start = Math.min(resume.position, queue.length);
        // The photos saved when the scan started, so each order shows while its page opens, as before the pause.
        previews = new Map(Object.entries(resume.previews ?? {}));
        queued = true;
        await send({ type: 'scan:resumed' });
        const ticks: Tick[] = queue.map((orderNo, i) => {
          const r = resume.read[i];
          return r ? { orderNo: r.orderNo, paid: r.paid, month: r.month } : { orderNo, paid: null, month: null };
        });
        resume.read.forEach((r) => r && seen.add(r.orderNo));
        const readItems = resume.items.slice().sort((a, b) => (a.listPos ?? 0) - (b.listPos ?? 0));
        this.set({ scanMode: resume.mode, phase: 'reading', total: queue.length, ticks, index: start, readItems, etaMs: (queue.length - start) * EST_MS_PER_ORDER });
        this.log(`Continuing from order ${start + 1} of ${queue.length}`);
      } else {
        // Update: refresh the latest report, if it's from this Daraz country.
        // Otherwise (or for Full rescan) read everything into a new report.
        const base = await send<ScanBase>({ type: 'scan:base' });
        const updating = mode === 'update' && base.reportId && base.region === this.region.id ? base.reportId : null;
        this.set({ scanMode: updating ? 'update' : 'full' });

        const { ids: listIds, complete, testPage } = await this.collectOrderList(updating, !!updating && base.listComplete);
        // Testing (ONLY_LIST_PAGE): read just that page's orders; the whole list still sets their positions.
        queue = testPage ?? listIds;
        if (updating) {
          // Only new orders, and ones that could still change.
          const { known } = await send<KnownOrders>({ type: 'scan:known', orderNos: listIds, reportId: updating });
          const candidates = queue;
          queue = candidates.filter((id) => needsRead(known[id], RECENT_DAYS));
          this.set({ upToDate: candidates.length - queue.length });
        }
        // Photos and names from the list's data, so each order shows while its page opens.
        previews = new Map(queue.map((id) => [id, productsFromPayloads(id).map((p) => ({ name: p.name, imageUrl: safeImageUrl(p.imageUrl) }))]));
        // Saved with the queue: Continue doesn't re-read the order list, so it needs them from here.
        const saved = Object.fromEntries([...previews].filter(([, p]) => p.length));
        await send({ type: 'scan:setQueue', orderQueue: queue, listOrder: listIds, mode: updating ? 'update' : 'full', baseReportId: updating, region: this.region.id, listComplete: complete, previews: saved });
        queued = true;
        const estimate = queue.length * EST_MS_PER_ORDER;
        this.log(
          updating
            ? queue.length
              ? `${plural(queue.length, 'new or changed order')} to read, ${durationText(estimate)}; the rest are up to date`
              : 'Everything is already up to date'
            : `Order list done: ${queue.length} orders to read, ${durationText(estimate)}`
        );

        const ticks: Tick[] = queue.map((orderNo) => ({ orderNo, paid: null, month: null }));
        this.set({ phase: queue.length ? 'reading' : 'prep', total: queue.length, ticks, index: start, etaMs: estimate });
      }

      const began = Date.now();
      for (let i = start; i < queue.length; i++) {
        this.checkStop();
        // 1. Opening: the card clears while the page loads.
        const preview = previews.get(queue[i]);
        this.set({ index: i, current: null, preview: preview?.length ? preview : null });
        this.log(`Opening order ${i + 1}'s detail page`);
        const parsed = { ...(await this.readWithRetry(queue[i], i)), region: this.region.id };
        // Two list entries can lead to the same order page: count it once.
        const dup = seen.has(parsed.orderNo);
        seen.add(parsed.orderNo);
        const { items } = await send<SavedOrder>({ type: 'scan:saveOrder', parsed, position: i + 1, requestedNo: queue[i] });
        if (dup) {
          this.log(`Order ${i + 1} is the same as one already read; counted once`);
          const ticksNow = this.view.ticks.slice();
          ticksNow[i] = { orderNo: parsed.orderNo, paid: 0, month: Number(parsed.placedAt.slice(5, 7)) - 1 };
          this.set({ ticks: ticksNow });
          if (i < queue.length - 1) await gap();
          continue;
        }
        const kept = items.filter((x) => isCounted(x.status));
        const paid = kept.reduce((a, x) => a + x.paid, 0);
        const ticksNow = this.view.ticks.slice();
        ticksNow[i] = { orderNo: parsed.orderNo, paid, month: Number(parsed.placedAt.slice(5, 7)) - 1 };
        const perOrder = (Date.now() - began) / (i - start + 1);
        // 2. Scanning: the order shows on the card under the scan line.
        this.set({
          phase: 'reading',
          current: { placedAt: parsed.placedAt, items, counted: kept.length, deliveryFee: kept.reduce((a, x) => a + x.deliveryShare, 0), voucher: kept.reduce((a, x) => a + x.voucherShare, 0), paid },
          etaMs: perOrder * (queue.length - i - 1)
        });
        this.log(`Scanning order ${i + 1}`);
        await sleep(TIMING.scanShowMs);
        this.checkStop();
        // 3. Printed: its lines go onto the receipt and its bar fills in.
        this.set({ readItems: [...this.view.readItems, ...kept], ticks: ticksNow });
        if (i < queue.length - 1) await sleep(Math.max(0, READ_GAP.min - TIMING.scanShowMs + Math.random() * (READ_GAP.max - READ_GAP.min)));
        this.checkStop();
      }

      await send({ type: 'scan:finish' });
      const { items: report } = await send<ReportData>({ type: 'report:get' });
      this.hideFrame();
      this.set({ phase: 'done', report, need: null, diagnostic: this.pagingNote });
    } catch (err) {
      if (err instanceof StopError) {
        this.hideFrame();
        openInFrame(this.frame, 'about:blank');
        if (queued) {
          // Paused: keep what's read and where it got to; Continue carries on.
          await send({ type: 'scan:pause' }).catch(() => {});
          this.set({ phase: 'paused', need: null });
        } else {
          // Cancelled while finding orders: nothing read yet, nothing to keep.
          this.set({ phase: 'stopped', need: null });
        }
        return;
      }
      if (err instanceof BlockedUrlError) {
        // The guard refused something: stop, and say exactly what.
        this.hideFrame();
        this.set({ phase: 'needs', need: { kind: 'blocked', orderIndex: this.view.index }, diagnostic: err.message });
        return;
      }
      const kind: NeedKind = err instanceof BlockError ? err.kind : 'network';
      this.hideFrame();
      this.set({ phase: 'needs', need: { kind, orderIndex: this.view.index } });
      if (!(err instanceof BlockError) && !(err instanceof LoadError)) {
        console.error('[Daraz Expense Tracker]', err);
        this.set({ diagnostic: String((err as Error)?.stack || err) });
      }
    } finally {
      clearInterval(heartbeat);
      this.hasQueue = queued;
      this.running = false;
      void send({ type: 'scan:ended' }).catch(() => {});
    }
  }

  /** A failed page waits on "Retry order N" instead of skipping the order. */
  private async readWithRetry(orderNo: string, index: number) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.loadDetail(orderNo);
      } catch (err) {
        if (err instanceof BlockError || err instanceof StopError) throw err;
        if (attempt === 0) {
          await sleep(TIMING.retryAfter);
          continue;
        }
        this.set({ phase: 'needs', need: { kind: 'network', orderIndex: index } });
        await new Promise<void>((r) => (this.retryResolve = r));
        this.retryResolve = null;
        this.checkStop();
        this.set({ phase: 'reading', need: null });
      }
    }
  }
}

/** Scrolls the page and its biggest scrolling box to the bottom. */
function scrollToEnd(doc: Document) {
  const win = doc.defaultView!;
  win.scrollTo(0, doc.documentElement.scrollHeight);
  let biggest: Element | null = null;
  let size = 0;
  for (const el of Array.from(doc.querySelectorAll('div, main, section, ul'))) {
    if (el.scrollHeight > el.clientHeight + 50 && el.clientHeight > 200) {
      const st = win.getComputedStyle(el).overflowY;
      if ((st === 'auto' || st === 'scroll') && el.scrollHeight > size) {
        biggest = el;
        size = el.scrollHeight;
      }
    }
  }
  biggest?.scrollTo(0, biggest.scrollHeight);
  win.dispatchEvent(new Event('scroll'));
}

/** "…/p/abc123.jpg_200x200q80.jpg_.webp" → "abc123", to match one photo across sizes. */
function photoKey(url: string): string {
  const last = (url.split('?')[0].split('/').pop() || '').toLowerCase();
  const m = /^(.+?)\.(?:jpe?g|png|webp|gif)/.exec(last);
  return m ? m[1] : last;
}

const norm = (t: string) => t.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Sorts a list page's order numbers into the order the cards appear on
 * screen. The cards show no order numbers, so each order's products (from
 * Daraz's data) are matched to the cards by photo or name; the first card
 * that matches gives the order its place. Unmatched orders keep their place
 * after the matched ones.
 */
export function orderByPage(ids: string[], doc: Document): string[] {
  if (ids.length < 2 || !doc.body) return ids;
  const marks: { kind: 'photo' | 'text'; value: string }[] = [];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 1) {
      const el = n as Element;
      if (el.tagName === 'IMG') {
        const src = el.getAttribute('src') || el.getAttribute('data-src') || '';
        if (src && !src.startsWith('data:')) marks.push({ kind: 'photo', value: photoKey(src) });
      }
    } else {
      const t = norm(n.textContent || '');
      if (t.length >= 8) marks.push({ kind: 'text', value: t });
    }
  }

  // Where each order's products appear: by photo when possible (one per card),
  // else by name.
  const candidates = (id: string): number[] => {
    const byPhoto: number[] = [];
    const byName: number[] = [];
    for (const p of productsFromPayloads(id)) {
      const key = p.imageUrl ? photoKey(p.imageUrl) : '';
      const name = norm(p.name).slice(0, 40);
      marks.forEach((m, i) => {
        if (m.kind === 'photo' && key && m.value === key) byPhoto.push(i);
        else if (m.kind === 'text' && name.length >= 8 && (m.value.startsWith(name) || (m.value.length >= 15 && name.startsWith(m.value)))) byName.push(i);
      });
    }
    return (byPhoto.length ? byPhoto : byName).sort((x, y) => x - y);
  };

  // Each order claims its own card, so a product bought twice lands on both
  // of its cards rather than the first one twice.
  const pending = ids.map((id, i) => ({ id, i, cands: candidates(id), at: Infinity }));
  if (pending.every((r) => !r.cands.length)) return ids;
  const claimed = new Set<number>();
  const open = pending.filter((r) => r.cands.length);
  while (open.length) {
    let pick = -1;
    let pickAt = Infinity;
    open.forEach((r, k) => {
      const at = r.cands.find((c) => !claimed.has(c));
      if (at != null && at < pickAt) {
        pick = k;
        pickAt = at;
      }
    });
    if (pick < 0) break;
    const r = open.splice(pick, 1)[0];
    r.at = pickAt;
    claimed.add(pickAt);
  }
  return pending.sort((a, b) => (a.at === b.at ? a.i - b.i : a.at - b.at)).map((r) => r.id);
}
