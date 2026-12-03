/**
 * The whales of the Home hero as a real 3D model: a sperm whale mesh (about 4,700
 * vertices) with a skeleton, both in `public/models/sperm-whale.bin`, made from the FBX
 * by `scripts/whale-model.py` (the skeleton is built there, in code). Drawn with plain
 * WebGL at the resolution of the hero's pixel grid and turned into 8-bit style 1-bit
 * pixels in the fragment shader. No library.
 *
 * It renders to a canvas of its own, one fragment per whale pixel; `glyph-field.ts` copies
 * that onto the hero's 2D canvas, enlarged without smoothing.
 *
 * A whale is seen from above (the screen is the water surface): x right, y up, z towards
 * the viewer. Each has a place, a heading on screen, a pitch (snout towards the viewer),
 * a roll and a height above the water, and the angles of its joints: a spine of eight
 * that bends up and down (the tail stroke, an arched back) and sideways (a turn), and the
 * two side fins.
 *
 * The eye is drawn in the fragment shader (a pupil in a pale ring at a fixed place on the
 * head): it only shows when a whale is large enough and turned on its side.
 *
 * The look: light and shade in four flat tones, each a regular dither pattern (none,
 * sparse, checker, nearly solid), inside a solid outline one pixel wide. The outline is
 * the silhouette drawn first, shifted one pixel each way, under the whale.
 *
 * The water line: a pass draws either what is under the surface (fainter the deeper it
 * is, gone at the sea bed) or what is above it (full ink), so a whale half out of the water can be put partly
 * under the hero's characters and partly over them.
 */

/**
 * The skeleton (`scripts/whale-model.py`): joint 0 is the chest, which follows nothing, so
 * the body bends away from it both ways; 1 the head; then the spine joints, chest to fluke
 * root; then the two fluke blades and the two side fins, and a second joint for each of
 * those four part-way out, so they bend along their length (of each pair, first the one
 * on the whale's right).
 */
export const SPINE_JOINTS = 8;
const HEAD = 1;
const SPINE = 2;
const FLUKES = SPINE + SPINE_JOINTS;
const FINS = FLUKES + 2;
/** The second joint of each fluke blade and of each fin, part-way out: their outer halves. */
const FLUKE_TIPS = FINS + 2;
const FIN_TIPS = FLUKE_TIPS + 2;
/** What a stored position of 1 stands for (the straightened tail reaches past 1). */
const REACH = 1.25;

export interface WhalePose {
  /** Middle of the whale and half its length, in CSS pixels of the hero. */
  x: number;
  y: number;
  half: number;
  /** Heading on screen (radians, clockwise as on a canvas), snout towards the viewer, roll. */
  heading: number;
  pitch: number;
  roll: number;
  /** Height of its middle above the water, in half-lengths (negative: under). */
  lift: number;
  /** Per spine joint, chest to flukes: bend upwards (tail towards the back) and sideways, radians. */
  spineUp: number[];
  spineSide: number[];
  /** The head on the chest: snout up, and snout to the side the spine bends to (radians). */
  headUp: number;
  headSide: number;
  /** The head tilted about the body's length, its left side up (radians). */
  headTilt: number;
  /** The fluke blades giving at their tips: up (radians). */
  flukeCurl: number;
  /** Side fins, right then left: raised away from the belly, swept forwards, and their
   *  leading edge turned up (radians). */
  finLift: [number, number];
  finSweep: [number, number];
  finTwist: [number, number];
  /** The outer half of each fluke blade bending further up than the blade, and the outer
   *  half of each fin bending further away from the belly than the fin (radians). */
  flukeTip: number;
  finBend: [number, number];
}

