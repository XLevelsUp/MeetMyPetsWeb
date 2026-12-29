"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import styles from "./lost-spot.module.css";

type Point = readonly [number, number];
type Side = "right" | "left";
type Key = readonly [time: number, points: readonly Point[], turning?: true];

// Everything is measured on a 380-wide copy of the drawing; the stage is wider to hold the socket.
const WIDTH = 380;
const HEIGHT = (380 * 870) / 660;
const STAGE = 490;
// The story in seconds. The opening plays once and must match the 404's delay in lost-spot.module.css; then the search repeats.
const UNPLUG = 1.5;
const LANDED = 2.5;
const SEARCH = 3.2;
const LOOP = 8;
const LOOK_LEFT = 5.2;
const LOOK_BACK = 8.2;

const NAVY = "#03218c";
const PURPLE = "#6a0fc9";

// The face is drawn on top of the faceless drawings, so it can slide round the head in a turn. Both sides list matching points, clockwise from the top left.
const NOSE: Record<Side, Point[]> = {
  right: [[285, 157], [297, 155], [308, 153.4], [314.5, 157], [317.6, 167], [318, 178], [312, 179.5], [301, 176.5], [291, 168]],
  left: [[125, 130.5], [133, 127], [145, 130.5], [158, 134.5], [151, 145], [139, 153.5], [126, 156], [120, 154.5], [122, 142]],
};
const DOTS: Record<Side, Point[]> = { right: [[278.5, 186.5], [291.5, 187], [284.5, 195.5]], left: [[147, 166], [159, 166], [152.5, 175]] };
const EYES = { right: { radius: 24.5, glint: 8.5 }, left: { radius: 26.3, glint: -9.5 } };

// Moving points of the head: left ear, right ear, nose, eye, jaw, and the mouth where the wire hangs.
const EYE = 3;
const MOUTH = 5;
const HEAD: Record<Side, Point[]> = {
  right: [[178, 118], [228, 118], [318, 152], [217, 202], [240, 257], [283, 248]],
  left: [[225, 98], [280, 112], [137, 127], [223, 191], [190, 245], [165, 243]],
};
// The same places on the body in both drawings, so one can melt into the other.
const BODY: Record<Side, Point[]> = {
  right: [[95, 390], [210, 427], [297, 400], [185, 375], [100, 358], [262, 290], [150, 297], [243, 360], [110, 422]],
  left: [[95, 390], [212, 428], [308, 398], [185, 378], [100, 362], [268, 290], [150, 302], [247, 357], [110, 424]],
};
// Back of the neck: at rest and half way through a turn.
const NAPE: Record<Side, readonly [Point, Point]> = { right: [[170, 230], [176, 232]], left: [[273, 230], [266, 232]] };
const TAIL: Record<Side, Point> = { right: [67, 320], left: [67, 325] };
const EDGES: Point[] = [[0, 0], [190, 0], [380, 0], [0, 250], [380, 250], [0, 500], [190, 500], [380, 500]];
const SOURCE: Record<Side, Point[]> = {
  right: [...HEAD.right, NAPE.right[0], ...BODY.right, TAIL.right, ...EDGES],
  left: [...HEAD.left, NAPE.left[0], ...BODY.left, TAIL.left, ...EDGES],
};

// Head poses, named for what the dog is doing.
const PULLING: Point[] = [[163, 119], [213, 114], [301, 140], [203, 197], [225, 253], [267, 242]];
const JOLT: Point[] = [[150, 128], [199, 121], [298, 143], [203, 203], [218, 258], [268, 250]];
const AT_SOCKET: Point[] = [[186, 123], [237, 124], [318, 172], [223, 209], [242, 264], [283, 258]];
const PLUGGING: Point[] = [[191, 128], [242, 130], [319, 184], [227, 215], [244, 269], [284, 266]];
const PUZZLED: Point[] = [[150, 131], [201, 124], [302, 145], [207, 205], [224, 260], [271, 252]];
// Half way through a turn both drawings take the same front-on outline, mirrored about x = 221.
const TURN_RIGHT: Point[] = [[196, 129], [246, 129], [264, 180], [221, 210], [236, 268], [262, 262]];
const TURN_LEFT: Point[] = [[196, 129], [246, 129], [178, 180], [221, 210], [206, 268], [180, 262]];
const SEARCHING = HEAD.left;
const HEAD_UP: Point[] = [[240, 103], [283, 124], [139, 104], [212, 189], [180, 238], [160, 243]];
const LEVEL: Point[] = [[231, 98], [287, 112], [135, 122], [227, 190], [196, 242], [165, 242]];

