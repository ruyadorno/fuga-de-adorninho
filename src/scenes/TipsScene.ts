import Phaser from 'phaser';
import { music } from '../audio/music';
import { type SfxName, sfx } from '../audio/sfx';
import { THEME } from '../audio/songs';
import { VIEW } from '../config';
import { counter } from '../counter';
import type { Hazard } from '../game/hazards';
import type { Level } from '../game/level';
import { isSprinting } from '../game/player';
import { Sim, type SimEvent } from '../game/sim';
import { TIPS, type Tip, tipLevel } from '../game/tips';
import { WayBot } from '../game/wayBot';
import { INTENTS, type Intent, intents } from '../input/intents';
import { STR } from '../strings';
import { TIP, TUNING } from '../tuning';
import { hud } from '../ui/hud';
import { type ViewCamera, fitCamera } from '../view';
import { Backdrop } from '../views/backdrop';
import { BeachView, beachHazardView } from '../views/beach';
import type { View } from '../views/greybox';
import { JungleView, jungleHazardView } from '../views/jungle';
import { hazardView, sceneryView } from '../views/objects';
import { pickupView } from '../views/pickups';
import { PlayerView } from '../views/player';
import { CHIP, INK, Layer } from '../views/ui';

export interface TipsSceneData {
  /** Which tip to show, by its place in the list. */
  page?: number;
  /** True when the scene starts over only to play the same tip again: nothing was pressed. */
  again?: boolean;
}

/** The arrow of each button, as on the frame: down, on, up. One letter is one game pixel. */
const ARROWS: Readonly<Record<Intent, readonly string[]>> = {
  duck: ['XX.....XX', '.XX...XX.', '..XX.XX..', '...XXX...', '....X....'],
  jump: ['....X....', '...XXX...', '..XX.XX..', '.XX...XX.', 'XX.....XX'],
  sprint: ['X.....X....', 'XX....XX...', '.XX....XX..', '..XX....XX.', '...XX....XX', '..XX....XX.', '.XX....XX..', 'XX....XX...', 'X.....X....'],
};

/**
 * The play is drawn this much higher than in a phase: its top is under the words anyway, and the
 * ground he runs on, with whatever water is in it, stays in sight over the buttons.
 */
const RAISE = 12;
/** Where the words go, at the top of the view: the panel's edges, the tip's name, its lines and the room under them. */
const PANEL = { side: 3, top: 3, name: 8, text: 20, line: 10, foot: 4 } as const;
/** The middle of EXTRA LIFE!, which is said beside him and not over him. */
const TOAST_X = 164;
/** The dark band at the bottom of the view, with the three small buttons on it over the row of hints. */
const BAND = 207;
/** The buttons: as wide as the view allows, in the frame's order. `dim` is how dark one is at rest. */
const BUTTONS = { y: 210, w: 64, h: 11, gap: 8, dim: 0.42 } as const;

/** A colour made darker, for a button that nobody is pressing. */
function dim(colour: number, by: number): number {
  const part = (shift: number): number => Math.round(((colour >> shift) & 0xff) * by) << shift;
  return part(16) | part(8) | part(0);
}

/** One of the three small buttons under the play: it lights while the move being shown holds its button. */
interface Lamp {
  parts: Array<Phaser.GameObjects.GameObject & { y: number }>;
  rest: number[];
  face: Phaser.GameObjects.Rectangle;
  edge: Phaser.GameObjects.Rectangle;
  arrow: Phaser.GameObjects.Image;
  key?: Phaser.GameObjects.BitmapText;
  /** Seconds it still shows a press that is over: a tap lasts one step of the rules, too short to see. */
  glow: number;
}

/**
 * TIPS, from the title: how the game is played, a move to a page. Each page is a few seconds of
 * a real place of the game (src/game/tips.ts) that Adorninho plays by himself, over and over,
 * with the rules and the pictures of the game itself. Under him the three buttons of the frame,
 * small, light up as each is pressed, and above him a line or two say what the move is.
 * Duck goes on to the next tip, Jump back to the one before, and Sprint back to the title.
 */
