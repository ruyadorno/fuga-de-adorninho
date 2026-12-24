// Scenario 1, Phase 2: across the city. Out of the office door, down the street, along
// the avenue past two building sites, to the corner where the road sign says PRAIA.
//
//   node tools/levels/build-1-2.mjs
//
// Writes public/assets/levels/1-2.json, a Tiled map.
//
// The street has three floors. Awnings, the newsstand and the bus shelter are the middle
// one; balconies and the builders' planks are the top one. The upper routes cross the
// trenches without a sprint and hold the hibiscus and the extra life.
//
// Where the street forks, the pão de queijo are on the upper route only, so that one run can
// take every one of them (the sticker "Café da manhã"). `node tools/levels/every-pao.mjs 1-2`
// finds that run and writes it down for tests/every-pao.test.ts.
import { LevelBuilder } from './tiled.mjs';

const MID = 44;
const TOP = 88;

const L = new LevelBuilder('1-2', 7540, 82);

// ---------- floor, with a manhole and three trenches ----------
L.floor(-64, 1560);
L.floor(1584, 3150); // an open manhole
L.floor(3250, 4760); // roadworks: a trench only a sprint jump clears
L.floor(4784, 5420); // another manhole
L.floor(5520, 5700); // the second building site: two trenches in a row
L.floor(5800, 7740);

L.mark('spawn', 48);
L.mark('finish', 7300);
for (const x of [1480, 2180, 3040, 3640, 4700, 5310, 5900]) L.mark('checkpoint', x);

const crumbs = (x, count, up) => L.paoRow(x, count, up + 14);

// ================= THE STREET OUTSIDE =================
L.place('street', 0);

// The pavement changes from one frontage to the next, as it does on a real São Paulo
// street: the black and white São Paulo tile, Portuguese stone in waves, plain concrete.
// The busiest stretches and both building sites get the concrete, where nothing competes
// with the obstacles; the waves lead the last run down toward the beach.
const PAVEMENT = [
  ['sp', 0], ['concrete', 840], ['wave', 1440], ['concrete', 2160], ['sp', 2640], ['concrete', 3040],
  ['wave', 3700], ['sp', 4320], ['concrete', 5040], ['wave', 5900], ['sp', 6480], ['wave', 6900],
];
for (const [kind, x] of PAVEMENT) L.pavement(kind, x);
L.paoRow(140, 6);
L.hazard('cone', 300).paoArc(284, 40, 28, 4);
L.hazard('cone', 400).paoArc(384, 40, 28, 4);
L.hazard('hydrant', 520).paoArc(504, 44, 34, 4);
L.hazard('sign-board', 690).paoRow(676, 4, 8);
L.hazard('caramelo', 980).paoArc(850, 50, 34, 4);

// --- a high route over the awnings and a low route under them
L.block(1090, 24, 22, 'crate');
L.perch('awning', 1140).perch('awning', 1300);
crumbs(1152, 6, 50);
crumbs(1312, 6, 50);
L.hibiscus(1272, 112); // the first hibiscus: a jump from one awning to the next
L.hazard('cone', 1200);
L.hazard('shirt-line', 1330);

L.scenery('manhole', 1572);
L.paoArc(1544, 56, 30, 4);
L.hazard('bola', 1830).paoArc(1700, 50, 34, 4);
L.scenery('sprint-sign', 1900, 44);
L.hazard('vendor-table', 1990).paoArc(1966, 112, 44, 7);

// ================= THE AVENUE =================
L.place('avenue', 2160);
L.paoRow(2200, 4);
// --- newsstand roof, then the balconies of the old house
L.perch('banca', 2300);
L.perch('balcony', 2384, TOP).perch('balcony', 2432, TOP);
L.perch('balcony', 2524, TOP); // across a gap
crumbs(2308, 4, MID);
crumbs(2392, 6, TOP);
L.paoArc(2484, 36, 14, 3, TOP + 24);
crumbs(2532, 3, TOP);
L.hazard('hydrant', 2330);
L.hazard('sign-board', 2440);
L.hazard('barrier', 2720).paoArc(2700, 68, 38, 5);
L.hazard('caramelo', 2980).paoArc(2850, 50, 34, 4);