// The search starts and ends on the same held pose, so its repeat cannot be seen.
const RIGHT_KEYS: Key[] = [
  [0, PLUGGING], [0.4, PULLING], [0.7, PULLING], [1, AT_SOCKET], [1.35, PULLING], [UNPLUG, PULLING], [1.75, JOLT], [2.3, JOLT], [LANDED + 0.12, AT_SOCKET],
  [3, PUZZLED], [3.5, PUZZLED], [4, AT_SOCKET], [4.86, AT_SOCKET], [LOOK_LEFT, TURN_RIGHT, true], [LOOK_BACK, TURN_RIGHT, true], [8.58, PUZZLED], [SEARCH + LOOP, PUZZLED],
];
const LEFT_KEYS: Key[] = [[LOOK_LEFT, TURN_LEFT, true], [5.58, SEARCHING], [6.05, SEARCHING], [6.6, HEAD_UP], [7.1, HEAD_UP], [7.6, LEVEL], [7.86, LEVEL], [LOOK_BACK, TURN_LEFT, true]];

// Which question marks show when: their place in question-marks.webp, start and end.
const MARKS = [[0, 3.75, 4.8], [1, 5.65, 6.35], [2, 6.6, 7.5], [3, 8.8, 9.9]] as const;

// Wire on the ground, from behind the dog up to the mouth. The last points follow the head.
const WIRE: Record<Side, Point[]> = {
  right: [[108, 421], [66, 423], [39, 446], [72, 470], [150, 478], [232, 459], [280, 414], [288, 368], [277, 316], [271, 281], [274, 259], [283, 248]],
  left: [[108, 422], [66, 426], [41, 449], [66, 467], [106, 470], [152, 456], [182, 424], [194, 372], [194, 316], [187, 278], [178, 254], [166, 243]],
};
const FOLLOW = [0, 0, 0, 0, 0, 0, 0, 0.05, 0.3, 0.7, 0.95, 1];
const BEHIND_DOG = 2;

const SOCKET = { x: 370, y: 388, width: (188 / 660) * 380, height: (111 / 660) * 380 };
const BOLT = { x: 398, y: 298, width: (80 / 660) * 380, height: (124 / 660) * 380 };
// The plug pushed into the socket: where its wire joins, and its tilt.
const PLUGGED = { x: 353, y: 408.5, turn: -1.24 };

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (from: number, to: number, t: number) => {
  const p = clamp((t - from) / (to - from));
  return p * p * p * (p * (6 * p - 15) + 10);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoints = (a: readonly Point[], b: readonly Point[], t: number): Point[] => a.map((p, i) => [mix(p[0], b[i][0], t), mix(p[1], b[i][1], t)]);

// A curve through every key pose: it eases in and out of rests, runs straight on through the others, and is fastest mid-turn.
function headAt(keys: Key[], time: number): Point[] {
  const last = keys.length - 1;
  if (time <= keys[0][0]) return [...keys[0][1]];
  if (time >= keys[last][0]) return [...keys[last][1]];
  const i = keys.findIndex((k, n) => n < last && time < keys[n + 1][0]);
  const [before, a, b, after] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(last, i + 2)]];
  const span = b[0] - a[0];
  const t = (time - a[0]) / span;
  const slope = (p: Key, key: Key, q: Key, n: number, axis: 0 | 1) => {
    if (key[2]) return 1.7 * (b[1][n][axis] - a[1][n][axis]);
    const [from, at, to] = [p[1][n][axis], key[1][n][axis], q[1][n][axis]];
    return (at - from) * (to - at) <= 0 ? 0 : ((to - from) / (q[0] - p[0])) * span * 0.8;
  };
  const at = (n: number, axis: 0 | 1) => {
    const start = a[1][n][axis];
    const end = b[1][n][axis];
    // A held pose stays held.
    if (start === end) return start;
    return (2 * t ** 3 - 3 * t ** 2 + 1) * start + (t ** 3 - 2 * t ** 2 + t) * slope(before, a, b, n, axis) + (3 * t ** 2 - 2 * t ** 3) * end + (t ** 3 - t ** 2) * slope(a, b, after, n, axis);
  };
  return a[1].map((_, n): Point => [at(n, 0), at(n, 1)]);
}