export interface DrawOptions {
  /** Grid of whale pixels, and the CSS size it covers. */
  cols: number;
  rows: number;
  width: number;
  height: number;
  colour: [number, number, number];
  /** Which side of the water line to draw. */
  side: "water" | "air";
  /** Ink of the pass (under water it also fades with depth). */
  ink: number;
  /** Fill the whole silhouette, outline included, no shading (shadow; covering what is behind). */
  flat?: boolean;
  /** Grade the shading smoothly, not in four flat tones: for a whale seen close up at a fine grain. */
  smooth?: boolean;
  /** Width of the outline in grid pixels (default 1). */
  outline?: number;
  /** Whales whose part in the air is cut out of this pass afterwards: whatever is under
   *  water behind it (its own body, other whales) must not show through its pattern. */
  hide?: WhalePose[];
}

export interface WhaleRenderer {
  canvas: HTMLCanvasElement;
  /** Draw these whales, the first furthest down. */
  draw(poses: WhalePose[], options: DrawOptions): void;
  dispose(): void;
}

const MAX_JOINTS = 20;

const VERTEX = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec4 aSkin;
uniform mat4 uJoint[${MAX_JOINTS}];
uniform mat3 uTurn;
uniform vec2 uCentre;
uniform vec2 uScale;
uniform vec2 uShift;
uniform float uLift;
const float REACH = ${REACH.toFixed(2)};
varying vec3 vNormal;
varying float vHeight;
varying vec3 vModel;
// The body's across and along directions as seen (for the blowhole's lip).
varying vec3 vAcross;
varying vec3 vAlong;
varying vec3 vUp;

void main() {
  vAcross = uTurn * vec3(1., 0., 0.);
  vAlong = uTurn * vec3(0., 0., 1.);
  vUp = uTurn * vec3(0., 1., 0.);
  vec3 at = aPos * REACH;
  vModel = at;
  // Model: z along the body (snout +1, flukes -1), y up, x across. Each vertex follows
  // two joints.
  mat4 a = uJoint[int(aSkin.x)];
  mat4 b = uJoint[int(aSkin.y)];
  float w = aSkin.z / 255.;
  vec3 p = mix((a * vec4(at, 1.)).xyz, (b * vec4(at, 1.)).xyz, w);
  vec3 n = mix(mat3(a) * aNormal, mat3(b) * aNormal, w);

  vec3 q = uTurn * p;
  vHeight = q.z + uLift;
  // Perspective: what is nearer the viewer (higher) is larger.
  float near = max(0.2, 1. + vHeight * 0.34);
  gl_Position = vec4(uCentre + q.xy * uScale * near + uShift, -q.z * 0.4, 1.);
  vNormal = uTurn * n;
}`;

const FRAGMENT = `
// Full precision where the chip has it. On phones "mediump" is a 16-bit float: the dither
// below squares the pixel's row number, which then overflows, the pattern collapses to
// zero and every pixel takes ink: a solid black whale.
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uColour;
uniform float uInk;
uniform float uMode;   // 0 shaded, 1 flat
uniform float uSide;   // -1 under water, +1 in the air
uniform float uSmooth; // 0 four flat tones, 1 graded
varying vec3 vNormal;
varying float vHeight;
varying vec3 vModel;
varying vec3 vAcross;
varying vec3 vAlong;
varying vec3 vUp;

// The eye: the mesh has none (it is painted on the model's texture, which is not used),
// so it is drawn here, on each flank. Its place is the model's own, read from the texture
// through the FBX's UVs: 0.364 along the body from its middle, at mid height of the flank
// (it was first put by eye at 0.43 and lower, which was wrong). Place along the body and
// height (model units: the whale is 2 long), and half the length of its dark opening (on
// the texture about 0.009; a little larger here so it survives the dither).
const vec2 EYE = vec2(0.364, 0.);
const float EYE_SIZE = 0.011;
// Where the blowhole is on top of the head (across, along the body) and half the width and
// length of its opening; its lip reaches nearly three times as far.
const vec2 BLOWHOLE = vec2(0., 0.82);
const vec2 BLOWHOLE_SIZE = vec2(0.006, 0.009);

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer4(vec2 a) { return bayer2(.5 * a) * .25 + bayer2(a); }

