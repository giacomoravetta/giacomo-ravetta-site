/**
 * Glyph field: the background of the Home hero, seen as water from above. The surface is a
 * grid of the code characters the slogan glitches through (`01<>/[]{}#*=+-_`), in faint
 * see-through ink. It is full from edge to edge (no empty stretches), and a swell runs
 * through it: crest lines of darker, restless characters travelling down the screen, with
 * paler, sparser troughs between them. It runs on under the slogan too, which is a black
 * plate with its letters cut out, so the sea shows through them.
 *
 * Whales swim underneath it: a rigged 3D model of a sperm whale (`whale-model.ts`), seen
 * from above and drawn finely (one whale pixel per CSS pixel): dithered, shaded smoothly
 * with the light, inside a solid outline, with its eye, at every distance alike. Its spine bends with each tail stroke and into its turns, its side fins scull.
 * Under water they are faint, smaller and fainter the deeper, and each keeps changing
 * depth in its own slow rhythm, tipping its snout up or down as it rises or sounds: at
 * the bottom of the sea it is gone from sight altogether, and comes back. The characters
 * lie over them. Every few seconds one breaches, the way a real whale does, anywhere but
 * behind the slogan (see `leap`). A jump only ever starts from a whale that is already
 * out of sight on the sea bed (it never dives for it in view): it turns upright there
 * and comes straight up, snout first at the viewer, a small shape that
 * grows and darkens as it climbs with fast strokes; it bursts out head first until two
 * thirds of it are in the air, rolls onto its side with its back arched and its fins
 * spread, and falls flat. Whatever part of it is above the water line is dark and covers
 * the characters, the rest stays faint beneath them; it throws a shadow on the water, and
 * the surface splashes where the head comes through and, harder, where the body lands.
 * It comes down the way it went up in reverse: it falls faster and faster onto its side,
 * hits the water, is carried well under by its own weight, nose down, and only then
 * levels out, rights itself and rises back to its depth.
 * Spray flies from a landing: square drops on the whales' pixel grid.
 * (A spout when a whale lay at the surface was tried and removed at Giacomo's request.)
 * (A whale drawn from formulas came first, and code fish before that.)
 *
 * Nothing follows the mouse, and there are no rings from the slogan's glitch or from
 * clicks (both tried and removed at Giacomo's request, 2026-12-02; fish came before the
 * whales).
 *
 * The opening is always the same (`openingPod`): every load of the page starts with a
 * really big whale jumping beside the slogan, and as it falls back the rest of its pod
 * comes up out of the deep in the bottom left corner and migrates to the top right, one
 * of them passing right under the slogan, the big whale going with them. Places, sizes, courses and times are
 * written down, not drawn by chance. After that each whale goes its own way and chance
 * takes over: depths, jumps, and the whales that swim in to replace those that leave.
 *
 * Timing: the whales and the spray are drawn on every frame, so they glide; the
 * characters are redrawn on a layer of their own about twenty times a second (they are
 * meant to tick). The clock only runs while frames are drawn, and a change of size (a
 * phone's address bar, the font arriving) rebuilds the grid without starting the whales
 * over.
 *
 * Dependency-free: three canvases stacked in the page (the model's WebGL canvas, the
 * characters, and a top layer for what is out of the water), so that an ordinary frame
 * copies nothing between them; see `step`.
 * No whales until the model is in, or if WebGL is missing.
 * `still`: one frame, no movement (reduced motion). Previews: `?t=<seconds>` freezes the
 * drift at that moment; `?breach=<0..1>` also shows one whale that far through a breach;
 * `?opening=<seconds>` shows the opening as it stands at that second.
 */

import { loadWhaleRenderer, type WhalePose, type WhaleRenderer } from "./whale-model";

const GLYPHS = "01<>/[]{}#*=+-_";
/** Seconds between steps. */
const STEP = 0.05;
/** Ink: characters in the troughs, on the crests of the swell, and lit ones (splash). */
const FAINT = 0.15;
const CREST = 0.3;
const LIT = 0.62;
/** How much of its heat a cell keeps per step (how long a splash lingers). */
const COOLING = 0.86;
/** Splash: ring speed (cells per second), ring width and how far it gets, in cells. */
const RING_SPEED = 13;
const RING_WIDTH = 1.5;
const SPLASH_OUT = 3.5;
const SPLASH_BACK = 8;
/** In parts of a jump: how long before the head comes through the water heaves over it,
 *  how long after the landing the water jumps up again, and how long the foam stays. */
const SWELLING = 0.07;
const AGAIN = 0.085;
const FOAM = 0.16;

/** Whales. Ink under water (at the surface; it thins with depth) and in the air; the shadow on the water. */
const WATER_INK = 0.36;
const AIR_INK = 0.94;
const SHADOW_INK = 0.16;
/** A jump: how long it lasts (s). */
const BREACH = 9;
/** How deep (0..1) a whale has to be to be out of sight: a jump only starts from there. */
const UNSEEN = 0.9;
/** The depth it settles at after a jump, and the fastest its depth changes (per second). */
const AFTER_JUMP = 0.28;
const DEPTH_RATE = 0.05;
/** Height of the sea bed, in half-lengths of a whale under the surface: down there nothing shows. */
const SEA_BED = -2.4;
/** Seconds between one whale's jumps: at least, and the random extra. */
const BREACH_EVERY = 9;
const BREACH_SPREAD = 9;

/**
 * A value that moves through keyframes `[moment, value]` on one smooth curve (a monotone
 * cubic): its speed carries across every key, so nothing stops and starts on the way,
 * and it never swings past a key. It rests at the first and last key, at a key marked
 * "hold", and wherever it turns back.
 */
type Key = [number, number, "hold"?];
function through(k: number, keys: Key[]) {
  const last = keys.length - 1;
  if (k <= keys[0][0]) return keys[0][1];
  if (k >= keys[last][0]) return keys[last][1];
  let i = 0;
  while (k > keys[i + 1][0]) i++;
  const slope = (j: number) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
  const speed = (j: number) => {
    if (j === 0 || j === last || keys[j][2] === "hold") return 0;
    const before = slope(j - 1);
    const after = slope(j);
    if (before * after <= 0) return 0;
    const h0 = keys[j][0] - keys[j - 1][0];
    const h1 = keys[j + 1][0] - keys[j][0];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / before + (h1 + 2 * h0) / after);
  };
  const h = keys[i + 1][0] - keys[i][0];
  const u = (k - keys[i][0]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * keys[i][1] +
    (u3 - 2 * u2 + u) * h * speed(i) +
    (-2 * u3 + 3 * u2) * keys[i + 1][1] +
    (u3 - u2) * h * speed(i + 1)
  );
}
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * The height of a jumping whale's middle, worked out rather than keyed, so that it moves
 * as a heavy body does (moments are 0..1 of the jump, heights half-lengths above the
 * surface). Three stretches, each starting at the speed the last one ended with:
 *   the climb    from rest on the sea bed, speeding up evenly under its own strokes
 *                until the head is well out (`PUSH_TO`);
 *   the flight   one parabola: fastest as it leaves, slowing to the top (`APEX`, about
 *                two thirds of the body out), falling back as fast as it rose;
 *   the plunge   it enters at the speed it fell with and the water slows it, down to
 *                the depth it settles at.
 * When the snout comes through (`BREACH_OUT`) and when the body lands (`BREACH_LAND`)
 * follow from this, so the splashes are where and when the water is really broken.
 */