// 0 facing right, 1 facing left.
const turnedAt = (time: number) => smooth(LOOK_LEFT - 0.36, LOOK_LEFT + 0.36, time) * (1 - smooth(LOOK_BACK - 0.36, LOOK_BACK + 0.36, time));
const mouthAt = (time: number) => mixPoints([headAt(RIGHT_KEYS, time)[MOUTH]], [headAt(LEFT_KEYS, time)[MOUTH]], turnedAt(time))[0];

function sceneAt(time: number) {
  const turned = turnedAt(time);
  const showLeft = smooth(LOOK_LEFT - 0.025, LOOK_LEFT + 0.025, time) * (1 - smooth(LOOK_BACK - 0.025, LOOK_BACK + 0.025, time));
  const breath = 1.3 * Math.sin((time / LOOP) * Math.PI * 6);
  const heads: Record<Side, Point[]> = { right: headAt(RIGHT_KEYS, time), left: headAt(LEFT_KEYS, time) };
  for (const side of ["right", "left"] as const) heads[side] = heads[side].map(([x, y]) => [x, y + breath]);

  const happy = smooth(0, 0.3, time) * (1 - smooth(1, 1.4, time));
  const wag = mix(3, 9, happy) * Math.sin((time / LOOP) * Math.PI * 2 * 12);
  const body = mixPoints(BODY.right, BODY.left, turned);
  const tail: Point = [67 + wag * 0.8, mix(TAIL.right[1], TAIL.left[1], turned) - wag * 0.45];
  const turning = Math.max(...[LOOK_LEFT, LOOK_BACK].map((at) => 1 - smooth(0, 0.36, Math.abs(time - at))));
  const napeOf = (side: Side): Point => {
    const [rest, middle] = NAPE[side];
    const nod = heads[side][EYE][0] - HEAD[side][EYE][0];
    return [mix(rest[0] + nod * 0.6, middle[0], turning), mix(rest[1], middle[1], turning)];
  };
  const target = (side: Side): Point[] => [...heads[side], napeOf(side), ...body, tail, ...EDGES];

  const blink = Math.min(...[0.05, UNPLUG + 0.08, LANDED + 0.06, 4.3, 6.9, 9.3, 10.5].map((at) => Math.abs(time - at) / 0.11));
  const mouth = mixPoints([heads.right[MOUTH]], [heads.left[MOUTH]], turned)[0];
  return { target, turned, showLeft, eyeOpen: Math.min(1, Math.max(0.07, blink)), mouth };
}

const bend = (squared: number) => (squared < 1e-9 ? 0 : squared * Math.log(squared));

// Thin-plate spline: a smooth bend of the whole picture that puts every point exactly on its target.
function bendWeights(target: Point[], source: Point[]): [number, number][] {
  const n = target.length;
  const rows = target.map((p, i) => [...target.map((q) => bend((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2)), 1, p[0], p[1], source[i][0] - p[0], source[i][1] - p[1]]);
  rows.push([...target.map(() => 1), 0, 0, 0, 0, 0], [...target.map((p) => p[0]), 0, 0, 0, 0, 0], [...target.map((p) => p[1]), 0, 0, 0, 0, 0]);
  const size = n + 3;
  for (let i = 0; i < size; i++) {
    let pivot = i;
    for (let r = i + 1; r < size; r++) if (Math.abs(rows[r][i]) > Math.abs(rows[pivot][i])) pivot = r;
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let r = 0; r < size; r++) {
      if (r === i) continue;
      const f = rows[r][i] / rows[i][i];
      if (f !== 0) for (let c = i; c < size + 2; c++) rows[r][c] -= f * rows[i][c];
    }
  }
  return rows.map((row, i) => [row[size] / row[i], row[size + 1] / row[i]]);
}

