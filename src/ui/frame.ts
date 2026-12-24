import '@fontsource/fredoka/latin-600.css';
import '@fontsource/lobster/latin-400.css';
import '../styles/frame.css';
import logoUrl from '/assets/frame/logo.png?url';
import { STR } from '../strings';
import { hud } from './hud';
import { computeLayout, isSidewaysPhone } from './layout';

const ARROWS = {
  duck: 'M-40 -20 L0 20 L40 -20',
  sprint: 'M-44.8 -40 L-4.8 0 L-44.8 40 M4.8 -40 L44.8 0 L4.8 40',
  jump: 'M-40 20 L0 -20 L40 20',
} as const;

const ICONS = {
  sound:
    '<path d="M9 15h8l11-9v28l-11-9H9z" fill="currentColor"/><path d="M33 12a11 11 0 0 1 0 16M38 6a19 19 0 0 1 0 28" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" class="waves"/><path d="M33 13l13 14M46 13L33 27" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" class="mute"/>',
  pause: '<rect x="15" y="6" width="9" height="28" rx="3" fill="currentColor"/><rect x="30" y="6" width="9" height="28" rx="3" fill="currentColor"/>',
  play: '<path d="M18 6l22 14-22 14z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>',
  options:
    '<g fill="currentColor"><rect x="9" y="7.5" width="36" height="3.4" rx="1.7"/><circle cx="34" cy="9.2" r="5.4"/><rect x="9" y="18.3" width="36" height="3.4" rx="1.7"/><circle cx="19" cy="20" r="5.4"/><rect x="9" y="29.1" width="36" height="3.4" rx="1.7"/><circle cx="30" cy="30.8" r="5.4"/></g>',
} as const;

function icon(name: keyof typeof ICONS): string {
  return `<svg viewBox="0 0 54 40" aria-hidden="true">${ICONS[name]}</svg>`;
}

export interface Frame {
  /** The whole frame: leather, displays, view and buttons. */
  root: HTMLElement;
  /** Screen pixels to one design pixel, as the frame is laid out now. */
  unit(): number;
  view: HTMLElement;
  actions: HTMLElement;
  sound: HTMLButtonElement;
  pause: HTMLButtonElement;
  options: HTMLButtonElement;
  setSoundIcon(on: boolean): void;
  setPauseIcon(paused: boolean): void;
}

/** Fills in the static frame from index.html and keeps it laid out for the window. */
export function setupFrame(): Frame {
  const $ = <T extends Element>(sel: string): T => document.querySelector(sel) as T;
  const frame = $<HTMLElement>('#frame');

  // index.html is written in English: the page says which language it turned out to speak.
  document.documentElement.lang = STR.html;
  document.title = STR.name;

  $<HTMLImageElement>('#logo').src = logoUrl;
  for (const key of ['score', 'lives', 'stage', 'coins'] as const) {
    $<HTMLElement>(`#d-${key} .legend`).textContent = STR.hud[key];
  }
  hud.attach(document);

  for (const b of frame.querySelectorAll<HTMLElement>('.act')) {
    const intent = b.dataset.intent as keyof typeof ARROWS;
    b.setAttribute('aria-label', STR.buttons[intent]);
    b.innerHTML =
      '<span class="ring"></span><span class="plunger"></span>' +
      `<svg class="arrow" viewBox="-70 -55 140 110" aria-hidden="true"><path class="lo" d="${ARROWS[intent]}"/><path class="hi" d="${ARROWS[intent]}"/></svg>`;
  }

  const sound = $<HTMLButtonElement>('#b-sound');
  const pause = $<HTMLButtonElement>('#b-pause');
  const options = $<HTMLButtonElement>('#b-options');
  sound.setAttribute('aria-label', STR.buttons.sound);
  pause.setAttribute('aria-label', STR.buttons.pause);
  options.setAttribute('aria-label', STR.buttons.options);
  options.innerHTML = icon('options');

  const setSoundIcon = (on: boolean): void => {
    sound.innerHTML = icon('sound');
    sound.classList.toggle('off', !on);
    (sound.querySelector('.waves') as SVGElement).style.display = on ? '' : 'none';
    (sound.querySelector('.mute') as SVGElement).style.display = on ? 'none' : '';
    sound.setAttribute('aria-pressed', String(!on));
  };
  const setPauseIcon = (paused: boolean): void => {
    pause.innerHTML = icon(paused ? 'play' : 'pause');
    pause.setAttribute('aria-pressed', String(paused));
  };
  setSoundIcon(true);
  setPauseIcon(false);

  const rotate = $<HTMLElement>('#rotate');
  rotate.textContent = STR.rotate;

  const stitches = Array.from(frame.querySelectorAll<SVGRectElement>('#stitches rect'));
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(probe);

  let unit = 1;
  const layout = (): void => {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    const cs = getComputedStyle(probe);
    const safeTop = parseFloat(cs.paddingTop) || 0;
    const safeBottom = parseFloat(cs.paddingBottom) || 0;
    const l = computeLayout(w, h, window.devicePixelRatio || 1, safeTop, safeBottom);
    unit = l.u;
    frame.style.setProperty('--u', `${l.u}px`);
    frame.style.setProperty('--view', `${l.view}px`);
    frame.classList.toggle('wide', l.mode === 'wide');
    frame.classList.toggle('stack', l.mode === 'stack');
    frame.classList.toggle('compact', l.compact);
    rotate.hidden = !isSidewaysPhone(w, h, window.matchMedia('(pointer: coarse)').matches);

    // Stitches follow the window edge, inside the safe areas.
    const inset = 24 * l.u;
    const top = inset + Math.max(0, safeTop - 30 * l.u);
    for (const r of stitches) {
      r.setAttribute('x', String(inset));
      r.setAttribute('y', String(top));
      r.setAttribute('width', String(Math.max(0, w - inset * 2)));
      r.setAttribute('height', String(Math.max(0, h - top - inset)));
      r.setAttribute('rx', String(64 * l.u));
    }
  };
  layout();
  window.addEventListener('resize', layout);
  window.visualViewport?.addEventListener('resize', layout);
  window.addEventListener('orientationchange', layout);

  // No scrolling, zooming or long-press menu while playing.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());

  return { root: frame, unit: () => unit, view: $<HTMLElement>('#view'), actions: $<HTMLElement>('#actions'), sound, pause, options, setSoundIcon, setPauseIcon };
}
