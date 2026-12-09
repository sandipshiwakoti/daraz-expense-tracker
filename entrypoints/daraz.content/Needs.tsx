import { Icon } from '@/components/Icon';
import type { StateKind } from '@/lib/assets';
import { darazUrls, DEFAULT_REGION, regionOfUrl } from '@/lib/regions';
import type { ScanView, Scanner } from '@/lib/daraz/scanner';
import { plural } from '@/lib/format';
import { Diagnostic } from './Diagnostic';

export function Needs({ v, scanner, onClose }: { v: ScanView; scanner: Scanner; onClose: () => void }) {
  const n = v.need!.orderIndex + 1;
  const readOrders = v.ticks.filter((t) => t.paid != null).length;
  const copy: Record<string, { icon: StateKind; title: string; body: string; action: string; run: () => void }> = {
    captcha: {
      icon: 'captcha',
      title: "Daraz wants to check it's you",
      body: `The page is unblurred so you can complete the check. The scan continues from order ${n}.`,
      action: 'Show the check',
      run: () => scanner.reveal()
    },
    login: {
      icon: 'login',
      title: 'Sign in to Daraz to continue',
      body: readOrders ? `Your Daraz session ended. The ${plural(readOrders, 'order')} already read ${readOrders === 1 ? 'is' : 'are'} saved.` : 'Daraz needs you to sign in before your orders can be read.',
      action: 'Open Daraz sign in',
      run: () => (location.href = darazUrls(regionOfUrl(location.href) ?? DEFAULT_REGION).loginUrl)
    },
    network: v.total
      ? { icon: 'network', title: `Order ${n} didn't load`, body: "Check your connection, then retry. It isn't in your total until it loads.", action: `Retry order ${n}`, run: () => scanner.retry() }
      : { icon: 'network', title: "Your order list didn't load", body: 'Check your connection, then retry.', action: 'Retry', run: () => scanner.retry() },
    blocked: {
      icon: 'blocked',
      title: `Order ${n} couldn't be read`,
      body: 'Daraz stopped this page from opening inside the scan. Orders already read are saved.',
      action: 'Close',
      run: onClose
    }
  };
  const c = copy[v.need!.kind];
  return (
    <div className="body needs" role="alert">
      <Icon name={`state-${c.icon}`} size={56} />
      <h1 className="h-needs">{c.title}</h1>
      <p className="needs-body">{c.body}</p>
      <div className="actions">
        <button className="btn primary" onClick={c.run}>{c.action}</button>
        {v.need!.kind !== 'blocked' && <button className="btn link" onClick={onClose}>Close</button>}
      </div>
      {v.diagnostic && <Diagnostic text={v.diagnostic} />}
    </div>
  );
}
