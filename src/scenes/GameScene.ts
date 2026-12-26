import Phaser from 'phaser';
import { DEBUG, DEBUG_DRAW, app } from '../app';
import { music } from '../audio/music';
import { type SfxName, sfx } from '../audio/sfx';
import { songFor } from '../audio/songs';
import { VIEW } from '../config';
import { type BossEvent, BossFight, HeliBot } from '../game/boss';
import { DIGGER, DiggerBot, DiggerFight } from '../game/bossBeach';
import { JAGUAR, JaguarBot, JaguarFight } from '../game/bossJungle';
import { TruckBot, TruckFight } from '../game/bossRoad';
import { Bot } from '../game/bot';
import { WayBot } from '../game/wayBot';
import { runSteps } from '../game/frameLoop';
import { type GameNow, type PhaseStart, afterClear, afterGameOver } from '../game/handover';
import type { Made } from '../game/playthrough';
import { type SavedRun, runAfterLoss, runAt, runFrom, runWon } from '../game/saved';
import type { Hazard } from '../game/hazards';
import { isoDay } from '../game/leaderboard';
import { counter } from '../counter';
import { type Spring, type StickerId, forFlower, forGameOver, forHit, forHeart, forPhaseClear, forSpring, springOf, withSpring } from '../game/stickers';
import '../game/hazards-phase1';
import type { Level } from '../game/level';
import { type TiledMap, parseTiledLevel } from '../game/tiled';
import { bodyRect, isSprinting, poseOf } from '../game/player';
import { type Pickup, Sim } from '../game/sim';
import { talkOf } from '../game/talk';
import { intents } from '../input/intents';
import { BEACH_BOSS_PHASE, BOSS_PHASE, JUNGLE_BOSS_PHASE, PHASES, ROAD_BOSS_PHASE, SIDE_MAPS, foundEveryFlower, foundEveryHeart, isBeach, outfitFor, sideMapAfter } from '../levels/phases';
import { buildTestTrack } from '../levels/testTrack';
import { storage } from '../storage';
import { STR } from '../strings';
import { BOSS, JUNGLE, SCENE, TALK, TUNING } from '../tuning';
import { hud } from '../ui/hud';
import { type ViewCamera, fitCamera } from '../view';
import { Backdrop, remixStretches } from '../views/backdrop';
import { BeachView, beachHazardView, beachLight } from '../views/beach';
import { HelicopterView } from '../views/boss';
import { DiggerView } from '../views/bossBeach';
import { JaguarView } from '../views/bossJungle';
import { TruckView } from '../views/bossRoad';
import { ContinueMenu } from '../views/continue';
import type { View } from '../views/greybox';
import { Hint } from '../views/hint';
import { JungleView, isJungle, jungleHazardView } from '../views/jungle';
import type { Layer } from '../views/ui';
import { DEPTH, LiftView, hazardView, sceneryView, solidView } from '../views/objects';
import { pickupView } from '../views/pickups';
import { type Outfit, PlayerView } from '../views/player';
import { type Light, ROAD_DEPTH, RoadView, heroDepth } from '../views/road';
import { StickerToast } from '../views/stickerToast';
import { FlowerCounter, Tally } from '../views/tally';
import { TalkBox } from '../views/talkBox';

/** Nothing pressed and nothing held: what the rules hear while the buttons belong to a talk. */
const NO_BUTTONS = { takePress: () => false, isDown: () => false };

/** Where to start: which phase, and what is carried into it. A checkpoint means a game continued after a game over. */
export interface GameSceneData extends PhaseStart {
  outfit?: Outfit;
}

/**
 * Plays one phase. All the rules live in the pure Sim; this scene feeds it the
 * intents at a fixed step, then draws what it says.
 */
