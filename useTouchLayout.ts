import { useEffect, useState } from 'react';

const QUERY = '(max-width: 1023px), (pointer: coarse)';

/** True on phones and tablets (also a tablet held sideways): the app then uses the bottom bar. */
export const useTouchLayout = (): boolean => {
  const [touch, setTouch] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const m = window.matchMedia(QUERY);
    const on = () => setTouch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return touch;
};

/** True when the screen is at least `px` wide. */
export const useWide = (px: number): boolean => {
  const q = `(min-width: ${px}px)`;
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [q]);
  return wide;
};
