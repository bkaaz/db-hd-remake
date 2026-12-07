/**
 * The Aura lab's controls, one set for each mode of aura, in sections: what
 * each section owns is said under its heading, so a slider is looked for in
 * one place (owner, 2026-12-07: the groups were easy to get lost in).
 */

import type { AuraStyle } from "../../../src/fx/aura";
import type { Group } from "../../fx-lab/src/controls";

const MOTION: Group = {
  title: "Motion",
  about: "How many pictures it goes through and how long each stays up, in his frames; another seed rolls it all again.",
  controls: [{ path: "phases", label: "phases", min: 1, max: 32 }, { path: "every", label: "frames each", min: 1, max: 12 }, { path: "swap", label: "colours swap each phase", toggle: true }, { path: "seed", label: "seed", min: 1, max: 50 }],
};
const COLOURS: Group = {
  title: "Colours",
  about: "The field inside, its rim and how thick the rim is.",
  controls: [{ path: "colours.0", label: "field", colour: true }, { path: "colours.1", label: "rim", colour: true }, { path: "big.rim", label: "rim px", min: 0, max: 4 }],
};
const MIDDLES: Group = {
  title: "Middles",
  about: "The points it goes out from, marked on him: the heaps of his px, then one wherever a px of him is far from any, and one at each far end (fists, feet, hair).",
  controls: [{ path: "big.centres", label: "heaps", min: 1, max: 8 }, { path: "big.cover", label: "one within px of all of him (0: off)", min: 0, max: 40 }, { path: "big.tips", label: "one at his far ends past px (0: off)", min: 0, max: 40 }],
};

const SMALL: Group[] = [
  { title: "Outline", about: "The band close round him: its two colours and how much it rounds over his notches.", controls: [{ path: "colours.0", label: "by him", colour: true }, { path: "colours.1", label: "outside", colour: true }, { path: "smooth", label: "rounds over px", min: 0, max: 6 }] },
  {
    title: "Licks",
    about: "The small flames licking off the outline.",
    controls: [
      { path: "licks.density", label: "how many", min: 0, max: 1, step: 0.05 },
      { path: "licks.low", label: "shortest px", min: 0, max: 10 },
      { path: "licks.high", label: "tallest px", min: 0, max: 14 },
      { path: "licks.up", label: "keep to his top", min: 0, max: 1, step: 0.05 },
    ],
  },
  MOTION,
];

const BIG: Group[] = [
  { title: "Field", about: "How far the field stands off him and how much it rounds over; by his feet, less and its flames up only.", controls: [{ path: "big.spread", label: "stands off him px", min: 1, max: 20 }, { path: "big.round", label: "rounds over px", min: 0, max: 10 }, { path: "big.upFromLow", label: "flames only up near his feet", toggle: true }, { path: "big.low", label: "his lowest share counted as near them", min: 0.1, max: 0.9, step: 0.05 }, { path: "big.lowSpread", label: "stands off him px near his feet", min: 0, max: 20 }] },
  {
    title: "Flames",
    about: "The flames round the field, each from its middle.",
    controls: [
      { path: "big.flames.count", label: "how many", min: 0, max: 40 },
      { path: "big.flames.tall", label: "how tall px", min: 0, max: 16 },
      { path: "big.flames.wide", label: "how wide", min: 0.01, max: 0.2, step: 0.01 },
      { path: "big.flames.rise", label: "taller above him", min: 0, max: 3, step: 0.1 },
      { path: "big.flames.upward", label: "point up", min: 0, max: 1, step: 0.05 },
    ],
  },
  MIDDLES,
  COLOURS,
  MOTION,
];

const CANDLE: Group[] = [
  BIG[0],
  {
    title: "Candle",
    about: "A tear from each middle, and one big one round all of him they rise out of.",
    controls: [
      { path: "big.candle.width", label: "flames wide below px", min: 1, max: 24 },
      { path: "big.candle.tall", label: "how tall px", min: 0, max: 60 },
      { path: "big.candle.curve", label: "slimmer to their tip", min: 0.3, max: 4, step: 0.1 },
      { path: "big.candle.sway", label: "tips sway px", min: 0, max: 12 },
      { path: "big.candle.whole", label: "one big flame round him (0: none)", min: 0, max: 1.5, step: 0.05 },
    ],
  },
  MIDDLES,
  COLOURS,
  MOTION,
];