export class GameScene extends Phaser.Scene {
  private sim!: Sim;
  private fight?: BossFight;
  private heli?: HelicopterView;
  /** The lorry fight of Scenario 2, when the phase is that one. */
  private truck?: TruckFight;
  private truckView?: TruckView;
  private jaguar?: JaguarFight;
  private jaguarView?: JaguarView;
  /** The final fight, on the beach of Scenario 4. */
  private digger?: DiggerFight;
  private diggerView?: DiggerView;
  /** `?debug&bot` lets the test bot play, for watching a phase without playing it. */
  private bot?: Bot | HeliBot | TruckBot | WayBot | JaguarBot | DiggerBot;
  private level!: Level;
  /** The level being played. The pause menu reads it to restart the right one. */
  levelId = '1-1';
  private view!: ViewCamera;
  private acc = 0;
  private prevX = 0;
  private prevY = 0;
  private lead: number = TUNING.cameraLead;
  private camX = 0;
  private hero!: PlayerView;
  private hitbox?: Phaser.GameObjects.Rectangle;
  private backdrop?: Backdrop;
  /** The road of Scenario 2 and its traffic, when the phase is one. */
  private road?: RoadView;
  /** The forest of Scenario 3, when the phase is one. */
  private jungle?: JungleView;
  /** The beach of Scenario 4, when the phase is one. */
  private beach?: BeachView;
  private prevView = 0;
  private shade!: Phaser.GameObjects.Rectangle;
  /** Seconds into the lift ride, while it lasts. */
  private ride?: number;
  private rodeLift = false;
  private hazardViews = new Map<Hazard, View>();
  private pickupViews: View[] = [];
  private debugText?: Phaser.GameObjects.BitmapText;
  private toast!: Phaser.GameObjects.BitmapText;
  private toastTimer = 0;
  private flowers!: FlowerCounter;
  private tally?: Tally;
  private over?: ContinueMenu;
  private hint?: Hint;
  /** The talk a fight begins with, while it lasts, and whether its box is up yet. */
  private talk?: TalkBox;
  private toTalk = false;
  /** The fight whose talk was last heard here: the same fight begun again straight after (a game over, a restart) goes without it. */
  private heard?: string;
  /** Lines of advice the level asks for, by where he has to be for each (marks named "hint:dive"). */
  private advice: Array<{ x: number; text: string }> = [];
  /** Seconds since the phase ended, one way or the other. */
  private ending?: number;
  private wasSprinting = false;
  /** What the sticker album wants to know of this phase: how it began and what it cost. */
  private stickers!: StickerToast;
  /** True for a game begun from the title: only that earns stickers and has a score to keep (src/game/handover.ts). */
  private counts = false;
  private whole = true;
  private oneGo = false;
  /** The hibiscus of the phases this game cleared before this one. */
  private found = 0;
  /** What this game has dived on to and been thrown off so far, for the album. */
  private sprung: readonly Spring[] = [];
  /** The scores this game made before the one it has now (src/game/playthrough.ts). */
  private past: readonly Made[] = [];
  private lost = 0;
  private falls = 0;
  /** The game as the browser keeps it, to go on with after the page is opened again (src/game/saved.ts). */
  private saved?: SavedRun;
  /** True for a game over picked up again: it was told once already. */
  private overAgain = false;
  /** Seconds of play in this phase, and when in them he last broke a rotten bough. */
  private played = 0;
  private brokeAt?: number;

  constructor() {
    super('Game');
  }

