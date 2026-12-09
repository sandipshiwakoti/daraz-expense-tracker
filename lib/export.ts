import { moneyRegion } from './money';
import { toCsv } from './report';
import type { Period, Range } from './report';
import type { Item } from './types';
import { toXlsx } from './xlsx';

export interface ExportFilter {
  period: Period;
  custom: Range;
  query: string;
  /** Which report (defaults to the latest). */
  reportId?: string;
}

const fileBase = (f: ExportFilter) =>
  `daraz-spend-${f.period === 'custom' ? `${f.custom.from || 'start'}-to-${f.custom.to || 'today'}` : f.period}`;

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportCsv(items: Item[], f: ExportFilter) {
  download(new Blob(['﻿' + toCsv(items)], { type: 'text/csv;charset=utf-8' }), `${fileBase(f)}.csv`);
}

export function exportXlsx(items: Item[], f: ExportFilter) {
  const cur = moneyRegion().currency.code;
  const r = (p: number) => Math.round(p) / 100;
  const rows: (string | number)[][] = [
    ['Date', 'Order', 'Product', 'Variant', 'Quantity', `Unit price (${cur})`, `Delivery share (${cur})`, `Voucher share (${cur})`, `You paid (${cur})`]
  ];
  for (const x of items) rows.push([x.placedAt, x.orderNo, x.name, x.variant, x.qty, r(x.unitPrice), r(x.deliveryShare), r(x.voucherShare), r(x.paid)]);
  const sum = (k: (x: Item) => number) => r(items.reduce((a, x) => a + k(x), 0));
  rows.push(['Total', '', '', '', items.reduce((a, x) => a + x.qty, 0), '', sum((x) => x.deliveryShare), sum((x) => x.voucherShare), sum((x) => x.paid)]);
  download(toXlsx(rows, 'Daraz spend', [12, 18, 48, 24, 9, 14, 16, 16, 14]), `${fileBase(f)}.xlsx`);
}

/** Opens a print-ready report; Chrome's print dialog saves it as PDF. */
export function exportPdf(f: ExportFilter) {
  const q = new URLSearchParams({ period: f.period, from: f.custom.from, to: f.custom.to, q: f.query, rid: f.reportId ?? '' });
  chrome.tabs.create({ url: chrome.runtime.getURL(`/print.html?${q}` as never) });
}