const FUZZ: Group[] = [
  { title: "Field", about: "How far the cloud stands off him and how much it rounds over.", controls: [{ path: "big.spread", label: "stands off him px", min: 0, max: 20 }, { path: "big.round", label: "rounds over px", min: 0, max: 10 }] },
  {
    title: "Fuzz",
    about: "Its edge fraying round each middle, and the specks floating off it.",
    controls: [
      { path: "big.fuzz.out", label: "edge frays out px", min: 0, max: 16 },
      { path: "big.fuzz.grain", label: "humps wide px", min: 1, max: 20 },
      { path: "big.fuzz.rough", label: "fine fringe", min: 0, max: 1, step: 0.05 },
      { path: "big.fuzz.specks", label: "specks", min: 0, max: 0.3, step: 0.01 },
      { path: "big.fuzz.reach", label: "specks float out px", min: 0, max: 16 },
    ],
  },
  MIDDLES,
  COLOURS,
  MOTION,
];

const COLUMN: Group[] = [
  {
    title: "Column",
    about: "A column for each middle: how it narrows up and down, its legs only outlined, the teeth and crown on it.",
    controls: [
      { path: "big.spread", label: "stands off him px", min: 0, max: 20 },
      { path: "big.column.rise", label: "narrows going up (less: taller)", min: 0.1, max: 2, step: 0.05 },
      { path: "big.column.fall", label: "narrows going down to his feet", min: 0.1, max: 4, step: 0.05 },
      { path: "big.column.legs", label: "his lowest share only outlined (legs)", min: 0, max: 0.8, step: 0.05 },
      { path: "big.column.hug", label: "outline round him px", min: 0, max: 10 },
      { path: "big.column.teeth", label: "side teeth deep px", min: 0, max: 12 },
      { path: "big.column.period", label: "side teeth every px", min: 2, max: 20 },
      { path: "big.column.crown", label: "crown spikes tall px", min: 0, max: 40 },
      { path: "big.column.spikes", label: "crown spikes", min: 1, max: 12 },
    ],
  },
  {
    title: "Flames",
    about: "The candle's tears up its sides and across its top, taller the higher.",
    controls: [
      { path: "big.column.tears.width", label: "wide below px", min: 1, max: 16 },
      { path: "big.column.tears.tall", label: "how tall px", min: 0, max: 50 },
      { path: "big.column.tears.curve", label: "slimmer to their tip", min: 0.3, max: 4, step: 0.1 },
      { path: "big.column.tears.sway", label: "tips sway px", min: 0, max: 12 },
      { path: "big.column.tears.every", label: "one every px", min: 2, max: 20 },
    ],
  },
  { title: "Streaks", about: "The streaks running up inside it.", controls: [{ path: "colours.2", label: "colour", colour: true }, { path: "big.column.streaks", label: "how many", min: 0, max: 1, step: 0.05 }, { path: "big.column.streakLen", label: "broken every px", min: 1, max: 30 }] },
  MIDDLES,
  COLOURS,
  MOTION,
];

const CONTOUR: Group[] = [
  { title: "Size", about: "How far it stands off him, px. Every length below is a share of this: one slider brings it all closer or farther.", controls: [{ path: "big.contour.size", label: "off him px", min: 1, max: 20 }] },
  {
    title: "Shape",
    about: "The band round his outline drawn up — over his head and fists, never down — and rounded over his notches.",
    controls: [
      { path: "big.contour.lift", label: "drawn up (× size)", min: 0, max: 8, step: 0.1 },
      { path: "big.contour.legs", label: "his lowest share not drawn up (legs)", min: 0, max: 0.8, step: 0.05 },
      { path: "big.contour.round", label: "rounds over (× size)", min: 0, max: 3, step: 0.1 },
    ],
  },
  {
    title: "Flames",
    about: "The candle's tears all along its edge, each born, rising and dying in turn: they run up. Lengths × size.",
    controls: [
      { path: "big.contour.flames.tall", label: "how tall", min: 0, max: 8, step: 0.1 },
      { path: "big.contour.flames.width", label: "wide below", min: 0.1, max: 3, step: 0.05 },
      { path: "big.contour.flames.every", label: "one every", min: 0.3, max: 4, step: 0.05 },
      { path: "big.contour.flames.sink", label: "start in from its edge", min: -1, max: 3, step: 0.05 },
      { path: "big.contour.flames.curve", label: "slimmer to their tip", min: 0.3, max: 4, step: 0.1 },
      { path: "big.contour.flames.sway", label: "tips sway", min: 0, max: 2, step: 0.05 },
      { path: "big.contour.flames.fan", label: "lean out from their middle", min: 0, max: 2, step: 0.05 },
      { path: "big.contour.flames.top", label: "shorter low on him", min: 0, max: 1, step: 0.05 },
    ],
  },
  { title: "Streaks", about: "The streaks running up inside it. Length × size.", controls: [{ path: "colours.2", label: "colour", colour: true }, { path: "big.contour.streaks.share", label: "how many", min: 0, max: 1, step: 0.05 }, { path: "big.contour.streaks.len", label: "how long", min: 0.2, max: 5, step: 0.1 }] },
  MIDDLES,
  COLOURS,
  MOTION,
];

