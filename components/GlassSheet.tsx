import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface Props { open: boolean; onClose: () => void; title: string; closeLabel: string; children: React.ReactNode }

/** Panel that slides up from the bottom. Closes with the X, Escape, a tap outside, or a pull downwards. */
const GlassSheet: React.FC<Props> = ({ open, onClose, title, closeLabel, children }) => {
  const box = useRef<HTMLDivElement>(null);
  const pull = useRef<{ y: number; dy: number } | null>(null);
  const [shown, setShown] = useState(open);
  const closeRef = useRef(onClose); closeRef.current = onClose;

  useEffect(() => {
    if (open) { setShown(true); return; }
    const t = setTimeout(() => setShown(false), 220);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focus = setTimeout(() => box.current?.focus({ preventScroll: true }), 30);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); }
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select')];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1], now = document.activeElement;
      if (e.shiftKey && (now === first || now === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    // Android back button closes the sheet (Chromium only, does nothing elsewhere)
    let watcher: any;
    try { const Watcher = (window as any).CloseWatcher; if (Watcher) { watcher = new Watcher(); watcher.onclose = () => closeRef.current(); } } catch { /* not allowed right now */ }
    return () => {
      watcher?.destroy?.();
      clearTimeout(focus);
      document.body.style.overflow = scroll;
      document.removeEventListener('keydown', key, true);
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open && !shown) return null;

  const start = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pull.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!pull.current || !box.current) return;
    pull.current.dy = Math.max(0, e.clientY - pull.current.y);
    box.current.style.transition = 'none';
    box.current.style.transform = `translateY(${pull.current.dy}px)`;
  };
  const end = () => {
    const d = pull.current;
    pull.current = null;
    if (!d || !box.current) return;
    box.current.style.transition = '';
    box.current.style.transform = '';
    if (d.dy > 80) closeRef.current();
  };

  return (
    <div className="gs-back" data-open={open || undefined} onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="gs-box" onClick={e => e.stopPropagation()}>
        <div className="gs-head" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          <span className="gs-grip" aria-hidden="true" />
          <p className="gs-title">{title}</p>
          <button type="button" onClick={onClose} className="gs-x" aria-label={closeLabel}><X size={20} /></button>
        </div>
        <div className="gs-body">{children}</div>
      </div>
    </div>
  );
};

export default GlassSheet;