// Moves points of a drawing along with its bend.
function carry(points: Point[], source: Point[], target: Point[]): Point[] {
  const w = bendWeights(source, target);
  const n = source.length;
  return points.map(([x, y]) => {
    const moved = [x, y].map((value, axis) => value + w[n][axis] + w[n + 1][axis] * x + w[n + 2][axis] * y);
    source.forEach((p, i) => {
      const k = bend((x - p[0]) ** 2 + (y - p[1]) ** 2);
      moved[0] += w[i][0] * k;
      moved[1] += w[i][1] * k;
    });
    return [moved[0], moved[1]];
  });
}

const COLUMNS = 24;
const ROWS = 32;

// For every grid point on screen, the place in the drawing to take the colour from.
function fillGrid(grid: Float32Array, target: Point[], source: Point[]) {
  const w = bendWeights(target, source);
  const n = target.length;
  let at = 0;
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      const x = (column / COLUMNS) * WIDTH;
      const y = (row / ROWS) * HEIGHT;
      let dx = w[n][0] + w[n + 1][0] * x + w[n + 2][0] * y;
      let dy = w[n][1] + w[n + 1][1] * x + w[n + 2][1] * y;
      for (let i = 0; i < n; i++) {
        const k = bend((x - target[i][0]) ** 2 + (y - target[i][1]) ** 2);
        dx += w[i][0] * k;
        dy += w[i][1] * k;
      }
      grid[at++] = x + dx;
      grid[at++] = y + dy;
    }
  }
}

const VERTEX = `#version 300 es
in vec2 place;
in vec2 from;
out vec2 spot;
void main() {
  spot = from;
  gl_Position = vec4(place.x * 2.0 - 1.0, 1.0 - place.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 spot;
out vec4 colour;
uniform sampler2D picture;
uniform float strength;
void main() {
  colour = texture(picture, spot / vec2(${WIDTH.toFixed(1)}, ${HEIGHT.toFixed(4)})) * strength;
}`;

// Returns a function that bends one drawing of the dog and shows it at the given strength, or null when the browser cannot do it.
function createDog(canvas: HTMLCanvasElement, pictures: Record<Side, HTMLImageElement>) {
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const places: number[] = [];
  const corners: number[] = [];
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      places.push(column / COLUMNS, row / ROWS);
      if (row === ROWS || column === COLUMNS) continue;
      const a = row * (COLUMNS + 1) + column;
      const b = a + COLUMNS + 1;
      corners.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const attribute = (name: string) => {
    const buffer = gl.createBuffer();
    const location = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  };
  attribute("place");
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(places), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW);
  attribute("from");
  const grid = new Float32Array(places.length);

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const texture = (image: HTMLImageElement) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const textures = { right: texture(pictures.right), left: texture(pictures.left) };
  const strength = gl.getUniformLocation(program, "strength");
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    clear(width: number, height: number) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    draw(side: Side, target: Point[], amount: number) {
      fillGrid(grid, target, SOURCE[side]);
      gl.bufferData(gl.ARRAY_BUFFER, grid, gl.DYNAMIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, textures[side]);
      gl.uniform1f(strength, amount);
      gl.drawElements(gl.TRIANGLES, corners.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}

function strokeThrough(pen: CanvasRenderingContext2D, points: Point[], from: number, to: number) {
  pen.beginPath();
  pen.moveTo(...points[from]);
  for (let i = from; i < to; i++) {
    const [p, a, b, q] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    pen.bezierCurveTo(a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6, b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6, b[0], b[1]);
  }
  pen.stroke();
}

const lengthOf = (points: Point[]) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);