const BALL: Group = {
  title: "Ball",
  about: "Farther off him it rounds out into a ball round all of him: from how many px off him it starts, by how many it is a ball; the buttons move both.",
  controls: [
    { path: "big.contour.ball.from", label: "starts at px off him", min: 0, max: 30 },
    { path: "big.contour.ball.full", label: "a ball at px off him", min: 0, max: 40 },
    { label: "both", shift: ["big.contour.ball.from", "big.contour.ball.full"] },
  ],
};

const SPIKES: Group[] = [
  CONTOUR[0],
  BALL,
  CONTOUR[1],
  {
    title: "Spikes",
    about: "Sharp spikes all along its edge, as Vegetto's charge: out of it and drawn toward straight up, each phase somewhere else. Lengths × size.",
    controls: [
      { path: "big.contour.spikes.tall", label: "how long", min: 0, max: 5, step: 0.05 },
      { path: "big.contour.spikes.width", label: "wide at their foot", min: 0.1, max: 2, step: 0.05 },
      { path: "big.contour.spikes.every", label: "one every", min: 0.3, max: 4, step: 0.05 },
      { path: "big.contour.spikes.up", label: "drawn toward straight up", min: 0, max: 1, step: 0.05 },
      { path: "big.contour.spikes.vary", label: "lengths vary", min: 0, max: 1, step: 0.05 },
      { path: "big.contour.flames.sink", label: "start in from its edge", min: -1, max: 3, step: 0.05 },
    ],
  },
  {
    title: "Spikes on him",
    about: "More spikes, on him — inside his drawing, over him — their edges and cores two colours: on and off, and their own length, width, spacing and way. Lengths × size.",
    controls: [
      { path: "big.contour.byHim.on", label: "on", toggle: true },
      { path: "big.contour.byHim.colour", label: "edges", colour: true },
      { path: "big.contour.byHim.core", label: "cores", colour: true },
      { path: "big.contour.byHim.tall", label: "how long", min: 0, max: 5, step: 0.05 },
      { path: "big.contour.byHim.width", label: "wide at their foot", min: 0.1, max: 2, step: 0.05 },
      { path: "big.contour.byHim.density", label: "how many, to 100 px of him", min: 0, max: 10, step: 0.1 },
      { path: "big.contour.byHim.rise", label: "rise as they live", min: 0, max: 10, step: 0.1 },
      { path: "big.contour.byHim.up", label: "drawn toward straight up", min: 0, max: 1, step: 0.05 },
      { path: "big.contour.byHim.vary", label: "lengths vary", min: 0, max: 1, step: 0.05 },
    ],
  },
  MIDDLES,
  COLOURS,
  MOTION,
];

const SWEEP: Group = {
  title: "Sweep",
  about: "A white band sweeping up through him, from his feet to over his head, again and again: frames a sweep, px tall, how white.",
  controls: [{ path: "sweep.every", label: "frames a sweep", min: 4, max: 120 }, { path: "sweep.tall", label: "px tall", min: 0, max: 30 }, { path: "sweep.soft", label: "px thinning out above and below", min: 0, max: 16 }, { path: "sweep.alpha", label: "how white", min: 0, max: 1, step: 0.05 }],
};

const FLASH: Group = {
  title: "Flash",
  about: "All of him flashing white now and then: frames between flashes, frames each lasts, how white.",
  controls: [{ path: "flash.every", label: "frames from one to the next", min: 2, max: 120 }, { path: "flash.frames", label: "frames it lasts", min: 0, max: 20 }, { path: "flash.alpha", label: "how white", min: 0, max: 1, step: 0.05 }],
};

const BORDER: Group[] = [
  {
    title: "Border",
    about: "Only a border round him, of one colour, the holes in his drawing filled with it; one switch puts it on and takes it off.",
    controls: [
      { path: "border.on", label: "on", toggle: true },
      { path: "border.width", label: "px wide", min: 0, max: 8 },
      { path: "border.colour", label: "colour", colour: true },
      { path: "border.round", label: "rounds over his notches px", min: 0, max: 6 },
      { path: "border.outer.width", label: "a second band outside, px", min: 0, max: 6 },
      { path: "border.outer.colour", label: "its colour", colour: true },
    ],
  },
  MOTION,
];

/** The sections for a style, by its mode: the sweep and the flash before its motion, in every one. */
export function groupsFor(style: AuraStyle | undefined): Group[] {
  const set = modeGroups(style);
  return [...set.slice(0, -1), SWEEP, FLASH, set[set.length - 1]];
}

function modeGroups(style: AuraStyle | undefined): Group[] {
  if (style?.border) return BORDER;
  const big = style?.big;
  if (!big) return SMALL;
  return big.contour?.spikes ? SPIKES : big.contour ? CONTOUR : big.column ? COLUMN : big.fuzz ? FUZZ : big.candle ? CANDLE : BIG;
}
