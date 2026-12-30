import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

/*
  Bottom bar in the "liquid glass" style.
  The look and motion follow LiquidBottomTabs from https://github.com/Kyant0/AndroidLiquidGlass
  (Copyright Kyant, Apache License 2.0), rewritten for the web:
  - Chrome, Edge, Samsung Internet and Android web views bend the page behind the edges of the glass (SVG displacement).
  - Safari on iPhone and iPad cannot do that, so it gets the same bar with blur, tint and rim light only.
  - Tap a tab, or slide a finger along the bar and let go on the one you want.
*/

export interface GlassTab { id: string; label: string; icon: React.ReactNode; badge?: number }

interface Props {
  tabs: GlassTab[];
  active: string;
  onSelect: (id: string) => void;
  label: string;
  hidden?: boolean;
}

const PAD = 5;             // gap between the edge of the bar and the bubble
const PRESSED = 1.3;       // how much the bubble grows under a finger
const EDGE = 22;           // width of the bending edge of the bar
const BUBBLE_EDGE = 13;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

class Spring {
  v = 0; target: number;
  constructor(public x: number, private k: number, private z: number, private eps = 0.001) { this.target = x; }
  step(dt: number) {
    const a = -this.k * (this.x - this.target) - 2 * this.z * Math.sqrt(this.k) * this.v;
    this.v += a * dt; this.x += this.v * dt;
  }
  get done() { return Math.abs(this.x - this.target) < this.eps && Math.abs(this.v) < this.eps * 20; }
  jump(x = this.target) { this.x = this.target = x; this.v = 0; }
}

/** Only Chromium draws an SVG filter inside backdrop-filter. Very small devices skip it to stay smooth. */
const canRefract = () => {
  const chrome = /Chrome\/(\d+)/.exec(navigator.userAgent);
  const memory = (navigator as any).deviceMemory;
  return !!chrome && +chrome[1] >= 110 && !(memory && memory < 3)
    && !window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
};

/** Displacement map of a capsule: pixels near the rim look at the page further inside, like the edge of a lens. */
const lensMap = (w: number, h: number, edge: number): string => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g || !w || !h) return '';
  const img = g.createImageData(w, h);
  const r = Math.min(w, h) / 2, hw = w / 2, hh = h / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw, py = y + 0.5 - hh;
      const qx = Math.max(Math.abs(px) - (hw - r), 0) * Math.sign(px), qy = Math.max(Math.abs(py) - (hh - r), 0) * Math.sign(py);
      const len = Math.hypot(qx, qy) || 1;
      const inside = r - len; // distance to the rim
      const t = clamp(1 - inside / edge, 0, 1);
      const d = 1 - Math.sqrt(1 - t * t);
      const i = (y * w + x) * 4;
      img.data[i] = Math.round(127.5 - (qx / len) * d * 127.5);
      img.data[i + 1] = Math.round(127.5 - (qy / len) * d * 127.5);
      img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
};

const TabFace: React.FC<{ t: GlassTab }> = ({ t }) => (
  <>
    <span className="lg-icon">{t.icon}{!!t.badge && <b className="lg-badge">{t.badge > 99 ? '99+' : t.badge}</b>}</span>
    <span className="lg-label">{t.label}</span>
  </>
);