const JUMP_TURN = 0.06;
const JUMP_CLIMB = 0.3;
const PUSH_TO = -0.6;
const APEX = 0.36;
const LAND_AT = 0.06;
const DRAG = 14;
const CLIMB = PUSH_TO - SEA_BED;
const EXIT_SPEED = (2 * CLIMB) / JUMP_CLIMB;
const GRAVITY = EXIT_SPEED ** 2 / (2 * (APEX - PUSH_TO));
const JUMP_PUSH = JUMP_TURN + JUMP_CLIMB;
const JUMP_APEX = JUMP_PUSH + EXIT_SPEED / GRAVITY;
const BREACH_OUT = JUMP_TURN + JUMP_CLIMB * Math.sqrt((-1 - SEA_BED) / CLIMB);
const BREACH_LAND = JUMP_APEX + Math.sqrt((2 * (APEX - LAND_AT)) / GRAVITY);
const LAND_SPEED = GRAVITY * (BREACH_LAND - JUMP_APEX);
const AFTER = -0.3 + AFTER_JUMP * (SEA_BED + 0.3);
function rise(k: number) {
  if (k <= JUMP_TURN) return SEA_BED;
  if (k < JUMP_PUSH) return SEA_BED + CLIMB * ((k - JUMP_TURN) / JUMP_CLIMB) ** 2;
  if (k < BREACH_LAND) {
    const air = k - JUMP_PUSH;
    return PUSH_TO + EXIT_SPEED * air - (GRAVITY * air * air) / 2;
  }
  const wet = k - BREACH_LAND;
  const above = LAND_AT - AFTER;
  return AFTER + (above + (DRAG * above - LAND_SPEED) * wet) * Math.exp(-DRAG * wet) * (1 - smooth((k - 0.85) / 0.15));
}

/**
 * Snout towards the viewer (radians) through a jump. Upright for the climb; it starts to
 * lean with the last strokes, and then goes over like a falling mast, slowly at first and
 * ever faster, its tail still in the water, until it lands, head and chest first, the
 * tail still down in the water behind; the
 * water stops the turn, its head dips under, and it levels.
 */
/** It rolls as it goes over, lands on its side, stays so while it sinks, and rights itself
 *  afterwards (radians, to one side or the other). */
const ROLL: Key[] = [[0, 0], [0.38, 0, "hold"], [0.47, 0.3], [0.55, 0.95], [BREACH_LAND, 1.5], [0.68, 1.6, "hold"], [0.8, 1.35], [0.93, 0.3], [1, 0]];
/** How far behind its middle the flukes are (half-lengths). */
const TAIL = 1.15;
const UPRIGHT = 1.5;
const PITCH: Key[] = [
  [0, 0],
  [JUMP_TURN, UPRIGHT, "hold"],
  [0.26, UPRIGHT, "hold"],
  [0.34, 1.36],
  [0.44, 1.16],
  [0.52, 0.84],
  [0.57, 0.5],
  [BREACH_LAND, 0.3],
  [0.68, 0.02],
  [0.76, -0.16],
  [0.9, -0.05],
  [1, 0],
];
/** How fast that is changing (per jump). */
const tipping = (k: number) => (through(k + 0.004, PITCH) - through(k - 0.004, PITCH)) / 0.008;
/** It goes over about a point this far behind its middle (half-lengths), not about its
 *  middle: so, leaning forward, the whole body is carried forward. */
const PIVOT = 0.4;
/** How far forward of its place a jumping whale is drawn (half-lengths). */
const carried = (k: number) => (k < JUMP_TURN ? 0 : PIVOT * (Math.cos(through(k, PITCH)) - Math.cos(UPRIGHT)));
/** The blow of the landing, running down the body and dying away: 0 before joint `j` feels it. */
function jolt(k: number, j = 0) {
  const since = k - BREACH_LAND - j * 0.004;
  return since <= 0 ? 0 : Math.exp(-since / 0.045) * Math.sin((since / 0.075) * Math.PI * 2);
}

/**
 * The opening: first the jump, then the migration. The big whale (the first here) is on
 * the sea bed when the page opens and jumps at once, beside the slogan. As it falls
 * back, the rest of the pod comes up out of the deep in the bottom left corner and
 * crosses to the top right, the whole way, one of them passing under the slogan; the big
 * whale goes with them.
 * The whales are of very different sizes (the smallest a third of the biggest) and none
 * moves in step with another: each has its own pace, its own phase (the way its course
 * wanders, its sway, its fins) and a tail stroke as quick as it is small.
 * Per whale: where it starts (fractions of the hero), its size beside a usual whale, its
 * pace beside the usual one, its phase, and its depth by the second (`[second, depth]`; 1 is the sea bed, out of sight). A whale
 * waits where it is until its first second. Phones get the first three.
 */
// Depths: 1 is the sea bed; a little under 0 the whale swims at the surface, its back out
// of the water. After the jump the whole pod migrates like that: part of each body above
// the surface, dark and covering the characters, the rest faint beneath them, rising and
// dipping a little as it goes.
// `phone`: where it starts on a narrow screen, where the course is steep and each whale
// needs a lane of its own across it to keep clear of the others.
const OPENING: { x: number; y: number; phone?: { x: number; y: number }; size: number; pace: number; phase: number; depth: Key[] }[] = [
  { x: 0.61, y: 0.86, size: 1.38, pace: 1.4, phase: 2, depth: [[0, 1], [9, 0.28], [12.5, -0.1], [22, -0.11]] },
  { x: 0.14, y: 0.9, phone: { x: 0.02, y: 0.64 }, size: 1, pace: 2, phase: 0.6, depth: [[4.5, 1], [9.5, -0.09], [22, -0.12]] },
  { x: 0.03, y: 0.68, phone: { x: 0.78, y: 0.93 }, size: 0.45, pace: 2.7, phase: 4.1, depth: [[6.4, 1], [9.8, -0.1], [22, -0.08]] },
  { x: 0.3, y: 1, size: 0.68, pace: 2.3, phase: 5.3, depth: [[5.4, 1], [10.6, -0.08], [22, -0.11]] },
];
/** The big whale's size on a phone, where it jumps there (fractions of the hero), and when
 *  chance takes over (s). */
const OPENING_BIG_ON_PHONE = 1.3;
const OPENING_JUMP_ON_PHONE = { x: 0.38, y: 0.89 };
const OPENING_ENDS = 22;

/**
 * A tail stroke is a wave running down the spine from the chest: how much each joint
 * swings (radians; little near the chest, most at the tail stock), and how far behind the
 * chest it is in the stroke (radians of it). The last joint is the flukes on their stock:
 * they do not follow the wave, they feather, a quarter of a stroke behind the tail's own
 * rise and fall, trailing edge giving way to the water.
 */
const STROKE = [0.012, 0.03, 0.05, 0.075, 0.1, 0.12, 0.13, 0.26];
const STROKE_LAG = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 3.9];

/** A drop of spray (thrown up where a whale breaks the water): where it is and how fast it goes (CSS pixels), when it was thrown and how long it lasts. */
interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  /** 0..1, fixed: decides when in its life it winks out, and its size. */
  seed: number;
  /** A character of the sea thrown into the air (its number in `GLYPHS`), not a drop of water. */
  char?: number;
}

interface Whale {
  /** Middle of the whale, in CSS pixels, and where it is heading (radians). */
  x: number;
  y: number;
  heading: number;
  /** The course it wanders around, its speed (pixels per second) and half its length (pixels). */
  course: number;
  speed: number;
  half: number;
  /** 0 shallow .. 1 on the sea bed (it drifts towards `sound`, never fast), how fast it is
   *  changing (per second), and its own offset in time. */
  depth: number;
  sinking: number;
  phase: number;
  /** The offset of its depth rhythm (`sound`). */
  beat: number;
  /** In the opening: its depth by the clock, and when it is to jump whatever else (-1: not). */
  script?: Key[];
  jumpAt: number;
  /** How far its heading strays either side of its course (radians). */
  wander: number;
  /** How quick its tail stroke is beside the usual: small whales beat faster. */
  tempo: number;
  /** Where it is in its tail stroke (radians; it runs faster in a jump). */
  stroke: number;
  /** How far it has turned off its way to keep clear of another whale (radians), and how
   *  it is being crowded this moment: sideways and from ahead or behind (-1..1). */
  veer: number;
  crowd: { side: number; along: number };
  /** How hard it is swimming, 0 gliding .. 1 stroking: whales stroke for a while and then
   *  glide, work to rise and let themselves sink. It only ever changes gradually. */
  effort: number;
  /** When it next breaches, when the current breach began (-1: none), and which splashes are done. */
  nextBreach: number;
  breachStart: number;
  splashed: number;
}