export class TipsScene extends Phaser.Scene {
  private page = 0;
  private tip!: Tip;
  private level!: Level;
  private sim!: Sim;
  private bot!: WayBot;
  private view!: ViewCamera;
  private ui!: Layer;
  private hero!: PlayerView;
  private backdrop?: Backdrop;
  private jungle?: JungleView;
  private beach?: BeachView;
  private hazardViews: View[] = [];
  private pickupViews: View[] = [];
  private shade!: Phaser.GameObjects.Rectangle;
  private toast!: Phaser.GameObjects.BitmapText;
  private toastTimer = 0;
  private lamps = new Map<Intent, Lamp>();
  private acc = 0;
  private prevX = 0;
  private prevY = 0;
  private camX = 0;
  private lead: number = TUNING.cameraLead;
  private wasSprinting = false;
  /** Seconds since this showing of the tip began. */
  private shown = 0;

  constructor() {
    super('Tips');
  }

  create(data: TipsSceneData): void {
    this.page = Phaser.Math.Wrap(data.page ?? 0, 0, TIPS.length);
    this.tip = TIPS[this.page]!;
    this.level = tipLevel(this.tip);
    this.sim = new Sim(this.level);
    this.bot = new WayBot();
    this.acc = 0;
    this.shown = 0;
    this.toastTimer = 0;
    this.wasSprinting = false;
    this.lead = TUNING.cameraLead;
    this.view = fitCamera(this).setBackgroundColor('#120e16');

    // The place is drawn by its own view, as a phase of the game is.
    this.backdrop = undefined;
    this.jungle = undefined;
    this.beach = undefined;
    const place = this.tip.place;
    if (place === 'beach') this.beach = new BeachView(this, this.sim, 'noon');
    else if (place === 'jungle') this.jungle = new JungleView(this, this.sim);
    else this.backdrop = new Backdrop(this, this.level);
    for (const s of this.level.scenery) if (!this.jungle && !this.beach) sceneryView(this, s);
    const light = this.beach?.light;
    this.hazardViews = this.sim.hazards.map((h: Hazard) => (this.jungle && jungleHazardView(this, h)) || (light && beachHazardView(this, h, light)) || hazardView(this, h));
    this.pickupViews = this.sim.pickups.map((p, i) => pickupView(this, p, i));
    // He wears what he wears there: shirt and tie in the office, and never again after it.
    this.hero = new PlayerView(this, place === 'office' ? 'office' : 'aloha');
    this.prevX = this.sim.player.x;
    this.prevY = this.sim.player.y;
    this.camX = 0;
    this.shade = this.add.rectangle(0, RAISE, VIEW, VIEW, 0x0a0618).setOrigin(0, 0).setDepth(45);

    // The view looks `RAISE` lower than the top of the place, so everything written on it is that much lower too.
    this.ui = new Layer(this);
    const words = STR.tips.pages[this.tip.id];
    const lines = words.how.split('\n').length;
    const P = PANEL;
    const bottom = P.text + lines * P.line + P.foot;
    this.ui.panel(P.side, RAISE + P.top, VIEW - P.side * 2, bottom - P.top);
    this.ui.text(VIEW / 2, RAISE + P.name, words.name, INK.yellow);
    this.ui.text(VIEW - P.side - 6, RAISE + P.name + 1, `${this.page + 1}/${TIPS.length}`, INK.dim, 'tiny', 1);
    this.ui.text(VIEW / 2, RAISE + P.text, words.how, INK.white).setCenterAlign().setLineSpacing(P.line - 8);
    // He is always in the left of the view: what is said of a prize goes right of him.
    this.toast = this.ui.text(TOAST_X, RAISE + bottom + 4, STR.game.extraLife, INK.pink).setVisible(false);
    this.ui.add(this.add.rectangle(0, RAISE + BAND, VIEW, VIEW - BAND, INK.dark).setOrigin(0, 0), 49.6);
    this.ui.add(this.add.rectangle(0, RAISE + BAND, VIEW, 1, 0x8a7ad8).setOrigin(0, 0), 49.7);
    this.buttons();
    this.ui.legend(
      [
        { intents: ['duck'], text: STR.tips.next },
        { intents: ['jump'], text: STR.tips.prev },
        { intents: ['sprint'], text: STR.tips.back },
      ],
      RAISE + VIEW - 13,
    );

    hud.set({ score: 0, lives: TUNING.startLives, stage: '1-1', coins: 0 });
    if (!data.again) intents.flush();
    if (data.page === undefined) counter.event('tips');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hazardViews = [];
      this.pickupViews = [];
      this.lamps.clear();
    });
    this.draw(0, 1);
  }

  /** The frame's three buttons in small, in their places and colours, each with its arrow. */
  private buttons(): void {
    const B = BUTTONS;
    // With a keyboard at hand each also says its key.
    const keys = window.matchMedia('(pointer: coarse)').matches ? [] : STR.controlsTest.hint.split(/\s+/);
    const left = Math.round((VIEW - INTENTS.length * B.w - (INTENTS.length - 1) * B.gap) / 2);
    INTENTS.forEach((intent, i) => {
      const x = left + i * (B.w + B.gap);
      const y = RAISE + B.y;
      const texture = `tip-arrow-${intent}`;
      const rows = ARROWS[intent];
      if (!this.textures.exists(texture)) {
        const canvas = this.textures.createCanvas(texture, rows[0]!.length, rows.length)!;
        canvas.context.fillStyle = '#ffffff';
        rows.forEach((row, py) => [...row].forEach((ch, px) => ch === 'X' && canvas.context.fillRect(px, py, 1, 1)));
        canvas.refresh();
      }
      this.ui.add(this.add.rectangle(x - 1, y - 1, B.w + 2, B.h + 3, 0x05030c).setOrigin(0, 0), 49.8);
      const face = this.ui.add(this.add.rectangle(x, y, B.w, B.h, CHIP[intent]).setOrigin(0, 0));
      const edge = this.ui.add(this.add.rectangle(x, y, B.w, 1, 0xffffff, 0.35).setOrigin(0, 0), 50.1);
      const key = keys[i] ? this.ui.text(x + B.w - 5, y + 1, keys[i]!, INK.white, 'tiny', 1).setDepth(50.2) : undefined;
      const arrow = this.ui.add(this.add.image(x + B.w / 2, y + B.h / 2, texture), 50.2);
      const parts = [face, edge, arrow, ...(key ? [key] : [])];
      this.lamps.set(intent, { parts, rest: parts.map((p) => p.y), face, edge, arrow, key, glow: 0 });
    });
  }

  override update(_time: number, deltaMs: number): void {
    music.play(THEME);
    const dt = Math.min(deltaMs / 1000, 0.1);

    // Duck goes on through the tips and Jump goes back, as their arrows point on the title. A tap on the view goes on too.
    const tapped = intents.takeTap();
    const step = (intents.takePress('duck') || tapped ? 1 : 0) - (intents.takePress('jump') ? 1 : 0);
    if (intents.takePress('sprint')) {
      sfx('confirm');
      this.scene.start('Title');
      return;
    }
    if (step !== 0) {
      sfx('blip');
      this.scene.restart({ page: this.page + step } satisfies TipsSceneData);
      return;
    }

    this.shown += dt;
    this.acc += dt;
    let held = { duck: false, sprint: false, jump: false };
    while (this.acc >= TUNING.step) {
      this.acc -= TUNING.step;
      this.prevX = this.sim.player.x;
      this.prevY = this.sim.player.y;
      const input = this.bot.decide(this.sim, TUNING.step);
      held = { duck: held.duck || input.duckHeld || input.duckPressed, sprint: held.sprint || input.sprintHeld || input.sprintPressed, jump: held.jump || input.jumpHeld || input.jumpPressed };
      for (const e of this.sim.step(input, TUNING.step)) this.onEvent(e);
      // At its end, or if it ever went wrong, the tip is played again from its start.
      if (this.sim.status !== 'running' || this.shown > TIP.longest) {
        this.scene.restart({ page: this.page, again: true } satisfies TipsSceneData);
        return;
      }
    }
    for (const intent of INTENTS) this.light(intent, held[intent], dt);
    this.draw(dt, this.acc / TUNING.step);
  }

  private onEvent(e: SimEvent): void {
    const sounds: Partial<Record<SimEvent['type'], SfxName>> = { jump: 'jump', land: 'land', slide: 'slide', drop: 'slide', bounce: 'bounce', grab: 'grab', release: 'swing', extraLife: 'extraLife' };
    // In the jungle and on the beach the fast fall is a move of its own, and sounds like one.
    const sound = e.type === 'drop' && (this.jungle || this.beach) ? 'dive' : sounds[e.type];
    if (sound) sfx(sound);
    if (e.type === 'land') this.hero.landed();
    else if (e.type === 'bounce') {
      this.jungle?.thrown();
      this.beach?.thrown();
    } else if (e.type === 'pickup' && e.kind !== 'life') sfx(e.kind === 'hibiscus' ? 'hibiscus' : 'pao');
    else if (e.type === 'extraLife') this.toastTimer = TIP.toast;
  }

  /** A button of the three is lit while the move holds it, and a moment longer, so that a tap shows. */
  private light(intent: Intent, held: boolean, dt: number): void {
    const lamp = this.lamps.get(intent);
    if (!lamp) return;
    lamp.glow = held ? TIP.glow : Math.max(0, lamp.glow - dt);
    const on = lamp.glow > 0;
    lamp.face.setFillStyle(on ? CHIP[intent] : dim(CHIP[intent], BUTTONS.dim));
    lamp.edge.setAlpha(on ? 0.7 : 0.2);
    lamp.arrow.setTint(on ? 0xffffff : dim(CHIP[intent], 1.6 * BUTTONS.dim)).setTintMode(Phaser.TintModes.FILL);
    lamp.key?.setTint(on ? INK.white : INK.dim);
    // A button that is down sits a pixel lower.
    lamp.parts.forEach((p, i) => (p.y = lamp.rest[i]! + (on ? 1 : 0)));
  }

  private draw(dt: number, alpha: number): void {
    const p = this.sim.player;
    const x = this.prevX + (p.x - this.prevX) * alpha;
    const y = this.prevY + (p.y - this.prevY) * alpha;
    const back = (1 - alpha) * TUNING.step;

    // The view moves as it does in a phase: in a sprint it shows more of what is ahead.
    const sprinting = isSprinting(p);
    if (sprinting && !this.wasSprinting) sfx('sprint');
    this.wasSprinting = sprinting;
    this.lead += ((sprinting ? TUNING.cameraSprintLead : TUNING.cameraLead) - this.lead) * Math.min(1, TUNING.cameraEase * dt);
    this.camX = Phaser.Math.Clamp(x - this.lead, 0, this.level.width - VIEW);
    this.view.lookAt(this.camX, RAISE);
    this.backdrop?.update(this.camX);
    this.jungle?.update(this.camX, back);
    this.beach?.update(this.camX);
    if (this.jungle) this.hero.swingForward = this.jungle.swingingForward(this.sim.clock - back);
    this.hero.sync(p, x, y, this.sim.groundAt(x), dt);
    for (const v of this.hazardViews) v.sync();
    for (const v of this.pickupViews) v.sync();

    // It comes out of the dark and goes back into it over the last steps before its end.
    const left = (this.level.finishX - x) / TIP.fadeOut;
    this.shade.setPosition(this.camX, RAISE).setAlpha(Phaser.Math.Clamp(Math.max(1 - this.shown / TIP.fadeIn, 1 - left), 0, 1));
    this.toastTimer = Math.max(0, this.toastTimer - dt);
    this.toast.setVisible(this.toastTimer > 0);
    this.ui.follow(this.camX);
  }
}