void main() {
  // The water line.
  if (vHeight * uSide < 0.) discard;
  // Under water the ink thins with depth, to nothing at the sea bed.
  float ink = uSide > 0. ? uInk : uInk * clamp(1.08 + vHeight * 0.5, 0., 1.);
  vec4 on = vec4(uColour * ink, ink);
  if (uMode > 0.5) { gl_FragColor = on; return; }

  vec3 n = normalize(vNormal);
  // Some faces of the model carry normals that point inwards (the blunt front of the
  // head): light those as if they faced the viewer. Nothing is skipped for facing away:
  // the depth test already keeps the far side of the body out of sight, and a skipped
  // face would let the outline's fill show through as a black patch.
  if (n.z < 0.) n = -n;
  // The eye, as it is painted on the model's own texture (checked against it at Giacomo's
  // request, 2026-12-03): a dark almond-shaped opening lying along the body, inside a
  // pale oval of lid, and nothing else: no white, no glint, no brow. Round it the socket
  // bulges a little, modelled like the blowhole's lip (the surface tilted away from the
  // eye), so the body's own light shades it. Out of the water the opening is solid
  // whatever the ink of the pass (the menu's whale is drawn in a lighter ink, and its
  // eye is what the visitor looks at).
  if (abs(vModel.x) > 0.08) {
    vec2 e = (vModel.zy - EYE) / EYE_SIZE;
    float far = length(e);
    if (far < 4.4) {
      // The opening: as long as EYE_SIZE each way along the body, half as high, pointed.
      if (abs(e.x) < 1. && abs(e.y) < 0.56 * (1. - e.x * e.x)) {
        gl_FragColor = uSide > 0. ? vec4(uColour, 1.) : on;
        return;
      }
      // The lid: a pale oval round it.
      if (length(e / vec2(2., 1.5)) < 1.) { gl_FragColor = vec4(0.); return; }
      // The socket's bulge.
      vec2 out2 = e / far;
      n = normalize(n + 0.6 * (1. - far / 4.4) * (out2.x * vAlong + out2.y * vUp));
    }
  }
  // The blowhole: like the eye it was only painted on the model's texture, so it is made
  // here, on top of the head on the middle line (Giacomo's choice). Not a flat dot: a
  // dark opening, a little longer than wide, inside a raised lip. The lip is modelled,
  // not drawn: the surface is tilted towards the opening on its inner slope and away
  // from it on its outer one, so the light that shades the body shades it too, a bright
  // side and a shadowed side, whichever way the whale is turned.
  if (vModel.y > 0.05) {
    vec2 from = (vModel.xz - BLOWHOLE) / BLOWHOLE_SIZE;
    float hole = length(from);
    if (hole < 1.) { gl_FragColor = on; return; }
    if (hole < 2.8) {
      float slope = hole < 1.7 ? -1.1 : 1.1 * (1. - (hole - 1.7) / 1.1);
      vec2 out2 = from / hole;
      n = normalize(n + slope * (out2.x * vAcross + out2.y * vAlong));
    }
  }
  // Light from the upper left, a little towards the viewer; four flat tones.
  float lit = dot(n, normalize(vec3(-0.5, 0.62, 0.6))) * 0.5 + 0.5;
  float tone = lit > 0.86 ? 0. : lit > 0.68 ? 0.27 : lit > 0.47 ? 0.52 : 0.9;
  // Seen close up and finely, flat tones leave blank flanks and solid black shadows:
  // there the ink follows the light smoothly instead, never quite none and never solid.
  if (uSmooth > 0.5) tone = clamp(1.02 - lit * 1.08, 0.07, 0.74);
  // Blank pixels are written too (not skipped), so the outline underneath and whatever
  // part of the body is behind do not show through the pattern.
  // The pattern repeats every 4 pixels: only the place within one tile goes into it, so
  // the numbers stay small whatever the precision.
  gl_FragColor = tone > bayer4(mod(floor(gl_FragCoord.xy), 4.)) + 0.01 ? on : vec4(0.);
}`;

/** 3 x 3 rotations as column-major arrays of nine, and their product. */
type Mat3 = number[];
const mul3 = (a: Mat3, b: Mat3): Mat3 => {
  const m = new Array<number>(9);
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) m[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  }
  return m;
};
const rotX = (a: number): Mat3 => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
const rotY = (a: number): Mat3 => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
const rotZ = (a: number): Mat3 => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
/** Model to screen for a whale swimming to the right, seen from above: snout to +x, back to the viewer. */
const FROM_ABOVE: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0];

/** 4 x 4 (column-major, sixteen): a rotation about a pivot, and the product a * b. */
type Mat4 = Float32Array;
const about = (r: Mat3, [px, py, pz]: number[]): Mat4 =>
  new Float32Array([
    r[0], r[1], r[2], 0,
    r[3], r[4], r[5], 0,
    r[6], r[7], r[8], 0,
    px - (r[0] * px + r[3] * py + r[6] * pz),
    py - (r[1] * px + r[4] * py + r[7] * pz),
    pz - (r[2] * px + r[5] * py + r[8] * pz),
    1,
  ]);
const mul4 = (a: Mat4, b: Mat4): Mat4 => {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return m;
};

export async function loadWhaleRenderer(url = "/models/sperm-whale-4.bin"): Promise<WhaleRenderer | null> {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: true });
  if (!gl) return null;

  const response = await fetch(url);
  if (!response.ok) return null;
  const data = await response.arrayBuffer();
  const [vertexCount, indexCount, jointCount] = new Uint32Array(data, 0, 4);
  if (jointCount > MAX_JOINTS) return null;
  let at = 16;
  const take = <T>(make: (offset: number) => T, bytes: number): T => {
    const view = make(at);
    at += bytes;
    return view;
  };
  const pivots = take((o) => new Float32Array(data, o, jointCount * 3), jointCount * 12);
  const parents = take((o) => new Int32Array(data, o, jointCount), jointCount * 4);
  const positions = take((o) => new Int16Array(data, o, vertexCount * 3), vertexCount * 6);
  const normals = take((o) => new Int8Array(data, o, vertexCount * 4), vertexCount * 4);
  const skin = take((o) => new Uint8Array(data, o, vertexCount * 4), vertexCount * 4);
  const indices = take((o) => new Uint16Array(data, o, indexCount), indexCount * 2);

  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program");
  gl.useProgram(program);

  const attribute = (name: string, array: ArrayBufferView, size: number, type: number, normalised: boolean, stride: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    const where = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(where);
    gl.vertexAttribPointer(where, size, type, normalised, stride, 0);
  };
  attribute("aPos", positions, 3, gl.SHORT, true, 6);
  attribute("aNormal", normals, 3, gl.BYTE, true, 4);
  attribute("aSkin", skin, 4, gl.UNSIGNED_BYTE, false, 4);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    joint: uniform("uJoint[0]"),
    turn: uniform("uTurn"),
    centre: uniform("uCentre"),
    scale: uniform("uScale"),
    shift: uniform("uShift"),
    lift: uniform("uLift"),
    colour: uniform("uColour"),
    ink: uniform("uInk"),
    mode: uniform("uMode"),
    side: uniform("uSide"),
    smooth: uniform("uSmooth"),
  };
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const pivot = (j: number) => [pivots[j * 3], pivots[j * 3 + 1], pivots[j * 3 + 2]];
  const jointMatrices = new Float32Array(MAX_JOINTS * 16);

  /** Where every joint has taken its part of the body, from the angles of a pose. */
  function skeleton(pose: WhalePose) {
    const world: Mat4[] = [];
    for (let j = 0; j < jointCount; j++) {
      let turn: Mat3;
      if (j === 0) turn = rotX(0);
      // The head is in front of its joint, the tail behind its own: the same bend is the
      // opposite turn.
      else if (j === HEAD) turn = mul3(mul3(rotY(-pose.headSide), rotX(-pose.headUp)), rotZ(pose.headTilt));
      else if (j < FLUKES) turn = mul3(rotY(pose.spineSide[j - SPINE] ?? 0), rotX(pose.spineUp[j - SPINE] ?? 0));
      else if (j < FINS) {
        // A blade gives at its tip and along its trailing edge.
        const side = j === FLUKES ? -1 : 1;
        turn = mul3(rotZ(side * pose.flukeCurl), rotX(pose.flukeCurl * 0.6));
      } else if (j >= FIN_TIPS) {
        const k = j - FIN_TIPS;
        turn = rotZ((k === 0 ? -1 : 1) * pose.finBend[k]);
      } else if (j >= FLUKE_TIPS) {
        turn = mul3(rotZ((j === FLUKE_TIPS ? -1 : 1) * pose.flukeTip), rotX(pose.flukeTip * 0.5));
      } else {
        // Fins: the first is on the x < 0 side, the second mirrors it.
        const k = j - FINS;
        const side = k === 0 ? -1 : 1;
        turn = mul3(mul3(rotZ(side * pose.finLift[k]), rotY(-side * pose.finSweep[k])), rotX(-pose.finTwist[k]));
      }
      const local = about(turn, pivot(j));
      world[j] = parents[j] < 0 ? local : mul4(world[parents[j]], local);
      jointMatrices.set(world[j], j * 16);
    }
    gl!.uniformMatrix4fv(u.joint, false, jointMatrices);
  }

  return {
    canvas,
    draw(poses, { cols, rows, width, height, colour, side, ink, flat = false, smooth = false, outline = 1, hide = [] }) {
      if (canvas.width !== cols || canvas.height !== rows) {
        canvas.width = cols;
        canvas.height = rows;
      }
      gl.viewport(0, 0, cols, rows);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3fv(u.colour, colour);
      gl.uniform1f(u.ink, ink);
      gl.uniform1f(u.side, side === "air" ? 1 : -1);
      gl.uniform1f(u.smooth, smooth ? 1 : 0);
      const count = () => gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      const shifts = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].slice(0, outline > 1 ? 8 : 4);
      const place = (pose: WhalePose) => {
        skeleton(pose);
        // The canvas counts angles clockwise and y downwards; here y is up.
        gl.uniformMatrix3fv(u.turn, false, mul3(rotZ(-pose.heading), mul3(rotY(-pose.pitch), mul3(rotX(pose.roll), FROM_ABOVE))));
        gl.uniform2f(u.centre, (pose.x / width) * 2 - 1, 1 - (pose.y / height) * 2);
        gl.uniform2f(u.scale, (pose.half / width) * 2, (pose.half / height) * 2);
        gl.uniform1f(u.lift, pose.lift);
      };
      for (const pose of poses) {
        place(pose);

        // The outline: the silhouette, one pixel out each way, laid down without depth.
        gl.uniform1f(u.mode, 1);
        gl.depthMask(false);
        gl.disable(gl.DEPTH_TEST);
        for (const [dx, dy] of shifts) {
          gl.uniform2f(u.shift, (dx * outline * 2) / cols, (dy * outline * 2) / rows);
          count();
        }
        // The whale itself, in front of the whales before it whatever their depth values.
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(u.shift, 0, 0);
        gl.uniform1f(u.mode, flat ? 1 : 0);
        count();
      }
      if (hide.length) {
        // Cut out: the silhouette of each part in the air, outline and all, written as nothing.
        gl.uniform1f(u.side, 1);
        gl.uniform1f(u.ink, 0);
        gl.uniform1f(u.mode, 1);
        gl.depthMask(false);
        gl.disable(gl.DEPTH_TEST);
        for (const pose of hide) {
          place(pose);
          for (const [dx, dy] of [[0, 0], ...shifts]) {
            gl.uniform2f(u.shift, (dx * outline * 2) / cols, (dy * outline * 2) / rows);
            count();
          }
        }
        gl.uniform2f(u.shift, 0, 0);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
      }
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