  create(data: GameSceneData): void {
    const params = new URLSearchParams(location.search);
    // `?debug&checkpoint=1` starts a phase as a game continued from that checkpoint would.
    const jumped = DEBUG && data.checkpoint === undefined && params.has('checkpoint');
    if (jumped) data = { ...data, checkpoint: Number(params.get('checkpoint')) };
    // `?boss` and `?level=1-2` start somewhere else than the first phase.
    const asked = params.get('level');
    const known = asked && ((PHASES as readonly string[]).includes(asked) || SIDE_MAPS.includes(asked));
    const wanted = params.has('track') ? 'track' : params.has('boss') ? BOSS_PHASE : known ? asked : PHASES[0];
    this.levelId = data.levelId ?? wanted;
    this.fight = undefined;
    this.truck = undefined;
    this.jaguar = undefined;
    this.digger = undefined;
    if (this.levelId === BOSS_PHASE) {
      this.fight = new BossFight(data);
      this.sim = this.fight.sim;
      this.level = this.sim.level;
    } else if (this.levelId === ROAD_BOSS_PHASE) {
      this.truck = new TruckFight(data);
      this.sim = this.truck.sim;
      this.level = this.sim.level;
    } else if (this.levelId === JUNGLE_BOSS_PHASE) {
      this.jaguar = new JaguarFight(data);
      this.sim = this.jaguar.sim;
      this.level = this.sim.level;
    } else if (this.levelId === BEACH_BOSS_PHASE) {
      this.digger = new DiggerFight(data);
      this.sim = this.digger.sim;
      this.level = this.sim.level;
    } else {
      this.level = this.levelId === 'track' ? buildTestTrack() : parseTiledLevel(this.cache.json.get(`level-${this.levelId}`) as TiledMap);
      this.sim = new Sim(this.level, data);
    }
    this.bot = DEBUG && params.has('bot') ? (this.fight ? new HeliBot(this.fight) : this.truck ? new TruckBot(this.truck) : this.jaguar ? new JaguarBot(this.jaguar) : this.digger ? new DiggerBot(this.digger, Number(params.get('miss') ?? 0)) : this.level.way ? new WayBot() : new Bot()) : undefined;
    this.acc = 0;
    this.tally = undefined;
    this.over = undefined;
    this.ending = undefined;
    this.wasSprinting = false;
    this.lead = this.fight ? BOSS.cameraLead : this.jaguar ? JAGUAR.cameraLead : this.digger ? DIGGER.cameraLead : TUNING.cameraLead;
    this.view = fitCamera(this).setBackgroundColor('#120e16');
    this.ride = undefined;
    this.rodeLift = false;

    // On the road the scenery and the traffic are one view. `?light=dawn` repaints a road, for comparing.
    this.road = undefined;
    this.backdrop = undefined;
    this.jungle = undefined;
    this.beach = undefined;
    if (isBeach(this.levelId)) {
      // `?light=sunset` repaints a beach, for comparing.
      this.beach = new BeachView(this, this.sim, beachLight(this.level, params.get('light')));
    } else if (isJungle(this.levelId)) {
      this.jungle = new JungleView(this, this.sim);
    } else if (this.sim.traffic) {
      const light = params.get('light') ?? this.level.light;
      this.road = new RoadView(this, this.sim, (light === 'dawn' ? 'dawn' : 'night') satisfies Light, DEBUG_DRAW);
    } else if (this.fight) {
      // The fight runs down a street that never repeats itself: the city's buildings, shuffled.
      this.backdrop = new Backdrop(this, this.level, remixStretches(['street', 'avenue'], BOSS.streetLength));
    } else {
      this.backdrop = new Backdrop(this, this.level);
    }
    for (const s of this.level.solids) {
      if (this.jungle || this.beach || s.name === 'floor' || solidView(this, s)) continue;
      if (s.y + s.h >= VIEW) continue; // a floor without a name
      this.add.rectangle(s.x, s.y, s.w, s.h, s.oneWay ? 0x6c7a89 : 0x4a5562).setOrigin(0, 0).setDepth(DEPTH.behind);
      this.add.rectangle(s.x, s.y, s.w, 2, 0x9aa7b4).setOrigin(0, 0).setDepth(DEPTH.behind);
    }
    for (const s of this.level.scenery) sceneryView(this, s);
    if (DEBUG_DRAW && !this.sim.traffic) {
      for (const x of this.level.checkpoints) this.add.rectangle(x, 0, 1, 240, 0x3fa7ff, 0.35).setOrigin(0, 0).setDepth(40);
      this.add.rectangle(this.level.finishX, 0, 4, 240, 0xffffff, 0.6).setOrigin(0, 0).setDepth(40);
    }
    this.shade = this.add.rectangle(0, 0, VIEW, VIEW, 0x000000).setOrigin(0, 0).setDepth(45).setAlpha(0);

    this.pickupViews = this.sim.pickups.map((p: Pickup, i: number) => {
      const ride = p.def.on === undefined ? undefined : this.sim.traffic?.vehicles[p.def.on];
      // A pickup on a vehicle is drawn with its lane, and at the same moment as the vehicle.
      return ride ? pickupView(this, p, i, p.lane >= 1 ? ROAD_DEPTH.farPickup : ROAD_DEPTH.nearPickup, () => -ride.v * this.back()) : pickupView(this, p, i);
    });
    this.syncHazardViews();

    // `?debug&x=3000` starts further along, for looking at one part of a level.
    const continued = data.checkpoint !== undefined && data.checkpoint >= 0;
    const startX = DEBUG && !continued && !this.sim.traffic ? Number(params.get('x')) : 0;
    if (startX > 0) this.sim.player.x = startX;
    // Starting past the lift, he has already ridden it down.
    const lift = this.lift();
    if (lift && this.sim.player.x > lift.x) {
      this.sim.openGate(lift);
      this.rodeLift = true;
      this.backdrop?.setStorey(1);
    }

    const p = this.sim.player;
    this.hero = new PlayerView(this, data.outfit ?? outfitFor(this.levelId));
    // Moonlight is a little blue, but he stays the brightest thing on the road.
    if (this.road?.light === 'night') this.hero.setLight(0xe6eeff);
    this.prevView = this.sim.viewX;
    this.heli = this.fight ? new HelicopterView(this, this.fight) : undefined;
    this.truckView = this.truck && this.road ? new TruckView(this, this.truck, this.road) : undefined;
    this.jaguarView = this.jaguar ? new JaguarView(this, this.jaguar) : undefined;
    this.diggerView = this.digger && this.beach ? new DiggerView(this, this.digger, this.beach) : undefined;
    if (DEBUG_DRAW) this.hitbox = this.add.rectangle(p.x, p.y, 12, 40).setOrigin(0.5, 1).setDepth(11).setStrokeStyle(1, 0x00ff88).setFillStyle(0x00ff88, 0.15);
    this.prevX = p.x;
    this.prevY = p.y;

    this.toast = this.add.bitmapText(0, 60, 'arcade', '').setOrigin(0.5).setDepth(50).setVisible(false);
    if (DEBUG_DRAW) this.debugText = this.add.bitmapText(0, 4, 'tiny', '').setDepth(60);
    this.flowers = new FlowerCounter(this, this.sim.hibiscusTotal);
    // What counts is a game played by a person from the title, and nothing begun by a shortcut.
    this.stickers = new StickerToast(this);
    this.counts = data.counts === true && !this.bot && !jumped && startX <= 0;
    this.whole = data.sofar?.whole ?? (!continued && startX <= 0);
    this.oneGo = data.oneGo ?? (this.levelId === PHASES[0] && this.whole);
    this.found = data.found ?? 0;
    this.past = data.past ?? [];
    this.sprung = data.sprung ?? [];
    this.lost = data.sofar?.lost ?? 0;
    this.falls = data.sofar?.falls ?? 0;
    this.overAgain = this.sim.lives <= 0;
    // From its first step a game that counts can be gone on with, whatever becomes of the page.
    this.saved = undefined;
    if (this.counts) this.keep(runAt(this.now, this.sim, this.cost));
    this.played = 0;
    this.brokeAt = undefined;
    if (this.oneGo && data.oneGo === undefined) this.count('play');
    // The very first thing a new game says: what the golden things are.
    const fresh = this.levelId === PHASES[0] && !continued && startX <= 0;
    this.hint = fresh ? new Hint(this, STR.game.pao, 'pao', TUNING.paoHint) : undefined;

    // A fight begins with a few words between the two of them, the first time it is come to.
    const boss = this.fight ?? this.truck ?? this.jaguar ?? this.digger;
    this.talk = undefined;
    this.toTalk = boss !== undefined && !this.bot && !continued && startX <= 0 && this.sim.lives > 0 && this.heard !== this.levelId;
    if (boss) boss.talking = this.toTalk;
    if (this.jaguar) this.lead = this.jaguar.lead;
    if (this.toTalk) this.bossUi?.setVisible(false);
    this.heard = boss ? this.levelId : undefined;

    this.advice = [];
    for (const [name, x] of Object.entries(this.level.marks)) {
      const key = name.startsWith('hint:') ? name.slice(5) : '';
      if (key in STR.jungle && x >= p.x) this.advice.push({ x, text: STR.jungle[key as keyof typeof STR.jungle] });
    }
    this.advice.sort((a, b) => a.x - b.x);

    intents.flush();
    this.pushHud();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hazardViews.clear();
      this.pickupViews = [];
    });
  }

  override update(_time: number, deltaMs: number): void {
    if (app.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.1);

    music.play(songFor(this.levelId));
    if (this.ending !== undefined) {
      if (this.toTalk) this.converse(0);
      this.endPhase(dt);
      return;
    }
    if (this.ride !== undefined) {
      this.rideLift(dt);
      return;
    }

    this.played += dt;
    const talking = this.toTalk && this.converse(dt);
    this.acc = runSteps(this.acc + dt, TUNING.step, talking ? NO_BUTTONS : intents, (input) => {
      this.prevX = this.sim.player.x;
      this.prevY = this.sim.player.y;
      this.prevView = this.sim.viewX;
      const stepInput = this.bot ? this.bot.decide(this.sim, TUNING.step) : input;
      const events: BossEvent[] = (this.fight ?? this.truck ?? this.jaguar ?? this.digger)?.step(stepInput, TUNING.step) ?? this.sim.step(stepInput, TUNING.step);
      for (const e of events) this.onEvent(e);
      this.keepUp(events);
      if (!this.shouldBoardLift()) return true;
      this.ride = 0;
      return false;
    });

    this.draw(dt, this.acc / TUNING.step);
  }

  /** The lives of the boss and his name, at the top of the view. */
  private get bossUi(): Layer | undefined {
    return (this.heli ?? this.truckView ?? this.jaguarView ?? this.diggerView)?.ui;
  }

  /**
   * The talk before a fight. He runs on by himself while it lasts, the boss keeps his place, and
   * the buttons belong to the box: Sprint and Jump go on, Duck skips it. False once the buttons
   * are his again: at the last word, or on the road at his first landing after it.
   */
  private converse(dt: number): boolean {
    const boss = this.fight ?? this.truck ?? this.jaguar ?? this.digger;
    const id = talkOf(this.levelId);
    const running = boss !== undefined && id !== undefined && this.sim.status === 'running';
    if (running && boss.talking) {
      // The first word waits for the boss to be in the view.
      if (this.played < TALK.enter) return true;
      this.talk ??= new TalkBox(this, id);
      const tapped = intents.takeTap();
      const next = intents.takePress('sprint') || intents.takePress('jump') || tapped;
      if (!this.talk.update(dt, next, intents.takePress('duck'))) return true;
    }
    // The last word, or anything that ended the phase under it: the fight begins, and his lives show.
    if (boss?.talking) {
      this.talk?.close();
      this.talk = undefined;
      boss.talking = false;
      this.bossUi?.setVisible(true);
    }
    if (running && this.truck?.led) return true;
    this.toTalk = false;
    intents.flush();
    return false;
  }

  private onEvent(e: BossEvent): void {
    const sounds: Partial<Record<BossEvent['type'], SfxName>> = {
      jump: 'jump', land: 'land', slide: 'slide', drop: 'slide', bounce: 'bounce', break: 'snap', grab: 'grab', release: 'swing', hit: 'hit', fall: 'fall', checkpoint: 'checkpoint', extraLife: 'extraLife', over: 'over',
      bossThrow: 'blip', bossPass: 'alarm', bossCharge: 'growl', bossSweep: 'swoop', bossStretch: 'ahead', bossTraffic: 'ahead', bossShove: 'horn', bossClaw: 'door', bossBrake: 'door', bossStuck: 'gate', bossHit: 'hit', bossDown: 'fall', bossCast: 'cast', bossLeap: 'roar', bossLand: 'land', bossDig: 'gate', bossChange: 'alarm',
    };
    // In the forest and on the beach the fast fall is a move of its own, and sounds like one.
    // A fall into water has made its own sound already, the splash (src/views/splash.ts).
    const splashed = e.type === 'fall' && (this.jungle?.wet() || this.beach?.wet());
    const sound = e.type === 'drop' && (this.jungle || this.beach) ? 'dive' : sounds[e.type];
    if (sound && !splashed) sfx(sound);
    switch (e.type) {
      case 'land':
        this.hero.landed();
        break;
      case 'bounce':
        this.jungle?.thrown();
        this.beach?.thrown();
        break;
      case 'spring': {
        // A dive that threw him higher: a mattress on the road, a hammock in the forest, a parasol on the beach.
        const on = springOf(this.levelId);
        if (on) this.sprung = withSpring(this.sprung, on);
        this.earn(forSpring(this.sprung));
        break;
      }
      case 'hit':
        this.cameras.main.shake(120, 0.004);
        this.pushHud();
        this.lost++;
        this.earn(forHit(e.by));
        break;
      case 'fall':
        this.pushHud();
        this.lost++;
        this.falls++;
        break;
      case 'break':
        this.brokeAt = this.played;
        break;
      case 'respawn':
        this.syncHazardViews();
        this.prevX = this.sim.player.x;
        this.prevY = this.sim.player.y;
        this.prevView = this.sim.viewX;
        break;
      case 'pickup':
        this.pushHud();
        if (e.kind !== 'life') sfx(e.kind === 'hibiscus' ? 'hibiscus' : 'pao'); // a life has its own jingle
        if (e.kind === 'hibiscus') {
          this.flowers.show(e.found);
          this.earn(forFlower(this.brokeAt === undefined ? undefined : this.played - this.brokeAt));
        }
        if (e.kind === 'life' && this.counts) {
          // The heart of a phase stays found, like its hibiscus, whatever becomes of this game.
          storage.saveHeart(this.levelId);
          this.earn(forHeart(foundEveryHeart(storage.heart)));
        }
        break;
      case 'extraLife':
        this.pushHud();
        this.showToast(STR.game.extraLife);
        break;
      case 'checkpoint':
        this.showToast(STR.game.checkpoint);
        break;
      case 'clear':
        this.ending = 0;
        break;
      case 'bossThrow':
      case 'bossClaw':
        this.syncHazardViews();
        break;
      case 'bossToll':
        // The plaza's sign, then its canopy with the warning in the corner.
        if (e.warned) sfx('alarm');
        this.syncHazardViews();
        break;
      case 'bossPattern':
        this.heli?.pattern(e.pattern);
        break;
      case 'bossStretch':
        // A stretch laid ahead of him, out of the view: its roofs, its signs and its obstacles.
        if (this.jungle) this.jungle.lay(e.laid);
        else if (this.beach) this.beach.lay(e.laid);
        else {
          for (const s of e.laid.solids) solidView(this, s);
          for (const s of e.laid.scenery) sceneryView(this, s);
        }
        this.syncHazardViews();
        break;
      case 'bossDig':
        this.diggerView?.dug(e.x0, e.x1);
        break;
      case 'bossBack':
        this.diggerView?.back();
        this.pushHud();
        break;
      case 'bossMiss':
        this.diggerView?.miss();
        this.heli?.miss();
        this.truckView?.miss();
        this.jaguarView?.miss();
        break;
      case 'bossHit':
        this.heli?.hurt();
        this.truckView?.hurt();
        this.jaguarView?.hurt();
        this.diggerView?.hurt();
        this.cameras.main.shake(200, 0.006);
        this.pushHud();
        break;
      case 'over':
        this.showToast(STR.game.gameOver, 10);
        this.ending = 0;
        this.pushHud();
        this.earn(forGameOver(this.levelId, this.sim.score));
        if (!this.overAgain) this.count(`over-${this.levelId}`);
        break;
      default:
        break;
    }
  }

  private draw(dt: number, alpha: number): void {
    const p = this.sim.player;
    const x = this.prevX + (p.x - this.prevX) * alpha;
    const y = this.prevY + (p.y - this.prevY) * alpha;

    // Adorninho sits in the left quarter. In a sprint the camera shows more of the road ahead.
    const sprinting = isSprinting(p);
    if (sprinting && !this.wasSprinting) sfx('sprint');
    this.wasSprinting = sprinting;
    const wantLead = this.fight ? BOSS.cameraLead : this.jaguar ? this.jaguar.lead : this.digger ? DIGGER.cameraLead : sprinting ? TUNING.cameraSprintLead : TUNING.cameraLead;
    this.lead += (wantLead - this.lead) * Math.min(1, TUNING.cameraEase * dt);
    if (this.road) {
      // On the road the view belongs to the rules: it keeps its pace whatever he does.
      this.camX = this.prevView + (this.sim.viewX - this.prevView) * alpha;
      this.road.update(this.camX, this.back(), x, y);
      this.truckView?.update(dt, this.camX, this.back());
      this.hero.setDepth(heroDepth(p.lane));
    } else if (this.sim.status !== 'falling') {
      this.camX = Phaser.Math.Clamp(x - this.lead, 0, this.level.width - VIEW);
    }
    this.view.lookAt(this.camX, 0);
    this.backdrop?.update(this.camX);
    this.jungle?.update(this.camX, this.back());
    this.beach?.update(this.camX);
    this.jaguarView?.update(dt, this.camX);
    this.diggerView?.update(dt, this.camX);
    if (this.jungle) this.hero.swingForward = this.jungle.swingingForward(this.sim.clock - this.back());
    this.shade.setPosition(this.camX, 0);
    this.flowers.update(dt, this.camX);
    if (this.advice[0] && x >= this.advice[0].x) {
      // At the top of the view, among the leaves: what he lands on is all in the lower half.
      this.hint?.hide();
      this.hint = new Hint(this, this.advice.shift()!.text, undefined, JUNGLE.hint, 8);
    }
    this.hint?.update(dt, this.camX);
    this.talk?.follow(this.camX);
    this.heli?.update(dt, this.camX);

    const under = this.road ? this.sim.surfaceBelow(x, y)?.y : this.sim.groundAt(x);
    this.hero.sync(p, x, y, this.sim.status === 'falling' ? undefined : under, dt);
    if (this.hitbox) {
      const r = bodyRect(p);
      this.hitbox.setPosition(x, y).setSize(r.w, r.h).setOrigin(0.5, 1);
    }

    for (const v of this.hazardViews.values()) v.sync();
    for (const v of this.pickupViews) v.sync();
    hud.set({ score: this.sim.score });

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      this.toast.setPosition(this.camX + VIEW / 2, 60).setVisible(this.toastTimer > 0);
    }
    this.stickers.update(dt, this.camX);
    this.debugText
      ?.setPosition(this.camX + 4, 4)
      .setText(`${poseOf(p)} vx ${p.vx.toFixed(0)} vy ${p.vy.toFixed(0)}\nx ${p.x.toFixed(0)} t ${this.sim.time.toFixed(1)}`);
  }

  /** How many seconds before the Sim's last step the frame being drawn shows. */
  private back(): number {
    return this.ending === undefined ? (1 - this.acc / TUNING.step) * TUNING.step : 0;
  }

  /** After the end of a phase on the road: the traffic and the land keep moving behind the count-up. */
  private coast(dt: number): void {
    if (!this.road) return;
    if (this.truck) this.truck.coast(dt);
    else this.sim.coast(dt);
    const p = this.sim.player;
    this.camX = this.sim.viewX;
    this.view.lookAt(this.camX, 0);
    this.road.update(this.camX, 0, p.x, p.y);
    this.truckView?.update(dt, this.camX, 0);
    if (this.sim.status === 'clear') this.hero.moveTo(p.x, p.y);
    for (const v of this.pickupViews) v.sync();
    this.tally?.ui.follow(this.camX);
    this.over?.ui.follow(this.camX);
  }

  private syncHazardViews(): void {
    const live = new Set(this.sim.hazards);
    for (const [h, v] of this.hazardViews) {
      if (!live.has(h)) {
        v.destroy();
        this.hazardViews.delete(h);
      }
    }
    // What lives on the road is drawn with the road, by the road's own view.
    if (this.sim.traffic) return;
    for (const h of this.sim.hazards) {
      if (h.kind.name === 'onca' || h.kind.name === 'rasante' || h.kind.name === 'escavadeira' || h.kind.name === 'vaga' || h.kind.name.startsWith('lancado-')) continue; // the fight's own view draws them
      if (!this.hazardViews.has(h)) this.hazardViews.set(h, (this.jungle && jungleHazardView(this, h)) || (this.beach && beachHazardView(this, h, this.beach.light)) || hazardView(this, h));
    }
  }

  private pushHud(): void {
    hud.set({ score: this.sim.score, lives: Math.max(0, this.sim.lives), stage: this.level.id, coins: this.sim.coins });
  }

  /** Pastes stickers into the album and announces the ones that are new. */
  private earn(ids: readonly StickerId[]): void {
    if (!this.counts || ids.length === 0) return;
    const fresh = storage.pasteStickers(ids, isoDay());
    this.stickers.push(fresh);
    for (const id of fresh) counter.event(`sticker-${id}`);
  }

  /** What this phase has cost so far. */
  private get cost(): { whole: boolean; lost: number; falls: number } {
    return { whole: this.whole, lost: this.lost, falls: this.falls };
  }

  /** Hands the browser the game to go on with. Only a game that counts is ever kept. */
  private keep(run: SavedRun | undefined): void {
    if (!this.counts) return;
    this.saved = run;
    storage.saveRun(run);
  }

  /**
   * Brings what is kept up to date with a step of the game. A checkpoint passed is a new place to
   * go on from, with everything as it is now. A game over is kept as one, with no lives and the
   * score as it ended: picked up again, it is the same choice again. Anything else is the place
   * kept before, less the lives lost since: opening the page again does not give a life back.
   */
  private keepUp(events: readonly BossEvent[]): void {
    if (!this.saved || events.length === 0) return;
    if (events.some((e) => e.type === 'checkpoint' || e.type === 'over')) {
      this.keep(runAt(this.now, this.sim, this.cost));
      return;
    }
    let run = this.saved;
    for (const e of events) {
      if (e.type === 'hit' || e.type === 'fall') run = runAfterLoss(run, this.sim.lives, e.type === 'fall');
      // A fall in the final fight puts him back at the phase's start with his lives made up, and that is a place to go on from.
      else if (e.type === 'bossBack') run = { ...run, lives: this.sim.lives };
    }
    if (run !== this.saved) this.keep(run);
  }

  /** Tells the visit counter of something a person did in a phase of the game. */
  private count(name: string): void {
    if (this.counts) counter.event(name);
  }

  private showToast(text: string, seconds = 1.2): void {
    this.toast.setText(text).setVisible(true);
    this.toastTimer = seconds;
  }

  /**
   * After the last step of a phase. Cleared: he tears the shirt and tie off, then the
   * count-up, then on to the next phase. Out of lives: a moment on GAME OVER, then the
   * choice between going on from the last checkpoint and ending the game.
   */
  private endPhase(dt: number): void {
    const before = this.ending!;
    const t = before + dt;
    this.ending = t;
    const at = (when: number): boolean => before < when && t >= when;
    if (before > 0) this.coast(dt);
    this.toast.setPosition(this.camX + VIEW / 2, 60);
    this.stickers.update(dt, this.camX);

    this.heli?.update(dt, this.camX);
    this.jaguarView?.update(dt, this.camX);
    this.diggerView?.update(dt, this.camX);
    if (this.sim.status === 'over') {
      if (at(SCENE.end.menu)) {
        this.toast.setVisible(false);
        this.over = new ContinueMenu(this, this.sim.checkpoint >= 0, this.counts);
        this.over.ui.follow(this.camX);
        intents.flush();
      }
      if (this.over) this.chooseAfterGameOver(this.over);
      return;
    }

    const p = this.sim.player;
    if (before === 0) {
      const ground = this.road ? p.y : (this.sim.groundAt(p.x) ?? p.y);
      this.hero.sync(p, p.x, ground, ground, 0);
      this.hero.act('idle');
      this.toast.setVisible(false);
      sfx('clear');
    }
    if (at(SCENE.end.celebrate)) {
      if (this.hero.outfitName === 'office') {
        sfx('rip');
        this.hero.act('rip', () => {
          this.hero.setOutfit('aloha');
          this.hero.act('celebrate');
        });
      } else {
        this.hero.act('celebrate');
      }
    }
    if (at(SCENE.end.tally)) {
      const result = this.sim.result();
      if (this.counts) storage.saveFlowers(this.level.id, result.hibiscus);
      hud.set({ score: result.total });
      const pao = this.sim.pickups.filter((k) => k.def.kind === 'pao');
      this.count(`clear-${this.levelId}`);
      this.earn(
        forPhaseClear({
          phase: this.levelId,
          boss: Boolean(this.fight || this.truck || this.jaguar || this.digger),
          whole: this.whole,
          livesLost: this.lost,
          falls: this.falls,
          secondsOverFast: this.level.fastTime === undefined ? Infinity : result.time - this.level.fastTime,
          flowers: result.hibiscus,
          flowersTotal: result.hibiscusTotal,
          pao: pao.filter((k) => k.taken).length,
          paoTotal: pao.length,
          total: result.total,
          oneGo: this.oneGo,
          everyFlower: foundEveryFlower(storage.flowers),
        }),
      );
      // A phase cleared is worth a life for the next one. It shows on the frame as its line appears.
      const next = afterClear(this.now, this.sim);
      const lives = next?.lives ?? this.sim.lives;
      // The phase is done with: what is kept from here on is the next one, or the game won.
      this.keep(next ? runFrom(next, lives) : runWon(this.now, result.total, this.found + result.hibiscus));
      this.tally = new Tally(this, result, this.fight || this.truck || this.jaguar || this.digger ? STR.tally.bossTitle : STR.tally.title, lives - this.sim.lives);
      this.tally.onReward = () => hud.set({ lives });
      this.tally.ui.follow(this.camX);
      intents.flush();
    }
    if (!this.tally) return;
    this.tally.update(dt);
    const tapped = intents.takeTap();
    if (intents.takePress('sprint') || tapped) {
      if (!this.tally.complete) this.tally.finish();
      else {
        const next = afterClear(this.now, this.sim);
        const result = this.sim.result();
        // A map that is not part of the game has nothing after it: it starts again.
        if (SIDE_MAPS.includes(this.levelId)) this.scene.start('Game', { levelId: sideMapAfter(this.levelId) });
        else if (next) this.scene.start('Game', next);
        // The game is won: what happened next, with one picture more for whoever found every hibiscus.
        else this.scene.start('Story', { tale: foundEveryFlower(storage.flowers) ? 'endingAll' : 'ending', score: result.total, phase: this.levelId, flowers: this.found + result.hibiscus, counts: this.counts, past: this.past });
      }
    }
  }

  private chooseAfterGameOver(menu: ContinueMenu): void {
    menu.update(this.time.now);
    const step = (intents.takePress('duck') ? 1 : 0) - (intents.takePress('jump') ? 1 : 0);
    if (step !== 0) {
      menu.move(step);
      sfx('blip');
    }
    const tapped = intents.takeTap();
    if (!intents.takePress('sprint') && !tapped) return;
    sfx('confirm');
    // Either way the score he had is one this game made; SHARE SCORE puts it on the board as well.
    const again = afterGameOver(this.now, this.sim, menu.choice === 'share');
    // What the game has found counts on its postcard, the flowers of this phase too.
    const flowers = this.found + this.sim.hibiscus;
    if (menu.choice === 'continue') {
      this.scene.start('Game', again);
    } else if (menu.choice === 'share') {
      // The same, by way of the board: the score is kept there and shared before the game goes on.
      this.scene.start('Initials', { score: this.sim.score, phase: this.levelId, flowers, resume: again });
    } else {
      this.scene.start('Story', { tale: 'over', score: this.sim.score, phase: this.levelId, flowers, counts: this.counts });
    }
  }

  /** The game being played, for handing it on to what comes next. */
  get now(): GameNow {
    return { levelId: this.levelId, counts: this.counts, oneGo: this.oneGo, found: this.found, past: this.past, sprung: this.sprung };
  }

  /** The points that leaving now would lose. A game that does not count has none to lose. */
  get atStake(): number {
    if (!this.counts) return 0;
    return this.tally ? this.sim.result().total : this.sim.score;
  }

  /** True while there is something to miss: from the first step of the phase to its end, one way or the other. */
  get playing(): boolean {
    return this.ending === undefined;
  }

  private lift(): Hazard | undefined {
    return this.sim.hazards.find((h) => h.kind.name === 'elevator');
  }

  /** He boards once he is level with the middle of the doors, however he got there. */
  private shouldBoardLift(): boolean {
    if (this.rodeLift || this.sim.status !== 'running') return false;
    const lift = this.lift();
    return lift !== undefined && this.sim.player.x >= lift.x + lift.kind.w / 2;
  }

  /**
   * The ride down. The game holds still while the doors shut, the floors count down
   * and the doors open again on the lobby.
   */
  private rideLift(dt: number): void {
    const lift = this.lift();
    const view = lift && this.hazardViews.get(lift);
    if (!lift || !(view instanceof LiftView)) {
      this.ride = undefined;
      return;
    }
    const L = SCENE.lift;
    const before = this.ride!;
    const t = before + dt;
    this.ride = t;
    intents.flush();
    if (before === 0) sfx('door');
    if (before < L.arrive && t >= L.arrive) sfx('ding');
    const ramp = ([from, to]: readonly [number, number]): number => Phaser.Math.Clamp((t - from) / (to - from), 0, 1);

    if (before === 0) {
      this.sim.openGate(lift);
      view.doors = lift.data.progress ?? 0;
    }
    this.hero.setAlpha(1 - ramp(L.out) + ramp(L.in));
    if (t < L.shut[1]) view.doors = Math.max(view.doors ?? 0, ramp(L.shut));
    const floors = ['12', '9', '6', '3', 'T'];
    view.setFloor(floors[Math.min(floors.length - 1, Math.floor(ramp(L.floors) * floors.length))]!);
    this.shade.setAlpha(ramp(L.dark) - ramp(L.light));
    if (before < L.arrive && t >= L.arrive) {
      this.rodeLift = true;
      this.backdrop?.setStorey(1);
      this.backdrop?.update(this.camX);
    }
    if (t >= L.open[0]) view.doors = 1 - ramp(L.open);
    if (t >= L.end) {
      view.doors = undefined;
      this.hero.setAlpha(1);
      this.shade.setAlpha(0);
      this.ride = undefined;
    }
    view.sync();
  }
}