// --- the first building site. Low road: a sprint jump over the trench.
//     High road: scaffold, the builders' planks across, and a taller scaffold beyond.
L.scenery('sprint-sign', 3040, 44);
L.scenery('obras-sign', 3066);
L.perch('scaffold', 3086);
L.perch('plank', 3150, MID).perch('plank', 3198, MID);
L.perch('scaffold-tall', 3270);
L.perch('plank', 3334, TOP).perch('plank', 3382, TOP);
L.perch('plank', 3480, TOP); // across a gap
crumbs(3094, 9, MID);
crumbs(3278, 9, TOP);
L.paoArc(3438, 36, 14, 3, TOP + 24);
crumbs(3488, 3, TOP);
L.hibiscus(3570, TOP + 58); // the second hibiscus: a full jump off the very end of the top plank
L.hazard('barrier', 3350);
// Well past the planks: a full jump off the end of the top one, for the hibiscus, comes down before it.
L.hazard('cone', 3740);

// --- the market stretch
L.paoRow(3660, 5);
L.hazard('bola', 3930).paoArc(3800, 50, 34, 4);
L.hazard('sign-board', 4020).paoRow(4006, 4, 8);
L.scenery('sprint-sign', 4070, 44);
L.hazard('vendor-table', 4160).paoArc(4136, 112, 44, 7);
L.hazard('caramelo', 4480).paoArc(4350, 50, 34, 4);
L.perch('bus-stop', 4540);
crumbs(4550, 5, MID);
L.hazard('shirt-line', 4556);
L.scenery('manhole', 4772);
L.paoArc(4744, 56, 30, 4);
L.hazard('cone', 4880).paoArc(4864, 40, 28, 4);
L.hazard('barrier', 4980).paoArc(4960, 68, 38, 5);

// ================= THE LAST STREET =================
L.place('street', 5040);
L.paoRow(5110, 4);
L.hazard('sign-board', 5200).paoRow(5186, 4, 8);

// --- the second building site: two trenches. The high road ends in the extra life.
L.scenery('obras-sign', 5290);
L.scenery('sprint-sign', 5340, 44);
L.perch('scaffold', 5330);
L.perch('plank', 5394, MID).perch('plank', 5442, MID); // ends over the trench: jump for the tall scaffold
L.perch('scaffold-tall', 5520);
L.perch('plank', 5584, TOP);
L.perch('plank', 5680, TOP).perch('plank', 5728, TOP); // across a gap, then out over the second trench
crumbs(5338, 9, MID);
crumbs(5528, 6, TOP);
L.paoArc(5638, 36, 14, 3, TOP + 24);
crumbs(5688, 6, TOP);
L.life(5814, TOP + 58); // the extra life: a full jump off the very end of the last plank
L.scenery('sprint-sign', 5620, 44);

// --- the run to the corner
L.paoRow(5920, 4);
L.scenery('sprint-sign', 5960, 44);
L.hazard('vendor-table', 6040).paoArc(6016, 112, 44, 7);
L.hazard('caramelo', 6340).paoArc(6210, 50, 34, 4);
L.hazard('sign-board', 6420).paoRow(6406, 4, 8);
L.block(6510, 24, 22, 'crate');
L.perch('awning', 6560);
crumbs(6572, 6, 50);
L.hazard('shirt-line', 6590);
L.paoArc(6680, 90, 24, 4, 96);
L.hibiscus(6760, 112); // the third hibiscus: a sprint jump off the far end of the awning
L.hazard('bola', 7060).paoArc(6920, 50, 34, 4);
L.hazard('cone', 7150).paoArc(7134, 40, 28, 4);
L.paoRow(7200, 7);
L.scenery('praia-sign', 7350);

L.write(new URL('../../public/assets/levels/1-2.json', import.meta.url));
