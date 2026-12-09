/**
 * Graphics ship as SVG files in public/icons and public/flags; components
 * show them by name. chrome.runtime.getURL works both on extension pages
 * and in the scan modal on Daraz's page (the files are web-accessible there).
 */
import type { RegionId } from './regions';

export type StateKind = 'empty' | 'captcha' | 'login' | 'network' | 'blocked';

export type IconName =
  | 'mark'
  | 'mark-hero'
  | 'download'
  | 'more'
  | 'list'
  | 'receipt'
  | 'box'
  | 'receipt-edge'
  | `state-${StateKind}`;

export const iconUrl = (name: IconName) => chrome.runtime.getURL(`/icons/${name}.svg` as never);
export const flagUrl = (region: RegionId) => chrome.runtime.getURL(`/flags/${region}.svg` as never);

/** The bundled fonts (public/fonts), as named in assets/tokens.css. */
export const FONTS = [
  { family: 'DET Figtree', file: 'Figtree.woff2', weight: '300 900' },
  { family: 'DET Unbounded', file: 'Unbounded.woff2', weight: '200 900' },
  { family: 'DET Bricolage', file: 'Bricolage-Grotesque.woff2', weight: '200 800' }
] as const;

/** @font-face rules for the bundled fonts, with their extension addresses. */
export const fontFaceCss = () =>
  FONTS.map(
    (f) => `@font-face{font-family:'${f.family}';src:url('${chrome.runtime.getURL(`/fonts/${f.file}` as never)}') format('woff2');font-weight:${f.weight};font-display:swap}`
  ).join('\n');

/** Folders the scan modal loads graphics from on Daraz's page. */
export const ASSET_FOLDERS = ['fonts/*', 'icons/*', 'flags/*'];
