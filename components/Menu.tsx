import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Closes something when the user clicks outside `ref` or presses Escape. */
export function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);
  return ref;
}

/** An icon button that opens a small menu of actions. */
export function Menu({
  label,
  title,
  icon,
  disabled = false,
  compact = false,
  children
}: {
  label: string;
  title: string;
  icon: ReactNode;
  disabled?: boolean;
  /** A smaller button that shows the label beside the icon, for card headers. */
  compact?: boolean;
  /** Menu items; wrap each action in `pick` so the menu closes after it. */
  children: (pick: (fn: () => void) => () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, [open, ref]);

  const pick = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  return (
    <div className="menu-wrap" ref={ref}>
      <button
        className={compact ? 'icon-btn labeled' : 'icon-btn'}
        aria-label={compact ? undefined : label}
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        {icon}
        {compact && <span>{label}</span>}
      </button>
      {open && (
        <div className="menu" role="menu" aria-label={label}>
          {children(pick)}
        </div>
      )}
    </div>
  );
}
