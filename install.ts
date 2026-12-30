import { useEffect, useState } from 'react';

/* "Add to home screen". Android browsers offer it through an event that comes early and only once; iPhone has no such event. */
let offer: any = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(f => f());
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; tell(); });
window.addEventListener('appinstalled', () => { offer = null; tell(); });

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 'ask' = the browser can add it now, 'ios' = the person does it from the share menu, null = nothing to offer */
export const useInstall = (): { way: 'ask' | 'ios' | null; ask: () => Promise<void> } => {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw(n => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return {
    way: standalone() ? null : offer ? 'ask' : isIOS() ? 'ios' : null,
    ask: async () => { const e = offer; offer = null; if (e) { try { await e.prompt(); } catch { /* closed */ } } tell(); },
  };
};
