/**
 * Glyph field: the background of the Home hero, seen as water from above. The surface is a
 * grid of the code characters the slogan glitches through (`01<>/[]{}#*=+-_`), in faint
 * see-through ink. It is full from edge to edge (no empty stretches), and a swell runs
 * through it: crest lines of darker, restless characters travelling down the screen, with
 * paler, sparser troughs between them. Only a narrow margin round the slogan is kept clear.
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
/** Cells kept empty around the slogan, then this many more over which the field fades in. */
const CLEAR_MARGIN = 0.35;
const CLEAR_FADE = 1.6;

/** Whales. Ink under water (at the surface; it thins with depth) and in the air; the shadow on the water. */
const WATER_INK = 0.36;
const AIR_INK = 0.94;
const SHADOW_INK = 0.16;
/** A jump: how long it lasts (s), and the moments (0..1 of it) the head comes through and the body lands. */
const BREACH = 9;
const BREACH_OUT = 0.36;
const BREACH_LAND = 0.68;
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
 * A value that moves through keyframes `[moment, value, ease]`. The ease is how it arrives
 * at that key: "in" gathers speed (a fall), "out" starts fast and settles (a plunge slowed
 * by the water), nothing eases both ways.
 */
type Key = [number, number, ("in" | "out")?];
function through(k: number, keys: Key[]) {
  if (k <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (k <= keys[i][0]) {
      const u = (k - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      const e = keys[i][2] === "in" ? u * u : keys[i][2] === "out" ? 1 - (1 - u) * (1 - u) : u * u * (3 - 2 * u);
      return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * e;
    }
  }
  return keys[keys.length - 1][1];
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
  { x: 0.68, y: 0.82, size: 1.38, pace: 1.4, phase: 2, depth: [[0, 1], [9, 0.28], [12.5, -0.1], [22, -0.11]] },
  { x: 0.14, y: 0.9, phone: { x: 0.02, y: 0.64 }, size: 1, pace: 2, phase: 0.6, depth: [[4.5, 1], [9.5, -0.09], [22, -0.12]] },
  { x: 0.03, y: 0.68, phone: { x: 0.78, y: 0.93 }, size: 0.45, pace: 2.7, phase: 4.1, depth: [[6.4, 1], [9.8, -0.1], [22, -0.08]] },
  { x: 0.3, y: 1, size: 0.68, pace: 2.3, phase: 5.3, depth: [[5.4, 1], [10.6, -0.08], [22, -0.11]] },
];
/** The big whale's size on a phone, where it jumps there (fractions of the hero), and when
 *  chance takes over (s). */
const OPENING_BIG_ON_PHONE = 1.3;
const OPENING_JUMP_ON_PHONE = { x: 0.38, y: 0.89 };
const OPENING_ENDS = 22;

/** How much each spine joint swings in a tail stroke, chest to flukes (radians). */
const STROKE = [0.02, 0.035, 0.05, 0.07, 0.1, 0.13, 0.17, 0.3];

/** A drop of spray (thrown up by a landing): where it is and how fast it goes (CSS pixels), when it was thrown and how long it lasts. */
interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  /** 0..1, fixed: decides when in its life it winks out, and its size. */
  seed: number;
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
    font = `${Math.round(cell * 0.82)}px ${getComputedStyle(quote).fontFamily}`;

    const n = cols * rows;
    threshold = new Float32Array(n);
    heat = new Float32Array(n);
    glyph = new Uint8Array(n);
    open = new Float32Array(n);

    // The clearing: nothing on the slogan or right beside it, then the field fades in.
    const q = quote.getBoundingClientRect();
    slogan = { left: q.left - box.left, right: q.right - box.left, top: q.top - box.top, bottom: q.bottom - box.top };
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const dx = Math.max(slogan.left / cell - (x + 0.5), 0, x + 0.5 - slogan.right / cell);
        const dy = Math.max(slogan.top / cell - (y + 0.5), 0, y + 0.5 - slogan.bottom / cell);
        const k = Math.min(1, Math.max(0, (Math.hypot(dx, dy) - CLEAR_MARGIN) / CLEAR_FADE));
        open[i] = k * k * (3 - 2 * k);
        threshold[i] = Math.random();
        glyph[i] = pick();
      }
    }

    rings = [];
    spray = [];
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
    const dx = Math.max(slogan.left - whale.x, 0, whale.x - slogan.right);
    const dy = Math.max(slogan.top - whale.y, 0, whale.y - slogan.bottom);
    return Math.hypot(dx, dy) > whale.half * 0.85;
  }

  /** A ring on the surface where the whale is; `hard` also throws up the characters around it at once. */
  function splash(whale: Whale, t: number, reach: number, hard = false) {
    const x = whale.x / cell;
    const y = whale.y / cell;
    rings.push({ x, y, t0: t, reach });
    if (!hard) return;
    // A second, wider ring just behind the first, the characters around thrown up at once,
    // and spray flying out along the whole length of the body.
    rings.push({ x, y, t0: t + 0.3, reach: reach * 1.5 });
    const wet = (whale.half / cell) * 0.75;
    for (let cy = Math.max(0, Math.floor(y - wet)); cy < Math.min(rows, y + wet); cy++) {
      for (let cx = Math.max(0, Math.floor(x - wet)); cx < Math.min(cols, x + wet); cx++) {
        const d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y) / wet;
        if (d < 1) heat[cy * cols + cx] = Math.max(heat[cy * cols + cx], (1 - d * d) * (0.6 + Math.random() * 0.4));
      }
    }
    const cos = Math.cos(whale.heading);
    const sin = Math.sin(whale.heading);
    for (let i = 0; i < 110; i++) {
      const along = (Math.random() * 2 - 1) * whale.half * 0.8;
      const out = Math.random() < 0.5 ? 1 : -1;
      const speed = whale.half * (0.5 + Math.random() * 1.5);
      const fan = (Math.random() - 0.5) * 1.6;
      spray.push({
        x: whale.x + cos * along,
        y: whale.y + sin * along,
        vx: (-sin * out * Math.cos(fan) + cos * Math.sin(fan)) * speed,
        vy: (cos * out * Math.cos(fan) + sin * Math.sin(fan)) * speed,
        born: t,
        life: 0.5 + Math.random() * 0.9,
        seed: Math.random(),
      });
    }
  }

  /** Move the spray on: it flies out, is slowed by the air and goes when its time is up. */
  function drift(t: number, dt: number) {
    const slow = Math.exp(-2.6 * dt);
    spray = spray.filter((drop) => t - drop.born < drop.life);
    for (const drop of spray) {
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.vx *= slow;
      drop.vy *= slow;
    }
  }

  /** Move the whales on by `dt` seconds; start, time and end their jumps. */
  function swim(t: number, dt: number) {
    if (opened < 0) opened = t;
    const since = t - opened;
    const busy = pod.some((whale) => whale.breachStart >= 0);
    const left: number[] = [];
    pod.forEach((whale, index) => {
      whale.heading = whale.course + Math.sin(t * 0.17 + whale.phase) * whale.wander;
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
      whale.stroke += dt * whale.tempo * (2.1 + (k < 0 ? 0 : through(k, [[0, 0], [0.06, 0], [0.12, 5], [0.42, 6], [0.5, 0], [0.82, 0], [1, 0.5]])));
      const pace = whale.speed * (k < 0 ? 1 : through(k, [[0, 0.3], [0.34, 0.1], [0.46, 1], [BREACH_LAND, 1.9], [0.76, 0.2, "out"], [1, 1]]));
      // In the opening a whale waits, unseen, until its first second.
      const waiting = !!whale.script && since < whale.script[0][0];
      if (!waiting) {
        whale.x += Math.cos(whale.heading) * pace * dt;
        whale.y += Math.sin(whale.heading) * pace * dt;
      }

      if (whale.breachStart >= 0) {
        const done = (t - whale.breachStart) / BREACH;
        if (whale.splashed === 0 && done > BREACH_OUT) {
          splash(whale, t, SPLASH_OUT);
          whale.splashed = 1;
        } else if (whale.splashed === 1 && done > BREACH_LAND) {
          splash(whale, t, SPLASH_BACK, true);
          whale.splashed = 2;
        }
        if (done >= 1) {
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
   * the tail stroke and bending into the turn. In a jump (`k` 0..1), a real breach:
   *   0 to 0.06     on the sea bed, unseen (a jump only starts there), it turns upright
   *   to 0.34       it comes straight up, snout at the viewer, slowly at first, gathering speed
   *   to 0.54       it bursts through, head first, until two thirds of it are out, and hangs
   *   to 0.68       it tips over onto its side, back arched, fins spread, falling ever faster
   *   to 0.76       it hits the water and is carried under, nose down, slowing
   *   to 1          it levels out, rights itself and settles not far under the surface;
   *                 from there it goes on changing depth at its usual unhurried pace
   */
  function leap(whale: Whale, t: number): WhalePose {
    const k = leaping(whale, t);
    // From just under the surface down to the sea bed, where it cannot be seen.
    // At the surface (depth under 0, only in the opening) its back is out of the water,
    // and it rises and dips a little as it swims.
    const bob = whale.depth < 0.1 ? 0.035 * Math.sin(t * 1.1 + whale.phase * 3) * Math.min(1, (0.1 - whale.depth) * 6) : 0;
    const rest = -0.3 + whale.depth * (SEA_BED + 0.3) + bob;
    const after = -0.3 + AFTER_JUMP * (SEA_BED + 0.3);
    // Rising, it tips its snout up; sounding, down.
    const tip = Math.max(-0.35, Math.min(0.35, -whale.sinking * 5));
    const sway = Math.sin(t * 0.31 + whale.phase) * 0.12;
    const way = whale.phase % 2 < 1 ? 1 : -1;
    // How fast it is turning (the heading's rate of change): the spine curves into it.
    const turning = Math.cos(t * 0.17 + whale.phase) * whale.wander * 0.17;
    const jumping = k >= 0;
    const drive = jumping ? through(k, [[0, 1], [0.06, 1], [0.12, 1.8], [0.42, 1.8], [0.52, 0.3], [0.82, 0.2], [1, 1]]) : 1;
    // Back arched in the air; the body gives the other way as it hits the water.
    const arch = jumping ? through(k, [[0, 0], [0.42, 0], [0.54, 0.14], [BREACH_LAND, 0.07], [0.72, -0.06, "out"], [0.84, 0], [1, 0]]) : 0;
    return {
      x: whale.x,
      y: whale.y,
      half: whale.half,
      heading: whale.heading,
      // Straight up from the sea bed, ever faster; out. Then a fall that gathers speed
      // and a plunge the water slows.
      lift: jumping
        ? through(k, [[0, rest], [0.06, rest], [0.34, -0.95, "in"], [0.46, 0.4, "out"], [0.54, 0.46], [BREACH_LAND, 0.08, "in"], [0.76, -0.6, "out"], [0.86, -0.72], [1, after]])
        : rest,
      // Upright for the whole climb; it tips over as it falls and goes under nose down.
      pitch: jumping
        ? through(k, [[0, 0], [0.06, 1.5], [0.34, 1.5], [0.46, 1.25], [0.54, 0.95], [BREACH_LAND, 0.1, "in"], [0.76, -0.24, "out"], [0.88, -0.08], [1, 0]])
        : tip,
      // It lands on its side, stays so while it sinks, and rights itself afterwards.
      roll: jumping
        ? through(k, [[0, 0], [0.44, 0], [0.54, 0.9 * way], [BREACH_LAND, 1.65 * way, "in"], [0.8, 1.45 * way], [0.94, 0.3 * way], [1, sway]])
        : sway,
      spineUp: STROKE.map((swing, j) => swing * drive * Math.sin(whale.stroke - j * 0.6) + arch),
      spineSide: STROKE.map(() => turning * 1.4),
      finLift: jumping ? through(k, [[0, 0.1], [0.44, 0.1], [0.56, 1], [BREACH_LAND, 0.8], [0.78, 0.25, "out"], [1, 0.1]]) : 0.1 + 0.08 * Math.sin(t * 0.8 + whale.phase),
      finSweep: jumping ? through(k, [[0, 0], [0.44, 0], [0.56, 0.5], [0.78, 0.1], [1, 0]]) : 0.06 * Math.sin(t * 0.8 + whale.phase + 1),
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
   * an angle, their crest lines wandering a little, both travelling down the screen.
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
        const shown = h * Math.min(1, open[i] * 3);
        if ((0.86 + 0.14 * wave) * Math.min(1, open[i] * 1.5) + shown <= threshold[i]) continue;
        (shown > 0.4 ? lit : wave > 0.42 ? crests : faint).push(i);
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
      for (const drop of spray) {
        const age = (t - drop.born) / drop.life;
        if (age > 0.45 + drop.seed * 0.55) continue;
        const size = pixel * (age < 0.3 + drop.seed * 0.3 ? 2 : 1);
        ctx!.fillRect(Math.round(drop.x / pixel) * pixel, Math.round(drop.y / pixel) * pixel, size, size);
      }
      ctx!.globalAlpha = 1;
    }

    // Last, under the surface: every whale, or as much of it as is under. This pass stays
    // on the model's canvas, which is in the page: it is shown as it is, not copied.
    model?.draw(poses, pass("water", WATER_INK));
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

  run();

  return {
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      seen.disconnect();
      resized.disconnect();
      model?.canvas.remove();
      model?.dispose();
      surface.remove();
      ctx.clearRect(0, 0, builtW, builtH);
    },
  };
}