function drawEye(pen: CanvasRenderingContext2D, [x, y]: Point, side: Side, away: number, open: number) {
  // Away runs from 0, facing us, to 1, gone round the far side of the head.
  const angle = clamp(away) * (Math.PI / 2);
  const wide = Math.cos(angle);
  if (wide < 0.03) return;
  const { radius, glint } = EYES[side];
  pen.save();
  pen.translate(x + (side === "right" ? -1 : 1) * (32 * Math.sin(angle) + 30 * clamp(away) ** 6), y);
  pen.scale(wide, open);
  pen.fillStyle = NAVY;
  pen.beginPath();
  pen.arc(0, 0, radius, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#e4f1fd";
  pen.beginPath();
  pen.arc(glint, 0.8, 4.3, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
}

function drawFace(pen: CanvasRenderingContext2D, right: Point[], left: Point[], turned: number, open: number) {
  const across = (points: Record<Side, Point[]>) => mixPoints(carry(points.right, SOURCE.right, right), carry(points.left, SOURCE.left, left), turned);
  drawEye(pen, right[EYE], "right", turned / 0.72, open);
  drawEye(pen, left[EYE], "left", (1 - turned) / 0.72, open);
  pen.fillStyle = NAVY;
  // Facing us, the nose is at its widest.
  const flat = across(NOSE);
  const middle = flat.reduce((sum, p) => sum + p[0], 0) / flat.length;
  const nose = flat.map(([x, y]): Point => [middle + (x - middle) * (1 + 0.75 * Math.sin(Math.PI * turned)), y]);
  const between = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  pen.beginPath();
  pen.moveTo(...between(nose[nose.length - 1], nose[0]));
  nose.forEach((p, i) => pen.quadraticCurveTo(...p, ...between(p, nose[(i + 1) % nose.length])));
  pen.fill();
  for (const [x, y] of across(DOTS)) {
    pen.beginPath();
    pen.arc(x, y, 2.9, 0, Math.PI * 2);
    pen.fill();
  }
}

function drawPlug(pen: CanvasRenderingContext2D, x: number, y: number, turn: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.lineWidth = 8.5;
  pen.beginPath();
  for (const prong of [-7, 8]) {
    pen.moveTo(prong, 30);
    pen.lineTo(prong, 38);
  }
  pen.stroke();
  pen.fillStyle = "#eef4fc";
  pen.lineWidth = 6;
  pen.beginPath();
  pen.moveTo(-15.5, 28);
  pen.bezierCurveTo(-16.5, 11, -9, 3, 0, 3);
  pen.bezierCurveTo(9, 3, 16.5, 11, 15.5, 28);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.lineWidth = 9;
  pen.beginPath();
  pen.moveTo(-14, 27.5);
  pen.lineTo(14, 27.5);
  pen.stroke();
  pen.restore();
}

// Short lines flying out from where the plug leaves or enters the socket.
function drawBurst(pen: CanvasRenderingContext2D, age: number, colour: string) {
  if (age < 0 || age > 0.42) return;
  const p = age / 0.42;
  pen.save();
  pen.strokeStyle = colour;
  pen.lineWidth = 5 * (1 - p * 0.6);
  pen.globalAlpha = 1 - p * p;
  pen.beginPath();
  for (const angle of [-2.75, -2.2, -1.65, -1.1, 2.6]) {
    const near = 20 + 22 * (1 - (1 - p) ** 3);
    const far = near + 13 * (1 - p);
    pen.moveTo(380 + Math.cos(angle) * near, 414 + Math.sin(angle) * near);
    pen.lineTo(380 + Math.cos(angle) * far, 414 + Math.sin(angle) * far);
  }
  pen.stroke();
  pen.restore();
}

type Pictures = Record<Side | "marks" | "socket" | "bolt", HTMLImageElement>;

function createScene(stage: HTMLCanvasElement, pictures: Pictures): ((time: number) => void) | null {
  const pen = stage.getContext("2d");
  const dogCanvas = document.createElement("canvas");
  const dog = createDog(dogCanvas, pictures);
  if (!pen || !dog) return null;

  return (time) => {
    const density = Math.min(window.devicePixelRatio || 1, 2.5);
    const scale = (stage.clientWidth * density) / STAGE;
    const width = Math.round(STAGE * scale);
    const height = Math.round(HEIGHT * scale);
    if (!width) return;
    if (stage.width !== width || stage.height !== height) {
      stage.width = width;
      stage.height = height;
    }
    const scene = sceneAt(time);
    dog.clear(Math.round(WIDTH * scale), height);
    // One drawing always stays solid: the next fades in on top, then the old one fades out behind it.
    if (scene.showLeft < 1) dog.draw("right", scene.target("right"), Math.min(1, 2 - 2 * scene.showLeft));
    if (scene.showLeft > 0) dog.draw("left", scene.target("left"), Math.min(1, 2 * scene.showLeft));

    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, STAGE, HEIGHT);
    pen.lineCap = "round";
    pen.lineJoin = "round";
    pen.strokeStyle = NAVY;

    const since = time - UNPLUG;
    const lit = time < UNPLUG;
    // The socket is tugged along, kicks back when the plug comes out, and takes a small push when it goes in.
    const tug = -5 * smooth(1, 1.35, time) * (lit ? 1 : 0);
    const kick = since > 0 ? 13 * Math.exp(-5 * since) * Math.sin(14 * since) : 0;
    const push = 6 * Math.exp(-7 * time) * Math.sin(16 * time);
    const socketShift = tug + kick + push;
    pen.drawImage(pictures.socket, SOCKET.x + socketShift, SOCKET.y, SOCKET.width, SOCKET.height);

    const glow = 0.5 + 0.5 * Math.sin((time / LOOP) * Math.PI * 16);
    const pop = 0.6 * Math.exp(-6 * time);
    const flicker = since > 0.12 && since < 0.27 ? 0.9 : 0.22;
    const boltSize = lit ? 1 + 0.08 * glow + pop : 0.92;
    pen.save();
    pen.globalAlpha = lit ? 1 : flicker;
    pen.translate(BOLT.x + BOLT.width / 2, BOLT.y + BOLT.height / 2);
    pen.scale(boltSize, boltSize);
    pen.drawImage(pictures.bolt, -BOLT.width / 2, -BOLT.height / 2, BOLT.width, BOLT.height);
    pen.restore();

    const { mouth, turned } = scene;
    const rest = mixPoints(WIRE.right, WIRE.left, turned);
    const end = rest[rest.length - 1];
    const wire = rest.map((p, i): Point => [p[0] + (mouth[0] - end[0]) * FOLLOW[i], p[1] + (mouth[1] - end[1]) * FOLLOW[i]]);
    pen.lineWidth = 9.6;
    strokeThrough(pen, wire, 0, BEHIND_DOG);
    pen.drawImage(dogCanvas, 0, 0, WIDTH, HEIGHT);
    drawFace(pen, scene.target("right"), scene.target("left"), turned, scene.eyeOpen);
    strokeThrough(pen, wire, BEHIND_DOG, wire.length - 1);

    // The loose end: stretched to the socket, or swinging from the mouth like a weight on a string.
    const socketX = PLUGGED.x + socketShift;
    const freed = lit ? 0 : smooth(0, 0.42, since);
    const lag = mouthAt(time - 0.14)[0] - mouthAt(time)[0];
    const pivotX = mouth[0] + mix(1, -0.65, turned) * 23 * freed;
    const fade = Math.exp(-2.3 * Math.max(0, since));
    const pull = Math.atan2(socketX - mouth[0], PLUGGED.y - mouth[1]);
    const angle = fade * (pull * Math.cos(7 * since) - 0.3 * Math.sin(7 * since)) + freed * (0.09 * Math.sin((time / LOOP) * Math.PI * 16) + 0.5 * Math.tanh(lag * 0.025));
    const length = mix(Math.hypot(socketX - mouth[0], PLUGGED.y - mouth[1]), 46, freed);
    const held = 1 - freed;
    const plugX = lit ? socketX : pivotX + Math.sin(angle) * length;
    const plugY = lit ? PLUGGED.y : mouth[1] + Math.cos(angle) * length;
    const turn = mix(PLUGGED.turn, -angle, freed);
    const side = mix(1, -0.65, turned);
    const first: Point = [mouth[0] + mix(side * 15, 40, held), mouth[1] + mix(-1, 8, held)];
    const back = mix(24, 44, held);
    const second: Point = [plugX + Math.sin(turn) * back, plugY - Math.cos(turn) * back];
    const strokeLoose = () => {
      pen.beginPath();
      pen.moveTo(...mouth);
      pen.bezierCurveTo(...first, ...second, plugX, plugY + 3);
      pen.stroke();
    };
    pen.lineWidth = 9.6;
    strokeLoose();

    // While plugged in, light runs from the socket up through the wire.
    const beat = time / 0.7;
    if (lit && beat < 2) {
      const looseLength = lengthOf([mouth, first, second, [plugX, plugY]]) * 0.95;
      const wireLength = lengthOf(wire.slice(BEHIND_DOG)) * 1.02;
      const travelled = (beat % 1) * (looseLength + wireLength + 60);
      pen.save();
      pen.strokeStyle = "#6dffb4";
      pen.lineWidth = 4.6;
      pen.setLineDash([54, 9999]);
      pen.lineDashOffset = travelled - looseLength;
      strokeLoose();
      pen.lineDashOffset = travelled - looseLength - wireLength;
      if (travelled > looseLength - 54) strokeThrough(pen, wire, BEHIND_DOG, wire.length - 1);
      pen.restore();
    }
    drawPlug(pen, plugX, plugY, turn);

    drawBurst(pen, since, PURPLE);
    drawBurst(pen, time, "#05ad5c");

    for (const [index, from, to] of MARKS) {
      if (time < from || time > to) continue;
      const shown = smooth(from, from + 0.22, time) * (1 - smooth(to - 0.2, to, time));
      const lift = 12 * (1 - smooth(from, from + 0.35, time)) - 6 * smooth(to - 0.25, to, time);
      pen.globalAlpha = shown;
      pen.drawImage(pictures.marks, index * 462, 0, 462, 609, 0, lift, WIDTH, HEIGHT);
      pen.globalAlpha = 1;
    }
  };
}

async function loadPicture(name: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `/404/${name}.webp`;
  await image.decode();
  return image;
}

// The plug pops out once as the page opens; then the dog keeps looking around for the reason.
export function PuzzledDog() {
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLCanvasElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let active = true;
    Promise.all(["dog-base-right", "dog-base-left", "question-marks", "socket", "bolt"].map(loadPicture))
      .then(([right, left, marks, socket, bolt]) => {
        const stage = stageRef.current;
        if (!active || !stage) return;
        const paint = createScene(stage, { right, left, marks, socket, bolt });
        if (!paint) return;
        // The box carries an empty CSS animation; following its clock keeps the dog in step with the 404 and clouds.
        const clock = boxRef.current?.getAnimations()[0];
        const draw = () => {
          const seconds = Number(clock?.currentTime ?? 0) / 1000;
          paint(seconds < SEARCH ? seconds : SEARCH + ((seconds - SEARCH) % LOOP));
          frame = requestAnimationFrame(draw);
        };
        draw();
        setMoving(true);
      })
      .catch(() => {});
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={boxRef} className={styles.dog}>
      <picture className="contents">
        <source media="(prefers-reduced-motion: reduce)" srcSet="/404/dog-lost.webp" />
        <img src="/404/dog-plugged.webp" alt="" className={cn(styles.stage, moving && "invisible")} />
      </picture>
      <canvas ref={stageRef} className={styles.stage} />
    </div>
  );
}
