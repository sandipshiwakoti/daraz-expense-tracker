/**
 * The few places Chrome/Edge and Firefox differ. Chrome and Edge show the
 * report in the side panel (chrome.sidePanel); Firefox shows it in the
 * sidebar (browser.sidebarAction), which it only opens directly from a click.
 */

type SidePanel = { open(o: { windowId: number }): Promise<void> };
type SidebarAction = { open(): Promise<void> };

const sidePanel = () => (chrome as unknown as { sidePanel?: SidePanel }).sidePanel;
const sidebarAction = () => (globalThis as unknown as { browser?: { sidebarAction?: SidebarAction } }).browser?.sidebarAction;

/**
 * Opens the full report next to the page. In Firefox, call this first thing in
 * a click handler (before any await), or Firefox refuses.
 */
export function openReportPanel(windowId?: number): Promise<void> {
  const firefox = sidebarAction();
  if (firefox) return firefox.open();
  const chromePanel = sidePanel();
  if (!chromePanel) return Promise.reject(new Error('No side panel in this browser'));
  if (windowId != null) return chromePanel.open({ windowId });
  return chrome.windows.getCurrent().then((w) => chromePanel.open({ windowId: w.id! }));
}