export interface GlyphField {
  stop(): void;
}

export function initGlyphField(
  hero: HTMLElement,
  quote: HTMLElement,
  canvas: HTMLCanvasElement,
  { still = false }: { still?: boolean } = {},
): GlyphField {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {} };

  const params = new URLSearchParams(location.search);
  const breachAt = params.has("breach") ? Math.min(1, Math.max(0, Number(params.get("breach")) || 0)) : null;
  // A frozen breach needs a moment later than a breach is long (its start must not be negative).
  const frozenAt = params.has("t") ? Math.max(Number(params.get("t")) || 0, breachAt !== null ? BREACH : 0) : breachAt !== null ? 10 : null;
  const openingAt = params.has("opening") ? Math.max(0, Number(params.get("opening")) || 0) : null;
  const frozen = still || frozenAt !== null || openingAt !== null;

  let cell = 24; // CSS pixels
  let pixel = 2; // a drop of spray, CSS pixels
  let fine = 1; // whale pixels per CSS pixel
  let cols = 0;
  let rows = 0;
  let builtW = 0;
  let builtH = 0;
  let ink = "#000";
  let inkRgb: [number, number, number] = [0, 0, 0];
  let model: WhaleRenderer | null = null;
  let font = "";
  /** Per cell: how easily it shows, its heat, its character, and how clear of the slogan it is. */
  let threshold = new Float32Array(0);
  let heat = new Float32Array(0);
  let glyph = new Uint8Array(0);
  let open = new Float32Array(0);
  /** Per cell: until when (s) its character is away, thrown out by a landing. */
  let gone = new Float32Array(0);
  let splitTimer = 0;
  let family = "monospace";
  /** The slogan's box, in CSS pixels within the hero. */
  let slogan = { left: 0, right: 0, top: 0, bottom: 0 };

  let pod: Whale[] = [];
  let spray: Drop[] = [];
  /** When the whales started moving (their model was in): the opening counts from here. -1: not yet. */
  let opened = -1;
  let rings: { x: number; y: number; t0: number; reach: number }[] = [];
  let alive = true;
  let visible = true;
  let raf = 0;
  /** The field's own clock (s): it only runs while frames are drawn, so nothing jumps
   *  ahead after the hero was off screen or the tab in the background. */
  let clock = 0;
  let lastFrame = 0;
  let lastTide = -1;
  let lastT = 0;
  /** The characters are drawn on a layer of their own, renewed at their own slower beat. */
  const surface = document.createElement("canvas");
  const sea = surface.getContext("2d")!;
  // It goes in the page, under this module's canvas and styled like it.
  surface.className = canvas.className;
  surface.setAttribute("aria-hidden", "true");
  canvas.before(surface);
  /** Whether the top canvas has anything on it (it is only cleared when it has). */
  let painted = true;
  /** Frame cost (ms, smoothed), whether the device is struggling, and the frame toggle used then. */
  let cost = 0;
  let labouring = false;
  let turn = false;
  let resizeTimer = 0;

  const pick = () => Math.floor(Math.random() * GLYPHS.length);

  /**
   * Where the sea shows. It runs on under the slogan, right up to the black bars behind
   * its lines; behind the bars themselves there are no characters, so none show inside
   * the letters, which are cut out of the bars: the words are the colour wash alone
   * (Giacomo, 2026-12-03). The slogan's whole box is kept too: no jump there.
   */
  function clearing() {
    const box = hero.getBoundingClientRect();
    const q = quote.getBoundingClientRect();
    slogan = { left: q.left - box.left, right: q.right - box.left, top: q.top - box.top, bottom: q.bottom - box.top };
    // The bars: each line's mask once the slogan is split, the text's own line boxes before.
    const masks = quote.querySelectorAll(".hero-plate");
    const bars = masks.length
      ? Array.from(masks, (mask) => mask.getBoundingClientRect())
      : Array.from(quote.querySelector(".hero-plate-text")?.getClientRects() ?? []);
    // A character counts as behind a bar if any of it could be.
    const reach = cell * 0.45;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cx = box.left + (x + 0.5) * cell;
        const cy = box.top + (y + 0.5) * cell;
        const hidden = bars.some((bar) => cx > bar.left - reach && cx < bar.right + reach && cy > bar.top - reach && cy < bar.bottom + reach);
        open[y * cols + x] = hidden ? 0 : 1;
      }
    }
    lastTide = -1;
  }

  function build() {
    const dpr = window.devicePixelRatio || 1;
    const box = hero.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(quote).fontSize);
    cell = Math.round(Math.min(26, Math.max(16, fontSize * 0.2)));
    // One whale pixel per CSS pixel: between the chunky 2-pixel whales of before and the
    // full device resolution tried after them, which Giacomo found a little too fine.
    // The spray keeps its coarse 2-pixel drops.
    pixel = 2;
    fine = 1;
    const before = { w: builtW, h: builtH };
    builtW = box.width;
    builtH = box.height;
    for (const [layer, context] of [
      [canvas, ctx!],
      [surface, sea],
    ] as const) {
      layer.width = Math.round(box.width * dpr);
      layer.height = Math.round(box.height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    lastTide = -1;
    cols = Math.ceil(box.width / cell);
    rows = Math.ceil(box.height / cell);
    ink = getComputedStyle(hero).color;
    const parts = ink.match(/[\d.]+/g)?.slice(0, 3).map((n) => Number(n) / 255);
    if (parts?.length === 3) inkRgb = parts as [number, number, number];
    family = getComputedStyle(quote).fontFamily;
    font = `${Math.round(cell * 0.82)}px ${family}`;

    const n = cols * rows;
    threshold = new Float32Array(n);
    heat = new Float32Array(n);
    glyph = new Uint8Array(n);
    open = new Float32Array(n);

    gone = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      threshold[i] = Math.random();
      glyph[i] = pick();
    }
    clearing();

    rings = [];
    spray = [];
    // The preview of the opening is played through again on the new grid, splashes and all.
    if (openingAt !== null) pod = [];
    if (pod.length) {
      // A new size (a phone's address bar sliding away, a rotated screen, the font
      // arriving) must not start the whales over: they stay, moved in proportion.
      for (const whale of pod) {
        whale.x *= builtW / before.w;
        whale.y *= builtH / before.h;
      }
      return;
    }
    // Live, the page opens on the written pod; a still frame or a preview shows usual whales.
    pod = frozen && openingAt === null ? Array.from({ length: usualPod() }, (_, k) => spawn(true, k)) : openingPod();
    if (openingAt !== null) {
      // Preview: play the opening through to that second, unseen, and show where it has got to.
      opened = -1;
      for (let at = 0; at <= openingAt; at += 1 / 30) {
        swim(at, 1 / 30);
        drift(at, 1 / 30);
      }
    }
    if (breachAt !== null) {
      // Preview: the first whale in open water, bottom right, part-way through a breach.
      Object.assign(pod[0], { x: builtW * 0.74, y: builtH * 0.76, heading: Math.PI * 0.92, depth: 1 });
      pod[0].breachStart = (frozenAt ?? 0) - breachAt * BREACH;
    }
  }

  /** How many whales the sea holds once chance has taken over. */
  const usualPod = () => (builtW > 900 ? 3 : 2);

  /** The pod of the opening: nothing here is left to chance. */
  function openingPod(): Whale[] {
    const wide = builtW > 900;
    const usual = Math.min(300, Math.max(105, builtW * 0.2));
    // From the bottom left corner to the top right one, whatever the shape of the screen.
    const course = -Math.atan2(builtH, builtW);
    return OPENING.slice(0, wide ? 4 : 3).map((part, k) => {
      const big = k === 0;
      const at = wide ? part : big ? OPENING_JUMP_ON_PHONE : (part.phone ?? part);
      return {
        x: builtW * at.x,
        y: builtH * at.y,
        heading: course,
        course,
        speed: (14 + builtW * 0.014) * part.pace,
        half: usual * (big && !wide ? OPENING_BIG_ON_PHONE : part.size),
        depth: part.depth[0][1],
        sinking: 0,
        phase: part.phase,
        // They hold their course closely, so each stays in its lane and none runs into another.
        wander: 0.07,
        tempo: 1 / Math.sqrt(part.size),
        beat: 11 + k * 23,
        script: part.depth,
        // The big whale jumps the moment the whales are there.
        jumpAt: big ? 0 : -1,
        stroke: k * 1.7,
        effort: 1,
        veer: 0,
        crowd: { side: 0, along: 0 },
        nextBreach: OPENING_ENDS + k * 5,
        breachStart: -1,
        splashed: 0,
      };
    });
  }

  /** A new whale: anywhere on screen at the start, later just outside the edge it comes in from. */
  function spawn(onScreen: boolean, k = 0): Whale {
    const right = Math.random() < 0.5;
    const course = (right ? 0 : Math.PI) + (Math.random() - 0.5) * 0.5;
    // A sperm whale is slim from above: longer than the drawn whale was, to carry the same weight.
    // Whales of very different sizes: from under half a usual one to a quarter more.
    const size = 0.42 + Math.random() ** 1.3 * 0.85;
    const half = Math.min(300, Math.max(105, builtW * 0.2)) * size;
    return {
      x: onScreen ? builtW * (0.15 + Math.random() * 0.7) : right ? -half : builtW + half,
      y: builtH * (0.12 + Math.random() * 0.76),
      heading: course,
      course,
      speed: (14 + builtW * 0.014) * (0.8 + Math.random() * 0.5),
      half,
      depth: Math.random(),
      sinking: 0,
      phase: Math.random() * 100,
      beat: Math.random() * 100,
      wander: 0.28,
      tempo: (0.85 + Math.random() * 0.3) / Math.sqrt(size),
      jumpAt: -1,
      stroke: Math.random() * 6,
      effort: 0.4 + Math.random() * 0.6,
      veer: 0,
      crowd: { side: 0, along: 0 },
      // The first one soon after the page opens, so a visitor sees a breach.
      nextBreach: lastT - Math.max(0, opened) + (onScreen && k === 0 ? 4 : BREACH_EVERY * 0.6 + Math.random() * BREACH_SPREAD),
      breachStart: -1,
      splashed: 0,
    };
  }

  /** A whale's depth at `t`: it rises and sounds in its own slow rhythm, never quite regular. */
  function sound(whale: Whale, t: number) {
    const a = Math.sin(t * 0.16 + whale.beat);
    const b = Math.sin(t * 0.07 + whale.beat * 1.7);
    return Math.min(1, Math.max(0, 0.5 + 0.55 * a + 0.2 * b));
  }

  /** How far through a jump a whale is at `t` (0..1), or -1 if it is just swimming. */
  function leaping(whale: Whale, t: number) {
    if (whale.breachStart < 0) return -1;
    const k = (t - whale.breachStart) / BREACH;
    return k <= 0 || k >= 1 ? -1 : k;
  }

  /**
   * Can the whale jump here? Its middle has to be on screen and not under the slogan
   * (the jump is the darkest thing in the hero: it must not sit behind the text).
   */
  function canBreach(whale: Whale) {
    const edge = whale.half * 0.5;
    if (whale.x < edge || whale.x > builtW - edge || whale.y < edge * 0.6 || whale.y > builtH - edge * 0.6) return false;
    // Clear of the slogan both where it comes up and where it comes down.
    const down = middle(whale, BREACH_LAND);
    return [whale, down].every((at) => {
      const dx = Math.max(slogan.left - at.x, 0, at.x - slogan.right);
      const dy = Math.max(slogan.top - at.y, 0, at.y - slogan.bottom);
      return Math.hypot(dx, dy) > whale.half * 0.85;
    });
  }

  /** Light the characters within `reach` cells of a spot (white water), strongest in the middle. */
  function churn(px: number, py: number, reach: number, strength: number) {
    const x = px / cell;
    const y = py / cell;
    for (let cy = Math.max(0, Math.floor(y - reach)); cy < Math.min(rows, y + reach); cy++) {
      for (let cx = Math.max(0, Math.floor(x - reach)); cx < Math.min(cols, x + reach); cx++) {
        const d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y) / reach;
        if (d < 1) heat[cy * cols + cx] = Math.max(heat[cy * cols + cx], (1 - d * d) * strength * (0.6 + Math.random() * 0.4));
      }
    }
  }

  /** Throw `count` drops from around a spot: `aim` (radians) is where most go, `fan` how widely they scatter around it. */
  function throwSpray(t: number, px: number, py: number, count: number, scatter: number, aim: number, fan: number, speed: number, life = 1) {
    for (let i = 0; i < count; i++) {
      const way = aim + (Math.random() - 0.5) * fan;
      const fast = speed * (0.35 + Math.random());
      const from = Math.random() * Math.PI * 2;
      const off = Math.random() * scatter;
      spray.push({
        x: px + Math.cos(from) * off,
        y: py + Math.sin(from) * off,
        vx: Math.cos(way) * fast,
        vy: Math.sin(way) * fast,
        born: t,
        life: life * (0.5 + Math.random() * 0.9),
        seed: Math.random(),
      });
    }
  }

  /** Where a jumping whale's middle is drawn: it is carried forward as it goes over (`carried`). */
  function middle(whale: Whale, k: number) {
    const forward = k < 0 ? 0 : carried(k) * whale.half;
    return { x: whale.x + Math.cos(whale.heading) * forward, y: whale.y + Math.sin(whale.heading) * forward };
  }

  /** The head comes through: a ring, white water, and spray thrown out all round. */
  function splashOut(whale: Whale, t: number) {
    const { x, y } = middle(whale, BREACH_OUT);
    rings.push({ x: x / cell, y: y / cell, t0: t, reach: SPLASH_OUT });
    churn(x, y, (whale.half / cell) * 0.4, 1);
    throwSpray(t, x, y, 44, whale.half * 0.12, 0, Math.PI * 2, whale.half * 0.7, 0.8);
  }

  /**
   * The body lands, and the sea is thrown open: the characters where it comes down are
   * flung out of their places, up towards the viewer and outwards (most to the side it
   * falls on), leaving a hole the shape of the body; the hole closes from its edge inwards
   * in under a second, the characters falling back each light the spot they land on, and
   * as it closes the water jumps up again (`splashAgain`). Round it, rings run out over
   * the surface, and a crown of water drops flies from the whole length of the body.
   */
  function splashBack(whale: Whale, t: number) {
    const { x, y } = middle(whale, BREACH_LAND);
    const cos = Math.cos(whale.heading);
    const sin = Math.sin(whale.heading);
    const side = whale.phase % 2 < 1 ? 1 : -1;
    for (const [delay, reach] of [[0, 1], [0.22, 1.45], [0.5, 1.9]]) rings.push({ x: x / cell, y: y / cell, t0: t + delay, reach: SPLASH_BACK * reach });
    // The hole: as long as most of the body, as wide as it and a little more.
    const long = whale.half * 0.92;
    const wide = whale.half * 0.36;
    const span = Math.ceil(long / cell) + 1;
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    for (let gy = Math.max(0, cy - span); gy < Math.min(rows, cy + span + 1); gy++) {
      for (let gx = Math.max(0, cx - span); gx < Math.min(cols, cx + span + 1); gx++) {
        const dx = (gx + 0.5) * cell - x;
        const dy = (gy + 0.5) * cell - y;
        const along = dx * cos + dy * sin;
        const across = dy * cos - dx * sin;
        const d = Math.hypot(along / long, across / wide);
        const i = gy * cols + gx;
        if (d < 1) {
          // A ragged edge; the middle stays open longest.
          gone[i] = t + 0.2 + (1 - d) * 0.75 + Math.random() * 0.12;
          heat[i] = 1;
          if (open[i] > 0 && Math.random() < 0.55) {
            const out = across === 0 ? side : Math.sign(across);
            // Away from the body's line, a little forwards; further and higher on the side it falls on.
            const way = whale.heading + out * (Math.PI / 2 - 0.3) + (Math.random() - 0.5) * 1.1;
            const fast = whale.half * (0.5 + Math.random() * 0.9) * (out === side ? 1.35 : 0.85);
            spray.push({ x: x + dx, y: y + dy, vx: Math.cos(way) * fast, vy: Math.sin(way) * fast, born: t, life: 0.75 + Math.random() * 0.7, seed: Math.random(), char: glyph[i] });
          }
        } else if (d < 1.5) {
          heat[i] = Math.max(heat[i], (1.5 - d) * 2 * (0.6 + Math.random() * 0.4));
        }
      }
    }
    // The crown of drops, from all along the body.
    for (let i = 0; i < 90; i++) {
      const along = (Math.random() * 2 - 1) * long;
      const out = Math.random() < 0.7 ? side : -side;
      throwSpray(t, x + cos * along, y + sin * along, 1, wide * 0.5, whale.heading + out * (Math.PI / 2 - 0.35), 1.5, whale.half * (out === side ? 1.5 : 0.95), 1.1);
    }
  }

  /** A moment later the water closes over it and jumps up again: a smaller burst and ring. */
  function splashAgain(whale: Whale, t: number) {
    const { x, y } = middle(whale, BREACH_LAND + AGAIN);
    rings.push({ x: x / cell, y: y / cell, t0: t, reach: SPLASH_BACK * 0.7 });
    throwSpray(t, x, y, 46, whale.half * 0.3, 0, Math.PI * 2, whale.half * 0.55, 0.9);
  }

  /** Move the spray on: it flies out, is slowed by the air and goes when its time is up. */
  function drift(t: number, dt: number) {
    const slow = Math.exp(-2.6 * dt);
    spray = spray.filter((drop) => {
      if (t - drop.born < drop.life) return true;
      // A character falling back lights the spot it lands on.
      if (drop.char !== undefined) churn(drop.x, drop.y, 1.3, 0.8);
      return false;
    });
    for (const drop of spray) {
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.vx *= slow;
      drop.vy *= slow;
    }
  }

  /**
   * Whales never overlap (Giacomo, 2026-12-03): each is taken as three spots along its
   * body, and when the nearest spots of two whales come within a body's width and a
   * margin, both are crowded: pushed apart, the smaller more than the larger. A crowded
   * whale turns away, slows if the other is ahead or hurries if it is behind (`swim`),
   * and as a last resort is moved bodily aside. One in mid jump holds its place: the
   * others keep clear of it.
   */
  function crowding(since: number) {
    for (const whale of pod) whale.crowd = { side: 0, along: 0 };
    const spots = (whale: Whale) =>
      [-0.75, -0.1, 0.6].map((along) => ({ x: whale.x + Math.cos(whale.heading) * along * whale.half, y: whale.y + Math.sin(whale.heading) * along * whale.half }));
    const waiting = (whale: Whale) => !!whale.script && since < whale.script[0][0];
    for (let i = 0; i < pod.length; i++) {
      for (let j = i + 1; j < pod.length; j++) {
        const a = pod[i];
        const b = pod[j];
        if (waiting(a) || waiting(b)) continue;
        const room = 0.3 * (a.half + b.half) + 24;
        if (Math.hypot(a.x - b.x, a.y - b.y) > a.half + b.half + room) continue;
        let near = Infinity;
        let dx = 0;
        let dy = 0;
        for (const p of spots(a)) {
          for (const q of spots(b)) {
            const d = Math.hypot(p.x - q.x, p.y - q.y);
            if (d < near) {
              near = d;
              dx = p.x - q.x;
              dy = p.y - q.y;
            }
          }
        }
        if (near >= room * 1.7) continue;
        const press = smooth(1 - near / (room * 1.7));
        // Exactly one on top of the other: apart across the first one's way.
        if (near < 1) {
          dx = -Math.sin(a.heading);
          dy = Math.cos(a.heading);
          near = 1;
        }
        const jumpA = a.breachStart >= 0;
        const jumpB = b.breachStart >= 0;
        const shareA = jumpA ? 0 : jumpB ? 1 : b.half / (a.half + b.half);
        for (const [whale, sign, share] of [
          [a, 1, shareA],
          [b, -1, jumpB ? 0 : 1 - shareA],
        ] as const) {
          const fx = (sign * dx * press * share * 2) / near;
          const fy = (sign * dy * press * share * 2) / near;
          whale.crowd.side += Math.cos(whale.heading) * fy - Math.sin(whale.heading) * fx;
          whale.crowd.along += Math.cos(whale.heading) * fx + Math.sin(whale.heading) * fy;
        }
      }
    }
  }

  /** Move the whales on by `dt` seconds; start, time and end their jumps. */
  function swim(t: number, dt: number) {
    if (opened < 0) opened = t;
    const since = t - opened;
    crowding(since);
    const busy = pod.some((whale) => whale.breachStart >= 0);
    const left: number[] = [];
    pod.forEach((whale, index) => {
      // Crowded, it turns away from the other whale, gradually, and back when it is clear.
      const side = Math.max(-1, Math.min(1, whale.crowd.side));
      const fore = Math.max(-1, Math.min(1, whale.crowd.along));
      whale.veer += (side * 0.75 - whale.veer) * Math.min(1, dt * (side ? 1.1 : 0.35));
      whale.heading = whale.course + Math.sin(t * 0.17 + whale.phase) * whale.wander + whale.veer;
      const k = leaping(whale, t);
      // Between jumps it keeps changing depth; a jump starts from wherever it was.
      if (whale.breachStart < 0) {
        const before = whale.depth;
        const script = whale.script;
        if (script && since < script[script.length - 1][0]) {
          // The opening: its depth is written down.
          whale.depth = through(since, script);
        } else {
          // Towards where its rhythm wants it, but a whale takes its time going down or up.
          whale.script = undefined;
          whale.depth += Math.max(-DEPTH_RATE * dt, Math.min(DEPTH_RATE * dt, sound(whale, t) - whale.depth));
        }
        // Smoothed, so its snout tips over gradually when it starts to rise or sink.
        if (dt > 0) whale.sinking += ((whale.depth - before) / dt - whale.sinking) * Math.min(1, dt * 0.8);
      }
      // It drives hard on the way up; upright it hardly moves across the screen, then it
      // carries on forwards through the air and is stopped by the water.
      // Its strokes quicken all the way up (the faster it beats, the faster it leaves the
      // water), one more as the flukes come clear, then none. Upright it hardly moves across
      // the screen; in the air it keeps the speed it left with (and is carried forward as it
      // goes over, see `carried`); the water brakes it.
      // Stroke and glide: a few strokes, then it lets itself run; it works to rise and
      // glides when it sounds; in the opening and in a jump it swims hard throughout.
      const rhythm = smooth((Math.sin(t * 0.26 * whale.tempo + whale.phase * 1.3) + 0.45) / 0.7);
      const wanted =
        whale.script || k >= 0
          ? 1
          : Math.max(rhythm * (1 - 0.7 * Math.min(1, Math.max(0, whale.sinking) * 14)), Math.min(1, Math.max(0, -whale.sinking) * 12));
      whale.effort += (wanted - whale.effort) * Math.min(1, dt * 0.7);
      whale.stroke += dt * whale.tempo * (2.1 * (0.45 + 0.55 * whale.effort) + (k < 0 ? 0 : through(k, [[0, 0], [JUMP_TURN, 0], [0.14, 3], [BREACH_OUT, 7], [0.42, 3.5], [0.5, 0, "hold"], [1, 0]])));
      const pace = whale.speed * (k < 0 ? 0.78 + 0.22 * whale.effort : through(k, [[0, 0.3], [JUMP_TURN, 0.1], [0.3, 0.1, "hold"], [0.42, 0.5], [BREACH_LAND, 0.5], [0.7, 0.2], [1, 1]]));
      // In the opening a whale waits, unseen, until its first second.
      const waiting = !!whale.script && since < whale.script[0][0];
      if (!waiting) {
        // Pushed from ahead it slows, from behind it hurries; and it is eased aside.
        const hurry = k < 0 ? 1 + 0.45 * fore : 1;
        const aside = k < 0 ? side * whale.half * 0.16 : 0;
        whale.x += (Math.cos(whale.heading) * pace * hurry - Math.sin(whale.heading) * aside) * dt;
        whale.y += (Math.sin(whale.heading) * pace * hurry + Math.cos(whale.heading) * aside) * dt;
      }

      if (whale.breachStart >= 0) {
        const done = (t - whale.breachStart) / BREACH;
        const spot = middle(whale, done);
        const cells = whale.half / cell;
        if (whale.splashed === 0 && done > BREACH_OUT - SWELLING) {
          // The water heaves over the rising head before it comes through.
          const near = 1 - (BREACH_OUT - done) / SWELLING;
          churn(spot.x, spot.y, cells * (0.12 + 0.2 * near), 0.35 + 0.4 * near);
        }
        if (whale.splashed === 1 && done < BREACH_OUT + 0.07) {
          // Water pours off the head as it climbs out.
          churn(spot.x, spot.y, cells * 0.34, 0.7);
          if (Math.random() < dt * 34) throwSpray(t, spot.x, spot.y, 1, whale.half * 0.2, 0, Math.PI * 2, whale.half * 0.3, 0.6);
        }
        if (whale.splashed >= 2 && done < BREACH_LAND + FOAM) {
          // Foam stays where it went in, thinning out.
          churn(spot.x, spot.y, cells * 0.7, 0.75 * (1 - (done - BREACH_LAND) / FOAM));
        }
        if (whale.splashed === 0 && done > BREACH_OUT) {
          splashOut(whale, t);
          whale.splashed = 1;
        } else if (whale.splashed === 1 && done > BREACH_LAND) {
          splashBack(whale, t);
          whale.splashed = 2;
        } else if (whale.splashed === 2 && done > BREACH_LAND + AGAIN) {
          splashAgain(whale, t);
          whale.splashed = 3;
        }
        if (done >= 1) {
          // It stays where the jump carried it (it was drawn forward of its place as it
          // went over): no step back as it swims on.
          Object.assign(whale, middle(whale, 1));
          whale.depth = AFTER_JUMP;
          whale.sinking = 0;
          whale.breachStart = -1;
          whale.splashed = 0;
          whale.nextBreach = t - opened + BREACH_EVERY + Math.random() * BREACH_SPREAD;
        }
      } else if (whale.jumpAt >= 0 && since >= whale.jumpAt) {
        // The jump of the opening: at its time, where the whale was put, on the sea bed.
        Object.assign(whale, { depth: 1, jumpAt: -1, breachStart: t });
      } else if (!busy && t >= opened + whale.nextBreach && whale.jumpAt < 0 && whale.depth >= UNSEEN) {
        // Only a whale that is out of sight on the sea bed starts a jump.
        if (canBreach(whale)) whale.breachStart = t;
        else whale.nextBreach = t - opened + 0.4;
      }

      const out = whale.half * 1.2;
      const gone = whale.x < -out || whale.x > builtW + out || whale.y < -out || whale.y > builtH + out;
      // A whale that swims off is replaced by one coming in, but never in the middle of a jump.
      if (gone && whale.breachStart < 0) left.push(index);
    });
    // One swims in for each that left, until the sea is back to its usual number (the
    // opening has one more).
    for (const index of left.reverse()) {
      if (pod.length > usualPod()) pod.splice(index, 1);
      else pod[index] = spawn(false);
    }
  }

  /**
   * A whale as the model is to be drawn. Swimming: level, at its depth, the spine carrying
   * the tail stroke and bending into the turn. In a jump (`k` 0..1), a real breach; the
   * moments below are for stills (`?breach=`):
   *   0 to 0.06     on the sea bed, unseen (a jump only starts there), it turns upright
   *   to 0.33       it comes straight up, snout at the viewer, ever faster, strokes quickening
   *   0.33          the snout comes through; it climbs out, slowing, starting to lean
   *   0.52          the top: about two thirds of it out, hardly moving for a moment
   *   to 0.61       it goes over like a falling mast, onto its side, ever faster, and lands
   *   to 0.76       the water takes its speed; its body gives and settles, head dipping under
   *   to 1          it levels out, rights itself and settles not far under the surface;
   *                 from there it goes on changing depth at its usual unhurried pace
   * Height comes from `rise` (a climb, one parabola, a plunge), the lean from `PITCH`.
   * The rest follows from those rather than being keyed on its own: the back arches
   * because the flukes trail behind the turn, and the landing runs down the spine and
   * through the fins as a blow that dies away (`jolt`).
   */
  function leap(whale: Whale, t: number): WhalePose {
    const k = leaping(whale, t);
    // From just under the surface down to the sea bed, where it cannot be seen.
    // At the surface (depth under 0, only in the opening) its back is out of the water,
    // and it rises and dips a little as it swims.
    const bob = whale.depth < 0.1 ? 0.035 * Math.sin(t * 1.1 + whale.phase * 3) * Math.min(1, (0.1 - whale.depth) * 6) : 0;
    const rest = -0.3 + whale.depth * (SEA_BED + 0.3) + bob;
    // How far it is lying at the surface, back out (0..1).
    const awash = Math.min(1, Math.max(0, (0.15 - whale.depth) / 0.2));
    // Rising, it tips its snout up; sounding, down.
    const tip = Math.max(-0.35, Math.min(0.35, -whale.sinking * 5));
    const sway = Math.sin(t * 0.31 + whale.phase) * 0.12;
    // How fast it is turning (the heading's rate of change) at a moment: the head turns
    // into it first, then the bend runs down the spine, each joint a little later, and it
    // banks into the turn.
    const turning = (at: number) => Math.cos(at * 0.17 + whale.phase) * whale.wander * 0.17;
    const spineSide = STROKE.map((_, j) => 1.2 * (0.6 + (0.8 * j) / 7) * turning(t - 0.35 * j));
    // The head is alive on the chest: it turns into a turn first and further than the
    // body, looks a little to one side and the other in its own slow time, and tilts
    // (Giacomo asked for the head to tilt, 2026-12-03).
    const headSide = 2.4 * turning(t + 0.9) + 0.07 * Math.sin(t * 0.23 + whale.phase * 2.1);
    const headTilt = 0.1 * Math.sin(t * 0.19 + whale.phase * 1.4) + 1.2 * 2.2 * turning(t + 0.5);
    const bank = 2.2 * turning(t);
    // The stroke: a wave down the spine, as strong as it is working. The chest is the
    // still point; the head nods against the tail, and the whole body rocks and heaves a
    // little with each stroke. The fluke blades give at their tips, later still.
    const reach = k < 0 ? 0.25 + 0.75 * whale.effort : 1;
    const wave = (j: number) => STROKE[j] * Math.sin(whale.stroke - STROKE_LAG[j]);
    const nod = -0.045 * Math.sin(whale.stroke + 0.5);
    const rock = 0.025 * Math.sin(whale.stroke + 0.9);
    const heave = 0.012 * Math.sin(whale.stroke - 0.6);
    const curl = -0.3 * Math.sin(whale.stroke - STROKE_LAG[7] - 0.8);
    // And their outer halves later again: the stroke runs out through the blades like a whip.
    const whip = -0.34 * Math.sin(whale.stroke - STROKE_LAG[7] - 1.6);
    // Fins scull, each in its own time, as paddles do: up and forward, then down and back,
    // the leading edge turning with the stroke, and the outer half of the fin trailing a
    // beat behind the root, so the fin bends along its length. They work harder when the
    // tail is resting (a gliding whale steers and holds itself with its fins). The fin
    // inside a turn is let down and out, and both turn their leading edge the way the
    // whale is going, up or down.
    const paddle = 1 + 0.6 * (1 - whale.effort);
    const scull = (side: number, shift: number) => Math.sin(t * 0.8 + whale.phase + shift + side * 0.9);
    const fins = {
      finLift: [0, 1].map((side) => 0.12 + 0.13 * paddle * scull(side, 0) + (side ? -3 : 3) * turning(t)) as [number, number],
      finSweep: [0, 1].map((side) => 0.1 * paddle * scull(side, 1.3)) as [number, number],
      finTwist: [0, 1].map((side) => 0.9 * tip + 0.16 * paddle * scull(side, 2)) as [number, number],
      finBend: [0, 1].map((side) => 0.2 * paddle * scull(side, -0.9)) as [number, number],
    };
    if (k < 0) {
      return {
        x: whale.x,
        y: whale.y,
        half: whale.half,
        heading: whale.heading,
        lift: rest + heave * reach,
        pitch: tip + rock * reach,
        roll: sway + bank,
        // At the surface the tail is held down, so the flukes stay under water while the
        // back is out (the tail never comes out: Giacomo, 2026-12-03).
        spineUp: STROKE.map((_, j) => wave(j) * reach * (1 - 0.5 * awash) - (j >= 2 && j <= 6 ? 0.055 * awash : 0)),
        spineSide,
        headUp: 0.5 * tip + nod * reach + 0.04 * Math.sin(t * 0.27 + whale.phase * 0.7),
        headSide,
        headTilt,
        flukeCurl: curl * reach,
        flukeTip: whip * reach,
        ...fins,
      };
    }
    const way = whale.phase % 2 < 1 ? 1 : -1;
    const at = middle(whale, k);
    // The tail drives harder and harder up to the surface, then stops.
    const drive = through(k, [[0, 1], [JUMP_TURN, 1], [0.14, 1.5], [BREACH_OUT, 2], [0.42, 1], [0.5, 0.15, "hold"], [0.8, 0.15, "hold"], [1, 1]]);
    // Not while it turns upright on the sea bed: that is not a turn to trail behind.
    const loose = smooth((k - JUMP_TURN) / 0.08);
    // Fins: spread as it goes over, pressed back by the water, then sculling again.
    const spread = through(k, [[0, 0], [0.4, 0, "hold"], [0.52, 0.75], [BREACH_LAND, 0.9], [0.67, 0.25], [0.8, 0.12], [1, 0]]);
    const pitch = through(k, PITCH) + tip * Math.max(0, 1 - k / JUMP_TURN) + rock * drive;
    const roll = sway + bank + way * through(k, ROLL);
    const spineUp = STROKE.map((_, j) => {
      // Each joint trails the turn a little later and a little more than the one before.
      const trail = Math.max(-0.2, Math.min(0.2, -0.005 * (0.5 + j / 7) * tipping(k - j * 0.004))) * loose;
      return wave(j) * drive + trail - 0.07 * jolt(k, j);
    });
    // The tail never leaves the water (Giacomo, 2026-12-03): the whale is held no higher
    // than leaves its flukes under, counting how upright it is, the blade that sticks up
    // when it lies on its side, and how far its bent back lifts the tail.
    const bent = spineUp.reduce((sum, angle) => sum + angle, 0);
    const tailUnder = Math.sin(pitch) * TAIL - 0.23 * Math.abs(Math.sin(roll)) - Math.max(0, bent) * 0.45 * Math.abs(Math.cos(roll)) - 0.05;
    const height = rise(k);
    const held = -Math.log(Math.exp(-height * 12) + Math.exp(-tailUnder * 12)) / 12;
    return {
      x: at.x,
      y: at.y,
      half: whale.half,
      heading: whale.heading,
      // It leaves its own depth for the written height while still out of sight.
      lift: rest + (held - rest) * smooth(k / 0.1) + heave * drive,
      pitch,
      roll,
      spineUp,
      spineSide,
      // The head keeps its line a moment longer than the body as it goes over, and nods
      // with the landing.
      headUp: nod * drive + Math.max(-0.12, Math.min(0.12, 0.01 * tipping(k))) * loose + 0.08 * jolt(k),
      headSide,
      headTilt,
      flukeCurl: curl * drive + 0.3 * jolt(k, 8),
      // In the air the fins' outer halves bend back with the spread, and everything at the
      // ends of the body shakes a moment longer than the body at the landing.
      flukeTip: whip * drive + 0.35 * jolt(k, 10),
      finBend: fins.finBend.map((bend) => bend + 0.35 * spread + 0.3 * jolt(k, 5)) as [number, number],
      finLift: fins.finLift.map((lift) => lift + spread + 0.3 * jolt(k, 3)) as [number, number],
      finSweep: fins.finSweep.map((sweep) => sweep + 0.5 * spread - 0.25 * jolt(k, 3)) as [number, number],
      finTwist: fins.finTwist,
    };
  }

  /** What every pass through the model has in common. */
  function pass(side: "water" | "air", inkOfPass: number, flat = false) {
    const across = Math.ceil(builtW * fine);
    const down = Math.ceil(builtH * fine);
    return {
      cols: across,
      rows: down,
      width: across / fine,
      height: down / fine,
      colour: inkRgb,
      side,
      ink: inkOfPass,
      flat,
      // The full rendering at every distance: graded shading and an outline that keeps its weight.
      smooth: true,
      outline: Math.max(1, Math.round(fine * 0.75)),
    } as const;
  }

  /**
   * Draw whales through the model and copy them onto the top layer. Only the box the
   * whales are in is copied: reading a WebGL canvas back is the dearest thing here
   * (dearest of all in Safari), and its cost goes with the area.
   */
  function copy(poses: WhalePose[], side: "water" | "air", inkOfPass: number, { flat = false, alpha = 1 } = {}) {
    if (!model || !poses.length) return;
    model.draw(poses, pass(side, inkOfPass, flat));
    let left = builtW;
    let top = builtH;
    let right = 0;
    let bottom = 0;
    for (const body of poses) {
      const reach = body.half * 1.7;
      left = Math.min(left, body.x - reach);
      top = Math.min(top, body.y - reach);
      right = Math.max(right, body.x + reach);
      bottom = Math.max(bottom, body.y + reach);
    }
    left = Math.max(0, Math.floor(left));
    top = Math.max(0, Math.floor(top));
    const wide = Math.min(builtW, Math.ceil(right)) - left;
    const high = Math.min(builtH, Math.ceil(bottom)) - top;
    if (wide <= 0 || high <= 0) return;
    ctx!.globalAlpha = alpha;
    ctx!.imageSmoothingEnabled = false;
    ctx!.drawImage(model.canvas, left * fine, top * fine, wide * fine, high * fine, left, top, wide, high);
    ctx!.globalAlpha = 1;
  }

  /**
   * The swell at a cell, 0 in a trough to 1 on a crest: two trains of waves crossing at
   * an angle, their crest lines wandering a little, both travelling down the screen. It
   * only darkens the characters on the crests; they stay in their places (waves that
   * carried the characters to and fro were built and removed at Giacomo's request,
   * 2026-12-03).
   */
  function swell(x: number, y: number, t: number) {
    const a = Math.sin(x * 0.3 + y * 0.62 - t * 0.85 + 1.3 * Math.sin(y * 0.21 + t * 0.2));
    const b = Math.sin(-x * 0.2 + y * 0.93 - t * 1.25 + 0.8 * Math.sin(x * 0.17 - t * 0.15));
    return Math.max(0, 0.6 * a + 0.4 * b) ** 1.4;
  }

  /** Renew the layer of characters: cool and splash the surface, then draw it. */
  function tide(t: number) {
    lastTide = t;
    rings = rings.filter((ring) => (t - ring.t0) * RING_SPEED < ring.reach);
    const faint: number[] = [];
    const crests: number[] = [];
    const lit: number[] = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        if (open[i] <= 0) continue;
        let h = heat[i] * COOLING;
        for (const ring of rings) {
          if (t < ring.t0) continue; // not started yet
          const radius = (t - ring.t0) * RING_SPEED;
          const off = Math.abs(Math.hypot(x + 0.5 - ring.x, y + 0.5 - ring.y) - radius);
          if (off < RING_WIDTH) {
            const on = (1 - off / RING_WIDTH) * (1 - radius / ring.reach);
            if (on > h) h = on;
          }
        }
        heat[i] = h;
        // The sea is full everywhere: nearly nine cells in ten in a trough, all of them on a
        // crest, where the characters are darker and keep changing, like foam.
        const wave = swell(x, y, t);
        if (h > 0.2 || Math.random() < 0.004 + wave * 0.05) glyph[i] = pick();
        // Thrown out by a landing: the place stays empty until the sea closes over it.
        if (t < gone[i]) continue;
        if (0.86 + 0.14 * wave + h <= threshold[i]) continue;
        (h > 0.4 ? lit : wave > 0.42 ? crests : faint).push(i);
      }
    }
    sea.clearRect(0, 0, builtW, builtH);
    sea.fillStyle = ink;
    sea.font = font;
    sea.textAlign = "center";
    sea.textBaseline = "middle";
    for (const [cells, alpha] of [
      [faint, FAINT],
      [crests, CREST],
      [lit, LIT],
    ] as const) {
      sea.globalAlpha = alpha;
      for (const i of cells) sea.fillText(GLYPHS[glyph[i]], ((i % cols) + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell);
    }
  }

  /**
   * One frame at `t` seconds. The whales and the spray move on every frame, so they glide;
   * the characters keep their slower tick (`STEP`) on their own layer.
   *
   * Three canvases lie over one another in the page, so that an ordinary frame copies
   * nothing: the model's own WebGL canvas at the bottom (the whales under water), the
   * characters above it, and this module's canvas on top, empty unless something is out
   * of the water or spray is flying. While a whale is out, the characters are drawn on
   * the top canvas instead (and their own layer hidden), because the whale has to cover
   * the ones behind it.
   */
  function step(t: number) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    // The whales wait for their model, so a jump is never met half-way through.
    if (!frozen && model) swim(t, dt);
    if (!frozen) drift(t, dt);
    lastT = t;
    if (lastTide < 0 || t - lastTide >= STEP) tide(t);

    // The deepest first.
    const poses = pod.map((whale) => leap(whale, t)).sort((a, b) => a.lift - b.lift);
    // Those with any part above the surface: the snout of one turned upwards, or the back
    // of one swimming right at the surface.
    const out = model ? poses.filter((body) => body.lift + Math.abs(Math.sin(body.pitch)) + 0.22 > 0) : [];

    if (painted) ctx!.clearRect(0, 0, builtW, builtH);
    painted = out.length > 0 || spray.length > 0;
    surface.style.visibility = out.length ? "hidden" : "";
    ctx!.fillStyle = ink;

    if (out.length) {
      ctx!.drawImage(surface, 0, 0, builtW, builtH);
      // Their shadows on the water, all in one pass; then whatever is behind the parts in
      // the air is covered; then the parts themselves.
      copy(
        out.map((body) => {
          const height = Math.max(0, body.lift + 0.12) * 1.7;
          return { ...body, x: body.x + height * body.half * 0.28, y: body.y + height * body.half * 0.36 };
        }),
        "air",
        1,
        { flat: true, alpha: SHADOW_INK },
      );
      ctx!.globalCompositeOperation = "destination-out";
      copy(out, "air", 1, { flat: true });
      ctx!.globalCompositeOperation = "source-over";
      copy(out, "air", AIR_INK);
    }

    // Spray, over everything: square drops, large at first, then small, each winking out
    // at its own moment.
    if (spray.length) {
      ctx!.globalAlpha = AIR_INK;
      ctx!.textAlign = "center";
      ctx!.textBaseline = "middle";
      for (const drop of spray) {
        const age = (t - drop.born) / drop.life;
        if (drop.char !== undefined) {
          // A thrown character: larger the higher it is (it comes up at the viewer and
          // falls back), dark like everything in the air.
          const up = Math.sin(Math.PI * age);
          ctx!.font = `${Math.round(cell * 0.82 * (1 + 1.1 * up * (0.5 + drop.seed)))}px ${family}`;
          ctx!.fillText(GLYPHS[drop.char], drop.x, drop.y);
          continue;
        }
        if (age > 0.45 + drop.seed * 0.55) continue;
        const size = pixel * (age < 0.3 + drop.seed * 0.3 ? 2 : 1);
        ctx!.fillRect(Math.round(drop.x / pixel) * pixel, Math.round(drop.y / pixel) * pixel, size, size);
      }
      ctx!.globalAlpha = 1;
    }

    // Last, under the surface: every whale, or as much of it as is under. This pass stays
    // on the model's canvas, which is in the page: it is shown as it is, not copied.
    // Nothing under water shows through a part that is in the air: a whale out of the
    // water is solid (Giacomo, 2026-12-03).
    model?.draw(poses, { ...pass("water", WATER_INK), hide: out });
  }

  function frame(at: number) {
    raf = 0;
    if (!alive || !visible) return;
    raf = requestAnimationFrame(frame);
    // A device that cannot keep up draws every other frame: half the work, and whales
    // this slow still glide at thirty frames a second.
    turn = !turn;
    if (labouring && turn) return;
    // After a pause (off screen, tab in the background) the clock picks up where it was.
    clock += lastFrame ? Math.min(0.1, (at - lastFrame) / 1000) : 0;
    lastFrame = at;
    const began = performance.now();
    step(clock);
    // How long a frame takes, smoothed; with a gap between the two limits so it does not flicker between rates.
    cost += (performance.now() - began - cost) * 0.05;
    if (cost > 9) labouring = true;
    else if (cost < 3.5) labouring = false;
  }
  function run() {
    if (!raf && alive && visible) raf = requestAnimationFrame(frame);
  }

  build();

  // The whales arrive when their model does (77 kB); a still frame is drawn again then.
  // The model's canvas goes in the page, at the bottom of the three layers. A phone may
  // take the graphics context away (a tab left in the background): then it is fetched and
  // set up afresh.
  function summon() {
    loadWhaleRenderer()
      .then((loaded) => {
        if (!alive || !loaded) return loaded?.dispose();
        model = loaded;
        loaded.canvas.className = canvas.className;
        loaded.canvas.style.imageRendering = "pixelated";
        loaded.canvas.setAttribute("aria-hidden", "true");
        surface.before(loaded.canvas);
        loaded.canvas.addEventListener("webglcontextlost", (event) => {
          event.preventDefault();
          loaded.canvas.remove();
          if (model === loaded) model = null;
          if (alive) summon();
        });
        if (frozen) step(openingAt ?? frozenAt ?? 0);
      })
      .catch(() => {});
  }
  summon();

  if (frozen) {
    // The font may not be in yet: draw now and again once it is.
    step(openingAt ?? frozenAt ?? 0);
    document.fonts.ready.then(() => {
      if (!alive) return;
      build();
      step(openingAt ?? frozenAt ?? 0);
    });
    return {
      stop() {
        alive = false;
        model?.canvas.remove();
        model?.dispose();
        surface.remove();
        ctx.clearRect(0, 0, builtW, builtH);
      },
    };
  }

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastFrame = 0;
    run();
  });
  seen.observe(hero);

  const resized = new ResizeObserver(() => {
    const box = hero.getBoundingClientRect();
    if (Math.abs(box.width - builtW) < 1 && Math.abs(box.height - builtH) < 1) return;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => alive && build(), 150);
  });
  resized.observe(hero);
  // The slogan's lines (and so the clearing) settle once its font is in.
  document.fonts.ready.then(() => alive && build());
  // And its bars change when it is split into lines (again on every reflow).
  const split = new MutationObserver(() => {
    clearTimeout(splitTimer);
    splitTimer = window.setTimeout(() => alive && clearing(), 60);
  });
  split.observe(quote, { childList: true });

  run();

  return {
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      split.disconnect();
      clearTimeout(splitTimer);
      seen.disconnect();
      resized.disconnect();
      model?.canvas.remove();
      model?.dispose();
      surface.remove();
      ctx.clearRect(0, 0, builtW, builtH);
    },
  };
}