const GlassTabBar: React.FC<Props> = ({ tabs, active, onSelect, label, hidden }) => {
  const id = useId().replace(/[^\w-]/g, '');
  const shell = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
  const bend = useRef<(SVGFEDisplacementMapElement | null)[]>([]);
  const [refract] = useState(canRefract);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [typing, setTyping] = useState(false);
  const n = tabs.length;
  const index = Math.max(0, tabs.findIndex(t => t.id === active));

  const s = useRef<{ at: Spring; press: Spring; sx: Spring; sy: Spring; speed: Spring; pull: Spring; raf: number; last: number; held: boolean } | null>(null);
  if (!s.current) {
    s.current = {
      at: new Spring(index, 700, 1), press: new Spring(0, 700, 1), sx: new Spring(1, 260, 0.6), sy: new Spring(1, 260, 0.7),
      speed: new Spring(0, 300, 0.6, 0.01), pull: new Spring(0, 300, 1, 0.05), raf: 0, last: 0, held: false,
    };
  }
  const live = useRef({ index, n, tabs, onSelect });
  live.current = { index, n, tabs, onSelect };

  const paint = useCallback(() => {
    const el = shell.current, st = s.current!;
    if (!el || !bubble.current || !copy.current || !row.current) return;
    const w = el.offsetWidth - 2 * PAD, count = live.current.n, tw = w / count;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const x = (rtl ? count - 1 - st.at.x : st.at.x) * tw;
    const p = clamp(st.press.x, 0, 1);
    const fast = clamp(Math.abs(st.speed.x) * 0.035, 0, 0.18);
    const sx = st.sx.x / (1 - fast), sy = st.sy.x * (1 - fast * 0.5);
    const pull = 4 * Math.sign(st.pull.x) * (1 - (1 - clamp(Math.abs(st.pull.x) / (w || 1), 0, 1)) ** 2);
    el.style.transform = p || pull ? `translate3d(${pull}px,0,0) scale(${1 + (10 / (w || 1)) * p})` : '';
    bubble.current.style.transform = `translate3d(${x}px,0,0) scale(${sx},${sy})`;
    bubble.current.style.setProperty('--p', p.toFixed(3));
    copy.current.style.transform = `translate3d(${-x}px,0,0)`;
    if (glow.current) { glow.current.style.transform = `translate3d(${x + tw / 2}px,0,0)`; glow.current.style.opacity = p.toFixed(3); }
    // The bubble shows its own copy of the icons, so the ones below it are cut out
    const half = (tw * sx) / 2 - 3, mid = x + tw / 2;
    const hole = `linear-gradient(90deg,#000 ${mid - half}px,transparent ${mid - half}px,transparent ${mid + half}px,#000 ${mid + half}px)`;
    row.current.style.maskImage = hole;
    row.current.style.setProperty('-webkit-mask-image', hole);
    bend.current.forEach((f, i) => f?.setAttribute('scale', String(2 * BUBBLE_EDGE * p * (1 + (i - 1) * 0.16))));
  }, []);

  const run = useCallback(() => {
    const st = s.current!;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      st.at.jump(); st.press.jump(0); st.sx.jump(1); st.sy.jump(1); st.speed.jump(0); st.pull.jump(0); paint();
      return;
    }
    if (st.raf) return;
    st.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.034, (now - st.last) / 1000) || 0.016;
      st.last = now;
      // Like the original: the bubble swells while it travels and settles once it arrives
      if (!st.held && Math.abs(st.at.x - st.at.target) < 0.03) { st.press.target = 0; st.sx.target = 1; st.sy.target = 1; }
      st.speed.target = st.at.v;
      const all = [st.at, st.press, st.sx, st.sy, st.speed, st.pull];
      const steps = Math.ceil(dt / 0.004);
      for (let i = 0; i < steps; i++) all.forEach(q => q.step(dt / steps));
      const done = !st.held && all.every(q => q.done);
      if (done) all.forEach(q => q.jump());
      paint();
      st.raf = done ? 0 : requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  }, [paint]);

  const swell = () => { const st = s.current!; st.press.target = 1; st.sx.target = PRESSED; st.sy.target = PRESSED; };
  const moveTo = useCallback((i: number) => {
    const st = s.current!;
    if (Math.abs(st.at.target - i) > 0.001) swell();
    st.at.target = i;
    run();
  }, [run]);

  useEffect(() => { moveTo(index); }, [index, n, moveTo]);
  useEffect(() => () => { if (s.current) { cancelAnimationFrame(s.current.raf); s.current.raf = 0; } }, []);

  useLayoutEffect(() => {
    const el = shell.current;
    if (!el) return;
    const measure = () => { setSize({ w: el.offsetWidth, h: el.offsetHeight }); paint(); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [paint, n]);

  // The bar steps aside while the keyboard is open
  // Out of the way while the on-screen keyboard is up. Judged by the room left on screen, because Android keeps
  // the field focused after the keyboard is put away, and tablets with a real keyboard should keep the bar.
  useEffect(() => {
    const vv = window.visualViewport;
    let width = 0, full = 0;
    const isField = (e: Element | null) => !!e && (e.matches('textarea, select, [contenteditable=true]')
      || (e instanceof HTMLInputElement && !/^(checkbox|radio|file|button|submit|range)$/.test(e.type)));
    const check = () => {
      if (window.innerWidth !== width) { width = window.innerWidth; full = 0; }
      const left = vv ? vv.height * vv.scale : window.innerHeight;
      full = Math.max(full, window.innerHeight, left);
      setTyping(full - left > 140 && isField(document.activeElement));
    };
    check();
    const target: EventTarget = vv || window;
    target.addEventListener('resize', check);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', check);
    return () => { target.removeEventListener('resize', check); document.removeEventListener('focusin', check); document.removeEventListener('focusout', check); };
  }, []);

  /* ---------- tap or slide ---------- */
  const drag = useRef<{ id: number; x: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);

  const choose = (i: number) => {
    const t = live.current.tabs[i];
    if (!t) return;
    moveTo(i);
    live.current.onSelect(t.id);
    // If the page kept its tab, the bubble goes back to it
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!s.current!.held) moveTo(live.current.index); }));
  };
  const tabAt = (clientX: number) => {
    const el = shell.current!, r = el.getBoundingClientRect(), tw = (r.width - 2 * PAD) / n;
    const f = (clientX - r.left - PAD) / tw - 0.5;
    return clamp(getComputedStyle(el).direction === 'rtl' ? n - 1 - f : f, 0, n - 1);
  };
  const down = (e: React.PointerEvent) => {
    if (e.button || !e.isPrimary) return;
    drag.current = { id: e.pointerId, x: e.clientX, moved: false };
    skipClick.current = false;
    s.current!.held = true;
    swell();
    s.current!.at.target = Math.round(tabAt(e.clientX));
    run();
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 8) return;
      d.moved = true;
      try { shell.current!.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
    s.current!.at.target = tabAt(e.clientX);
    s.current!.pull.target = dx; s.current!.pull.x = dx;
  };
  const up = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    s.current!.held = false;
    s.current!.pull.target = 0;
    if (cancelled) moveTo(live.current.index);
    else if (d.moved) { skipClick.current = true; choose(Math.round(s.current!.at.target)); }
    run();
  };

  const barMap = React.useMemo(() => (refract && size.w ? lensMap(size.w, size.h, EDGE) : ''), [refract, size.w, size.h]);
  const bw = Math.round((size.w - 2 * PAD) / n), bh = size.h - 2 * PAD;
  const bubbleMap = React.useMemo(() => (refract && size.w ? lensMap(bw, bh, BUBBLE_EDGE) : ''), [refract, size.w, bw, bh]);
  const off = hidden || typing;

  return (
    <nav className="lg-bar" data-off={off || undefined} aria-label={label} aria-hidden={off || undefined} inert={off || undefined}>
      <div ref={shell} className="lg-shell" data-wide={n > 5 || undefined}
        onPointerDown={down} onPointerMove={move} onPointerUp={e => up(e)} onPointerCancel={e => up(e, true)}>
        <span className="lg-glass" style={barMap ? { backdropFilter: `blur(5px) saturate(1.6) url(#${id}bar)` } : undefined} />
        <span className="lg-glow-clip"><span ref={glow} className="lg-glow" /></span>
        <div ref={row} className="lg-row">
          {tabs.map((t, i) => (
            <button key={t.id} type="button" className="lg-tab" aria-current={t.id === active ? 'page' : undefined}
              onClick={() => { if (skipClick.current) { skipClick.current = false; return; } choose(i); }}>
              <TabFace t={t} />
            </button>
          ))}
        </div>
        <span ref={bubble} className="lg-bubble" style={{ width: `calc((100% - ${2 * PAD}px) / ${n})` }} aria-hidden="true">
          <span className="lg-bubble-glass" style={bubbleMap ? { backdropFilter: `url(#${id}bubble)` } : undefined} />
          <span className="lg-bubble-in">
            <span ref={copy} className="lg-copy" style={{ width: size.w ? size.w - 2 * PAD : undefined }}>
              {tabs.map(t => <span key={t.id} className="lg-tab"><TabFace t={t} /></span>)}
            </span>
          </span>
          <span className="lg-bubble-rim" />
        </span>
      </div>
      {barMap && (
        <svg className="lg-defs" aria-hidden="true">
          <filter id={`${id}bar`} x="0" y="0" width={size.w} height={size.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={barMap} x="0" y="0" width={size.w} height={size.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={2 * EDGE} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={`${id}bubble`} x="0" y="0" width={bw} height={bh} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={bubbleMap} x="0" y="0" width={bw} height={bh} preserveAspectRatio="none" result="map" />
            {/* Red, green and blue bend by slightly different amounts, which gives the coloured fringe */}
            {[0, 1, 2].map(i => (
              <React.Fragment key={i}>
                <feDisplacementMap ref={el => { bend.current[i] = el; }} in="SourceGraphic" in2="map" scale={0} xChannelSelector="R" yChannelSelector="G" result={`d${i}`} />
                <feColorMatrix in={`d${i}`} type="matrix" values={[0, 1, 2].map(r => (r === i ? [0, 1, 2].map(k => (k === i ? 1 : 0)).join(' ') + ' 0 0' : '0 0 0 0 0')).join(' ') + ' 0 0 0 1 0'} result={`c${i}`} />
              </React.Fragment>
            ))}
            <feBlend in="c0" in2="c1" mode="screen" result="m" />
            <feBlend in="m" in2="c2" mode="screen" />
          </filter>
        </svg>
      )}
    </nav>
  );
};

export default GlassTabBar;
