// Scenario 1, Phase 1: office floor, lobby, then out the door to the street.
//
//   node tools/levels/build-1-1.mjs
//
// Writes public/assets/levels/1-1.json, a Tiled map. This script seeded the level; from
// here it can be edited either here or by hand in the Tiled editor (then stop running this).
//
// The phase teaches one move at a time: jumps only, then ducks only, then both mixed,
// then the first sprint gate, then the street with a high route and a low route.
import { LevelBuilder } from './tiled.mjs';

const L = new LevelBuilder('1-1', 7040, 62);

// ---------- floor ----------
L.floor(-64, 4640); // office and lobby
L.floor(4664, 5800); // an open manhole, then the street
L.floor(5900, 7200); // roadworks: a trench only a sprint jump clears

L.mark('spawn', 48);
L.mark('lobby', 2900);
L.mark('street', 4300);
L.mark('finish', 6800);
L.mark('checkpoint', 2912);
L.mark('checkpoint', 4324);

// ================= OFFICE =================
L.scenery('own-desk', 20);
L.paoRow(140, 6);

// --- jumps only
L.hazard('file-box', 300).paoArc(286, 44, 30, 4);
L.hazard('plant', 450).paoArc(432, 52, 42, 5);
L.hazard('desk', 600).paoRow(608, 3, 24 + 12);
L.pao(636, 204 - (204 - 70)); // a hint above the desk...
L.hibiscus(636, 112); // ...and the first hibiscus: a full jump from the desk top
L.hazard('file-box', 770).hazard('file-box', 787).paoArc(756, 62, 46, 5);

// --- ducks only
L.paoRow(900, 3);
L.hazard('lamp', 980).paoRow(964, 4, 8);
L.hazard('lamp', 1100).paoRow(1084, 4, 8);
L.hazard('cabinet', 1230).paoRow(1214, 5, 8);
L.hazard('printer', 1380).paoRow(1370, 5, 8);

// --- both mixed
L.paoRow(1500, 4);
L.hazard('rolling-chair', 1700).paoArc(1610, 50, 34, 4);
L.hazard('lamp', 1800).paoRow(1784, 4, 8);
L.hazard('desk', 1920).paoRow(1928, 3, 24 + 12);
L.hazard('coworker', 2140).paoArc(2060, 56, 46, 5);
L.hazard('coworker-high', 2330).paoRow(2262, 4, 8);
L.hazard('file-box', 2440).paoArc(2426, 44, 30, 4);
L.hazard('lamp', 2560).paoRow(2544, 4, 8);

// --- the first sprint gate: the elevator is closing
L.scenery('sprint-sign', 2660, 44);
L.scenery('exit-sign', 2760);
L.paoRow(2700, 9, 14, 18);
L.hazard('elevator', 2850);

// ================= LOBBY =================
L.paoRow(2960, 5);
L.hazard('wet-sign', 3120).paoArc(3104, 44, 30, 4);
L.hazard('plant', 3260).paoArc(3242, 52, 42, 5);
L.scenery('sprint-sign', 3300, 44);
L.paoRow(3340, 8, 14, 18);
L.hazard('turnstile', 3490);
L.hazard('coworker-high', 3680).paoRow(3610, 4, 8);
// a sofa to land on, and the second hibiscus: a sprint jump off its far end
L.hazard('sofa', 3790).paoRow(3800, 3, 20 + 12);
L.paoArc(3850, 90, 62, 5, 40);
L.hibiscus(3905, 108);
L.hazard('wet-sign', 3990);
L.scenery('sprint-sign', 3940, 44);
L.paoRow(4010, 6, 14, 18);
L.hazard('turnstile', 4130);
L.scenery('glass-doors', 4270);

// ================= STREET =================
L.paoRow(4340, 4);
L.hazard('cone', 4430).paoArc(4414, 40, 28, 4);
L.hazard('cone', 4530).paoArc(4514, 40, 28, 4);
L.scenery('manhole', 4652);
L.paoArc(4624, 56, 30, 4);
L.hazard('caramelo', 4920).paoArc(4790, 50, 34, 4);
L.hazard('sign-board', 5010).paoRow(4996, 4, 8);
L.scenery('sprint-sign', 5080, 44);
L.hazard('vendor-table', 5170).paoArc(5146, 112, 44, 7);

// --- a high route over the awnings and a low route under them
L.block(5330, 24, 22, 'crate');
L.platform(5380, 104, 50, 'awning');
L.platform(5540, 104, 50, 'awning');
L.paoRow(5392, 6, 50 + 14);
L.paoRow(5552, 6, 50 + 14);
L.hibiscus(5512, 112); // the third hibiscus: a jump from one awning to the next
L.hazard('sign-board', 5430).paoRow(5416, 4, 8); // the low route
L.hazard('cone', 5520);
L.hazard('cone', 5610);

// --- roadworks
L.scenery('obras-sign', 5750);
L.scenery('sprint-sign', 5700, 44);
L.paoArc(5800, 108, 46, 7);

// --- last stretch to the corner
L.paoRow(5930, 4);
L.hazard('vendor-table', 6060).paoArc(6036, 112, 44, 7);
L.hazard('cone', 6230).paoArc(6214, 40, 28, 4);
L.hazard('sign-board', 6330).paoRow(6316, 4, 8);
L.hazard('caramelo', 6640).paoArc(6490, 50, 34, 4);
L.paoRow(6660, 7);
L.scenery('praia-sign', 6850);

L.write(new URL('../../public/assets/levels/1-1.json', import.meta.url));
