// 雷切輪廓、依板厚分板排版、3D 列印實體。紅線切割、藍線雕刻，單位 mm，不另做縮放。
import {
  COLLAR, COL_TENON_W, DIA_TENON_W, DIA_HOLE, GUSSET_H, GUSSET_LEG, GUSSET_TENON,
  HUB_LEN, HUB_R, ROTOR_X, TURN, BOOM, GEAR_FRONT_X, GEAR_PLATE, GEAR_EXT,
  GEAR_HOLE_XS, STUD_XS, DECK, HEX_CORNER, VERSION, NUT_AF, SOCKET_CHAMFER, DEFAULTS,
  BASE_CORNER_R, BASE_CROSS, baseWindowSize, baseStyleWindows, baseWinLabel,
  LOCK_DIA, LOCK_C, tailSlot, round1,
} from './calc.mjs';

export {BASE_CORNER_R};

const r2 = v => Math.round(v * 100) / 100;

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return a / 2;
}
export function ccw(pts) {
  const q = pts.map(p => [r2(p[0]), r2(p[1])]);
  const c = [];
  for (const p of q) {
    const last = c[c.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) c.push(p);
  }
  if (c.length > 2 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1]) c.pop();
  return signedArea(c) < 0 ? c.reverse() : c;
}

/** 壁板外形。右緣從缺口起、左緣從指起，四片同形轉 90° 可咬合。 */
export function wallOutline(spec) {
  const T = spec.T, W = spec.OUT, tw = COL_TENON_W;
  const ten = spec.topTenon || T;
  const u0 = spec.body0, u1 = spec.body1, n = spec.nSeg;
  const outer = W / 2, inner = W / 2 - T;
  const pts = [[-tw / 2, 0], [tw / 2, 0], [tw / 2, u0]];
  for (let i = 0; i < n; i++) {
    const tab = i % 2 === 1;
    const v = tab ? outer : inner;
    const a = u0 + i * spec.pitch, b = a + spec.pitch;
    pts.push([v, a], [v, b]);
  }
  pts.push([tw / 2, u1], [tw / 2, u1 + ten], [-tw / 2, u1 + ten], [-tw / 2, u1]);
  for (let i = n - 1; i >= 0; i--) {
    const tab = i % 2 === 0;
    const v = tab ? -outer : -inner;
    const b = u0 + (i + 1) * spec.pitch, a = u0 + i * spec.pitch;
    pts.push([v, b], [v, a]);
  }
  pts.push([-tw / 2, u0]);
  return ccw(pts);
}

export function rect(x0, y0, x1, y1) {
  return ccw([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
}

/** 圓角矩形。A1 外框和象限窗共用同一條折線，雷切、俯視和 3D 一致。每角至少 12 段。 */
export const BASE_CORNER_SEGS = 16;

export function roundedRect(x0, y0, x1, y1, r = BASE_CORNER_R, segs = BASE_CORNER_SEGS) {
  const left = Math.min(x0, x1), right = Math.max(x0, x1);
  const bottom = Math.min(y0, y1), top = Math.max(y0, y1);
  const w = right - left, h = top - bottom;
  const rad = Math.min(Math.max(0, r), w / 2, h / 2);
  const n = Math.max(12, segs);
  if (rad < 0.05) return rect(left, bottom, right, top);
  const corners = [
    [right - rad, bottom + rad, -Math.PI / 2],
    [right - rad, top - rad, 0],
    [left + rad, top - rad, Math.PI / 2],
    [left + rad, bottom + rad, Math.PI],
  ];
  const pts = [];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (Math.PI / 2) * (i / n);
      pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
  }
  return ccw(pts);
}

export function wallHoles(spec, kind) {
  const holes = [];
  const sw = DIA_TENON_W + 0.2, sh = spec.params.slotFit;
  if (kind === 'slot') {
    for (const z of spec.diaZ) holes.push(rect(-sw / 2, z - sh / 2, sw / 2, z + sh / 2));
  }
  if (kind === 'wire') {
    const w = spec.wire;
    holes.push(rect(w.x0, w.y0, w.x1, w.y1));
  }
  return holes;
}

export function diaphragmPoly(spec) {
  const h = spec.INN / 2, T = spec.T, tw = DIA_TENON_W / 2;
  return ccw([
    [-h, -h], [h, -h], [h, -tw], [h + T, -tw], [h + T, tw], [h, tw], [h, h],
    [-h, h], [-h, tw], [-h - T, tw], [-h - T, -tw], [-h, -tw],
  ]);
}

export function gussetPoly(spec) {
  const tab = spec.baseT;
  // 榫固定在離柱面 35～75，不跟腳長連動，A1 的榫槽才維持不變。
  const x0 = 35, x1 = x0 + GUSSET_TENON;
  // 套框比柱面外伸 (COLLAR-OUT)/2。補強片底角讓出這一段，避免和套框佔同一塊木料。
  const clearX = (COLLAR - spec.OUT) / 2 + 0.3;
  const clearY = spec.T + 0.2;
  return ccw([
    [clearX, 0], [x0, 0], [x0, -tab], [x1, -tab], [x1, 0],
    [GUSSET_LEG, 0], [GUSSET_LEG, 40], [30, 40], [20, 50], [20, GUSSET_H], [0, GUSSET_H],
    [0, clearY], [clearX, clearY],
  ]);
}

export function hex(cx, cy, af, rotDeg = 0) {
  const R = (af / 2) / Math.cos(Math.PI / 6);
  const rot = rotDeg * Math.PI / 180;
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3 + rot;
    pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  return ccw(pts);
}

export function circlePts(cx, cy, r, n = 48) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return ccw(pts);
}

function bounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return {x0, y0, x1, y1, w: x1 - x0, h: y1 - y0};
}

function mapPath(pts, map) {
  let s = '';
  pts.forEach((p, i) => {
    const [x, y] = map(p);
    s += `${i ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)} `;
  });
  return `<path d="${s}Z"/>`;
}

/** 每個零件：local polys、holes、engrave、bbox、放到圖紙的 draw。 */
export function laserParts(spec) {
  const parts = [];
  const push = (p) => parts.push(p);

  const feat = baseFeatures(spec);
  const engrave = [...feat.bags, {kind: 'cross', x: 0, y: 0, s: 12}, {kind: 'text', text: `A1 ${spec.params.base}×${spec.params.baseT}`, x: 0, y: 28}];
  const winLabel = baseWinLabel(spec.params.baseWin);
  push(part('base', `A1 底板・${winLabel} ${spec.params.base}×${spec.params.base}×${spec.params.baseT}`, 1, feat.outline, [...feat.columnSlots, ...feat.gussetSlots, ...feat.windows], engrave, 'A1'));

  const wOut = wallOutline(spec);
  for (let i = 0; i < 2; i++) push(part('wall-slot-' + i, 'B1 壁板・有槽', 1, wOut, wallHoles(spec, 'slot'), [{kind: 'text', text: 'B1 上·槽', x: 0, y: spec.wallLen - 14}], 'B1'));
  push(part('wall-wire', 'B2 壁板・出線', 1, wOut, wallHoles(spec, 'wire'), [{kind: 'text', text: 'B2 上·出線', x: 0, y: spec.wallLen - 14}], 'B2'));
  push(part('wall-plain', 'B3 壁板・平', 1, wOut, [], [{kind: 'text', text: 'B3 上', x: 0, y: spec.wallLen - 14}], 'B3'));

  const dia = diaphragmPoly(spec);
  const diaHoles = [circlePts(0, 0, spec.holeR, 40)];
  for (let i = 0; i < spec.params.diaphragms; i++) {
    push(part('dia-' + i, 'B4 隔板', 1, dia, diaHoles, [{kind: 'text', text: 'B4 隔' + (i + 1), x: 0, y: spec.INN / 2 - 6}], 'B4'));
  }
  if (spec.params.diaphragms > 0) {
    push(part('dia-spare', 'B4 隔板・備品', 1, dia, diaHoles, [{kind: 'text', text: 'B4 備品', x: 0, y: spec.INN / 2 - 6}], 'B4備'));
  }

  const gus = gussetPoly(spec);
  for (let i = 0; i < 4; i++) push(part('gus-' + i, 'A2 補強片', 1, gus, [], [{kind: 'text', text: 'A2', x: 28, y: 20}], 'A2'));

  const col = rect(-COLLAR / 2, -COLLAR / 2, COLLAR / 2, COLLAR / 2);
  const colHole = rect(-(spec.OUT + 0.4) / 2, -(spec.OUT + 0.4) / 2, (spec.OUT + 0.4) / 2, (spec.OUT + 0.4) / 2);
  push(part('collar', 'A3 柱腳框', 1, col, [colHole], [{kind: 'text', text: 'A3', x: 0, y: COLLAR / 2 - 8}], 'A3'));

  const plates = yawPlates(spec);
  push(plates.upper);
  push(plates.l1);
  push(plates.l2);

  const boom = boomGeom(spec);
  push(part('boom', `D2 尾桿 30×5×${BOOM.len}`, 1, boom.outline, boom.holes, boom.eng, 'D2'));

  const gear = gearCorrection(spec);
  push(part('gear-lower', 'D1 齒輪底板・加長 270×5', 1, gear.outline, gear.holes, [
    {kind: 'text', text: 'D1 加長接尾', x: 240, y: 9},
  ], 'D1'));
  gear.guides.forEach((gd, i) => {
    push(part('gear-guide-' + i, 'D3 尾桿導條', 1, gd, [], [
      {kind: 'text', text: 'D3', x: 30, y: 4},
    ], 'D3'));
  });

  return parts;
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 < 1e-12 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function polyDist(a, b) {
  if (a.some(p => pointInPoly(p[0], p[1], b)) || b.some(p => pointInPoly(p[0], p[1], a))) return 0;
  let d = Infinity;
  for (const p of a) for (let i = 0; i < b.length; i++) d = Math.min(d, segDist(p[0], p[1], b[i][0], b[i][1], b[(i + 1) % b.length][0], b[(i + 1) % b.length][1]));
  for (const p of b) for (let i = 0; i < a.length; i++) d = Math.min(d, segDist(p[0], p[1], a[i][0], a[i][1], a[(i + 1) % a.length][0], a[(i + 1) % a.length][1]));
  return d;
}
function minGap(holes, windows) {
  let d = Infinity;
  for (const h of holes) for (const w of windows) d = Math.min(d, polyDist(h, w));
  return d;
}

/** A1 的外框、八個榫槽、四個象限窗和沙袋框。窗挖下的料不拿去排其他零件。 */
export function baseFeatures(spec) {
  const half = spec.params.base / 2;
  const outline = roundedRect(-half, -half, half, half);
  const slotW = COL_TENON_W + 0.4, slotT = spec.params.slotFit;
  const cWall = spec.OUT / 2 - spec.T / 2;
  const columnSlots = [];
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const cx = dx * cWall, cy = dy * cWall;
    if (dy !== 0) columnSlots.push(rect(cx - slotW / 2, cy - slotT / 2, cx + slotW / 2, cy + slotT / 2));
    else columnSlots.push(rect(cx - slotT / 2, cy - slotW / 2, cx + slotT / 2, cy + slotW / 2));
  }
  const g0 = spec.OUT / 2, g1 = g0 + GUSSET_LEG;
  const gt0 = (g0 + g1) / 2 - (GUSSET_TENON + 0.4) / 2;
  const gt1 = gt0 + GUSSET_TENON + 0.4;
  const gussetSlots = [];
  for (const [sx, sy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    if (sy !== 0) gussetSlots.push(rect(-slotT / 2, sy > 0 ? gt0 : -gt1, slotT / 2, sy > 0 ? gt1 : -gt0));
    else gussetSlots.push(rect(sx > 0 ? gt0 : -gt1, -slotT / 2, sx > 0 ? gt1 : -gt0, slotT / 2));
  }
  const win = baseWindowSize(spec.params.base);
  const style = spec.params.baseWin === 'round' || spec.params.baseWin === 'truss' ? spec.params.baseWin : 'square';
  const windows = [];
  if (win.size >= 4 && style === 'square') {
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x0 = sx > 0 ? win.inner : -win.outer;
      const y0 = sy > 0 ? win.inner : -win.outer;
      const x1 = sx > 0 ? win.outer : -win.inner;
      const y1 = sy > 0 ? win.outer : -win.inner;
      windows.push(roundedRect(x0, y0, x1, y1, win.r));
    }
  } else if (win.size >= 4) {
    for (const poly of baseStyleWindows(spec.params.base, style)) windows.push(ccw(poly));
  }
  const bags = sandbagMarks(half, gt1);
  const columnGap = windows.length ? minGap(columnSlots, windows) : Infinity;
  const gussetGap = windows.length ? minGap(gussetSlots, windows) : Infinity;
  const collar = rect(-COLLAR / 2, -COLLAR / 2, COLLAR / 2, COLLAR / 2);
  const collarGap = windows.length ? minGap([collar], windows) : Infinity;
  const tenonGap = Math.min(columnGap, gussetGap);
  const warnings = baseCutWarnings(tenonGap, collarGap);
  return {outline, columnSlots, gussetSlots, windows, bags, columnGap, gussetGap, collarGap, tenonGap, warnings, win};
}

/** 榫槽離窗不到 10 mm，或 A3 套框碰到窗時，給頁面用的警告。門檻不另調。 */
export function baseCutWarnings(tenonGap, collarGap) {
  const warnings = [];
  if (tenonGap < 10) warnings.push(`A1 底板的榫槽離窗最近 ${tenonGap.toFixed(1)} mm，不到 10 mm。`);
  if (collarGap < 0.05) warnings.push(`A3 柱腳框 ${COLLAR}×${COLLAR} 的範圍碰到 A1 底板的窗。`);
  return warnings;
}

/** 四邊中間各一個沙袋框，落在十字末端和外框的木頭上。離板邊、窗邊、榫槽都至少 8 mm，並在這個範圍裡盡量放大。 */
function sandbagMarks(half, tenonOuter) {
  const edge = 8;
  const width = r2(BASE_CROSS / 2 - edge) * 2;
  if (width < 12) return [];
  const stop = r2(tenonOuter + edge);
  const outer = r2(-(half - edge));
  const depth = r2(-stop - outer);
  if (depth < 12) return [];
  const x0 = r2(-width / 2);
  return [
    {kind: 'rect', x: x0, y: outer, w: width, h: depth, label: '沙袋'},
    {kind: 'rect', x: x0, y: stop, w: width, h: depth, label: '沙袋'},
    {kind: 'rect', x: outer, y: x0, w: depth, h: width, label: '沙袋'},
    {kind: 'rect', x: stop, y: x0, w: depth, h: width, label: '沙袋'},
  ];
}
/** C1、C2 的穿線孔。圓心在板中心，Ø36 正圓，兩片用同一組點，上下對齊。 */
export function wireOpening() {
  return circlePts(0, 0, 18, 48);
}

function yawPlates(spec) {
  const S = DECK / 2;
  const deckT = spec.params.deckT;
  const outline = rect(-S, -S, S, S);
  const wire = [wireOpening()];
  const at = (deg, r, dia) => {
    const a = deg * Math.PI / 180;
    return circlePts(Math.cos(a) * r, Math.sin(a) * r, dia / 2, 20);
  };
  // 十字：C1 是 Ø4.4，盤頭 M4×12 由上框底下往上穿。C2、C3 同軸 Ø12 讓起子頂住螺絲頭。對角 Ø12 讓下框 M4×14 穿過。
  const cross = [0, 90, 180, 270].map(a => at(a, TURN.boltR, 4.4));
  const access = [0, 90, 180, 270].map(a => at(a, TURN.boltR, 12));
  const diag = [45, 135, 225, 315].map(a => at(a, TURN.boltR, 12));
  const lock = () => [1, -1].flatMap(sx => [1, -1].map(sy => circlePts(sx * LOCK_C, sy * LOCK_C, LOCK_DIA / 2, 20)));
  const upper = part('upper', `C1 轉盤上板 130×130×${deckT}`, 1, outline, [...wire, ...cross, ...diag, ...lock()], [
    {kind: 'text', text: `C1・${deckT} mm`, x: 0, y: S - 8},
    {kind: 'text', text: 'C1 上框 M4', x: 0, y: -S + 8},
  ], 'C1');
  const l1 = part('l1', `C2 轉盤下板 130×130×${deckT}`, 1, outline, [...wire, ...access, ...diag.map((_, i) => at([45, 135, 225, 315][i], TURN.boltR, 4.2)), ...lock()], [
    {kind: 'text', text: 'C2 鎖下框', x: 0, y: S - 8},
  ], 'C2');
  const socket = tubeSocket(spec.OUT + 0.4, SOCKET_CHAMFER);
  const nuts = [45, 135, 225, 315].map(a => {
    const r = a * Math.PI / 180;
    const inward = a + 180;
    let rot = (inward - 60) % 60;
    if (rot < 0) rot += 60;
    return hex(Math.cos(r) * TURN.boltR, Math.sin(r) * TURN.boltR, NUT_AF, rot);
  });
  const l2 = part('l2', `C3 柱頂板 130×130×${deckT}`, 1, outline, [socket, ...nuts, ...access, ...lock()], [
    {kind: 'text', text: 'C3 方孔接榫', x: 0, y: S - 8},
    {kind: 'text', text: 'C3 平邊朝柱', x: 0, y: -S + 8},
  ], 'C3');
  return {upper, l1, l2};
}

function tubeSocket(side, chamfer) {
  const h = side / 2, c = chamfer;
  return ccw([[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]]);
}

export function gearCorrection(spec) {
  // 本地座標：x 從前緣起，y 以中線為 0。偏航軸在本地 x = 95。凸段 x 30～160、y ±65，對齊 C1。
  const tab0 = 30, tab1 = 160;
  const outline = ccw([
    [0, -50], [tab0, -50], [tab0, -65], [tab1, -65], [tab1, -50], [210, -50], [210, -25], [270, -25],
    [270, 25], [210, 25], [210, 50], [tab1, 50], [tab1, 65], [tab0, 65], [tab0, 50], [0, 50],
  ]);
  // 窗口中段 x 50～140、y ±46，長 90。斜切在 x 30～50 與 140～160，Δy 16（y ±30 到 ±46）。
  const mid0 = 50, mid1 = 140;
  const win = ccw([
    [5, -30], [mid0 - 20, -30], [mid0, -46], [mid1, -46], [mid1 + 20, -30], [185, -30],
    [185, 30], [mid1 + 20, 30], [mid1, 46], [mid0, 46], [mid0 - 20, 30], [5, 30],
  ]);
  const holes = [win];
  for (const [wx, wy] of [[55, 55], [55, -55], [-55, 55], [-55, -55]]) {
    holes.push(circlePts(GEAR_FRONT_X - wx, wy, LOCK_DIA / 2, 20));
  }
  for (const x of [15, 175]) for (const s of [1, -1]) holes.push(circlePts(x, s * 40, 2.5, 20));
  holes.push(circlePts(230, 0, 2.1, 16), circlePts(260, 0, 2.1, 16));
  const guides = [rect(0, 0, 60, 8), rect(0, 0, 60, 8)];
  return {outline, holes, guides, L: 270, W: 130, pending: true};
}

function boomGeom(spec) {
  const slot = tailSlot(spec.params);
  const y = BOOM.wid / 2;
  const half = slot.width / 2;
  const inner = slot.inner;
  const outline = ccw([
    [0, -y], [BOOM.len, -y], [BOOM.len, -half], [inner, -half],
    [inner, half], [BOOM.len, half], [BOOM.len, y], [0, y],
  ]);
  const near = [20, 50];
  const holes = near.map(x => circlePts(x, 0, 2.1, 20));
  const eng = [
    {kind: 'text', text: 'D2 接下板', x: (near[0] + near[1]) / 2, y: 8},
    {kind: 'text', text: 'D2 接尾翼', x: round1((inner + BOOM.len) / 2), y: round1((half + y) / 2 - 1.2)},
  ];
  return {outline, holes, eng, slot};
}

function part(id, name, count, outline, holes, eng, short) {
  const b = bounds(outline);
  return {id, name, count, short, outline, holes, eng, ...b};
}

/** 板邊留白與零件間距，單位 mm。兩種市售板都用這組。 */
export const SHEET_MARGIN = 5;
export const SHEET_GAP = 3;

/** 預設板材。網頁上可以改；5 mm 600×450、7 mm 900×450。 */
export function stocksOf(params = {}) {
  const p = {...DEFAULTS, ...params};
  return [
    {thick: 7, w: p.sheet7W, h: p.sheet7H},
    {thick: 5, w: p.sheet5W, h: p.sheet5H},
  ];
}

export const STOCKS = stocksOf(DEFAULTS);

/** 底板邊長、壁板長度放不進目前板材時的提示。壁板比短邊長、但仍放得進長邊時也會提示。 */
export function fitWarnings(spec, stocks = stocksOf(spec.params)) {
  const warns = [...baseFeatures(spec).warnings];
  const s7 = stocks.find(s => s.thick === 7);
  const s5 = stocks.find(s => s.thick === 5);
  if (s7) {
    const limit = Math.min(s7.w, s7.h) - 2 * SHEET_MARGIN;
    if (spec.params.base > limit + 0.05) {
      warns.push(`A1 底板邊長 ${dimText(spec.params.base)} mm 超過 7 mm 板能放的上限 ${dimText(limit)} mm（板材 ${dimText(s7.w)}×${dimText(s7.h)}，四邊各留 ${SHEET_MARGIN} mm）。這片 A1 底板排不進板子。`);
    }
  }
  if (s5 && Number.isFinite(spec.wallLen)) {
    const longSide = Math.max(s5.w, s5.h) - 2 * SHEET_MARGIN;
    const shortSide = Math.min(s5.w, s5.h) - 2 * SHEET_MARGIN;
    const above = spec.params.shaftAbove;
    const len = spec.wallLen;
    if (len > longSide + 0.05) {
      warns.push(`主軸離 A1 底板頂面 ${dimText(above)} mm，B1–B3 壁板長到 ${dimText(len)} mm，超過 5 mm 板最長可用的 ${dimText(longSide)} mm（板材 ${dimText(s5.w)}×${dimText(s5.h)}，四邊各留 ${SHEET_MARGIN} mm）。壁板排不進板子。`);
    } else if (len > shortSide + 0.05) {
      warns.push(`主軸離 A1 底板頂面 ${dimText(above)} mm，B1–B3 壁板長到 ${dimText(len)} mm，超過 5 mm 板短邊可用的 ${dimText(shortSide)} mm。長邊還有 ${dimText(longSide)} mm，壁板要沿著長邊排。`);
    }
  }
  return warns;
}

/** 7 mm：底板、上木板、下木板 L1、L2。其餘雷切件走 5 mm。對不上就回 0，交給頁面提示。 */
export function stockOf(id) {
  if (id === 'base' || id === 'upper' || id === 'l1' || id === 'l2') return 7;
  if (id === 'collar' || id === 'boom' || id === 'gear-lower'
    || id.startsWith('wall-') || id.startsWith('dia-') || id.startsWith('gus-') || id.startsWith('gear-guide-')) return 5;
  return 0;
}

function dimText(v) {
  const n = Math.round(v * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** 頁面上那一行：需要幾張，或哪個零件超出板材。 */
export function groupNotice({thick, w, h, count, overflow}) {
  const bits = [];
  if (overflow.length) {
    bits.push(`超出 ${thick} mm 板材 ${w}×${h}：${overflow.join('、')}。這些零件沒有排進去，外形沒有改。`);
  }
  if (count > 1) bits.push(`${thick} mm 放不進一張 ${w}×${h}，需要 ${count} 張。`);
  if (!overflow.length && count === 1) {
    bits.push(`${thick} mm 共 1 張 ${w}×${h}，零件都在板邊 ${SHEET_MARGIN} mm 以內，間距 ${SHEET_GAP} mm。`);
  }
  if (!overflow.length && count === 0) bits.push(`${thick} mm 沒有零件。`);
  return bits.join('');
}

function packChoices(part, usableW, usableH, gap) {
  const list = [];
  const fit = (w, h) => w <= usableW + 0.05 && h <= usableH + 0.05;
  if (fit(part.w, part.h)) list.push({rot: 0, w: part.w + gap, h: part.h + gap, pw: part.w, ph: part.h});
  if (Math.abs(part.w - part.h) > 0.05 && fit(part.h, part.w)) list.push({rot: 90, w: part.h + gap, h: part.w + gap, pw: part.h, ph: part.w});
  return list;
}

function freeContains(b, a) {
  return a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;
}

function splitFree(free, used) {
  const next = [];
  for (const f of free) {
    if (used.x >= f.x + f.w - 0.01 || used.x + used.w <= f.x + 0.01 || used.y >= f.y + f.h - 0.01 || used.y + used.h <= f.y + 0.01) {
      next.push(f);
      continue;
    }
    if (used.x > f.x + 0.01) next.push({x: f.x, y: f.y, w: used.x - f.x, h: f.h});
    if (used.x + used.w < f.x + f.w - 0.01) next.push({x: used.x + used.w, y: f.y, w: f.x + f.w - (used.x + used.w), h: f.h});
    if (used.y > f.y + 0.01) next.push({x: f.x, y: f.y, w: f.w, h: used.y - f.y});
    if (used.y + used.h < f.y + f.h - 0.01) next.push({x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - (used.y + used.h)});
  }
  const kept = [];
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    if (a.w < 0.5 || a.h < 0.5) continue;
    let drop = false;
    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      if (!freeContains(next[j], a)) continue;
      const same = Math.abs(a.x - next[j].x) < 0.02 && Math.abs(a.y - next[j].y) < 0.02 && Math.abs(a.w - next[j].w) < 0.02 && Math.abs(a.h - next[j].h) < 0.02;
      if (!same || i > j) { drop = true; break; }
    }
    if (!drop) kept.push(a);
  }
  return kept;
}

function usedBox(sheet, extra) {
  let x1 = 0, y1 = 0;
  const eat = (x, y, w, h) => { x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
  for (const it of sheet.items) eat(it.packX, it.packY, it.pw, it.ph);
  if (extra) eat(extra.x, extra.y, extra.w, extra.h);
  return {x1, y1, area: x1 * y1};
}

function placeScore(mode, rect, choice, sheet) {
  const dw = rect.w - choice.w, dh = rect.h - choice.h;
  if (mode === 'tight') {
    const box = usedBox(sheet, {x: rect.x, y: rect.y, w: choice.pw, h: choice.ph});
    return box.area * 1000 + box.x1 * 10 + box.y1;
  }
  if (mode === 'bssf') return Math.min(dw, dh) * 1e6 + Math.max(dw, dh);
  if (mode === 'baf') return rect.w * rect.h * 1e3 + Math.min(dw, dh);
  return rect.y * 1e6 + rect.x * 1e3 + choice.h;
}

function packHeuristic(items, binW, binH, mode) {
  const sheets = [];
  const overflow = [];
  for (const item of items) {
    if (!item.choices.length) { overflow.push(item.part); continue; }
    let placed = false;
    const trySheet = (sheet) => {
      let best = null;
      for (const rect of sheet.free) {
        for (const choice of item.choices) {
          if (choice.w > rect.w + 0.05 || choice.h > rect.h + 0.05) continue;
          const score = placeScore(mode, rect, choice, sheet);
          if (!best || score < best.score) best = {score, rect, choice};
        }
      }
      if (!best) return false;
      sheet.items.push({part: item.part, rot: best.choice.rot, packX: best.rect.x, packY: best.rect.y, pw: best.choice.pw, ph: best.choice.ph});
      sheet.free = splitFree(sheet.free, {x: best.rect.x, y: best.rect.y, w: best.choice.w, h: best.choice.h});
      return true;
    };
    for (const sheet of sheets) {
      if (trySheet(sheet)) { placed = true; break; }
    }
    if (!placed) {
      const sheet = {free: [{x: 0, y: 0, w: binW, h: binH}], items: []};
      if (trySheet(sheet)) { sheets.push(sheet); placed = true; }
      else overflow.push(item.part);
    }
  }
  return {sheets, overflow};
}

/** 同一種板厚的排版。空位會再填；放不下就加一張。單件比可用範圍大就列入 overflow，不排到板外。 */
export function packParts(parts, stock, margin = SHEET_MARGIN, gap = SHEET_GAP) {
  const usableW = stock.w - 2 * margin;
  const usableH = stock.h - 2 * margin;
  const binW = usableW + gap;
  const binH = usableH + gap;
  const items = parts.map(part => ({part, choices: packChoices(part, usableW, usableH, gap)}));
  const sorters = [
    (a, b) => Math.max(b.part.w, b.part.h) - Math.max(a.part.w, a.part.h) || b.part.w * b.part.h - a.part.w * a.part.h,
    (a, b) => b.part.w * b.part.h - a.part.w * a.part.h,
    (a, b) => Math.max(b.part.h, b.part.w) - Math.max(a.part.h, a.part.w) || b.part.h - a.part.h,
    (a, b) => b.part.w - a.part.w || b.part.h - a.part.h,
  ];
  let best = null;
  for (const mode of ['tight', 'bl', 'bssf', 'baf']) {
    for (const sort of sorters) {
      const run = packHeuristic([...items].sort(sort), binW, binH, mode);
      let x1 = 0, y1 = 0;
      for (const sh of run.sheets) for (const it of sh.items) {
        x1 = Math.max(x1, it.packX + it.pw);
        y1 = Math.max(y1, it.packY + it.ph);
      }
      const score = run.overflow.length * 1e15 + run.sheets.length * 1e12 + x1 * y1;
      if (!best || score < best.score) best = {score, ...run};
    }
  }
  const overflow = best.overflow.map(part => {
    const fits = packChoices(part, usableW, usableH, gap).length > 0;
    return fits
      ? `${part.name}（${dimText(part.w)}×${dimText(part.h)} mm，${stock.thick} mm 的 ${stock.w}×${stock.h} 排不下）`
      : `${part.name}（${dimText(part.w)}×${dimText(part.h)} mm，大於 ${stock.thick} mm 板材 ${stock.w}×${stock.h}，扣掉板邊 ${margin} mm 後可用 ${dimText(usableW)}×${dimText(usableH)} mm）`;
  });
  const area = stock.w * stock.h;
  const sheets = best.sheets.map((sheet, i) => {
    const itemsOut = sheet.items.map(it => ({
      part: it.part, rot: it.rot, placeX: margin + it.packX, placeY: margin + it.packY,
    }));
    const used = itemsOut.reduce((s, it) => s + it.part.w * it.part.h, 0);
    return {
      items: itemsOut,
      id: `${stock.thick}-${i + 1}`,
      util: used / area,
      partNames: itemsOut.map(it => it.part.name),
      w: stock.w, h: stock.h, thick: stock.thick,
    };
  });
  return {sheets, overflow};
}

export function layoutSheets(spec) {
  const parts = laserParts(spec);
  const stocks = stocksOf(spec.params);
  const groups = stocks.map(stock => {
    const mine = parts.filter(p => stockOf(p.id) === stock.thick);
    const packed = packParts(mine, stock);
    const group = {thick: stock.thick, w: stock.w, h: stock.h, ...packed, count: packed.sheets.length};
    group.notice = groupNotice(group);
    return group;
  });
  const unassigned = parts
    .filter(p => stockOf(p.id) === 0)
    .map(p => `${p.name}（沒有對應的 7 mm 或 5 mm 板）`);
  const warnings = fitWarnings(spec, stocks);
  return {
    parts,
    groups,
    unassigned,
    fitWarnings: warnings,
    overflow: [...groups.flatMap(g => g.overflow), ...unassigned],
  };
}

function mapLocal(item, p) {
  const {part, rot, placeX, placeY} = item;
  if (rot === 90) return [placeX + (part.y1 - p[1]), placeY + (p[0] - part.x0)];
  return [placeX + (p[0] - part.x0), placeY + (part.y1 - p[1])];
}

function sheetItemSvg(item) {
  const {part} = item;
  const map = p => mapLocal(item, p);
  let cut = mapPath(part.outline, map);
  for (const h of part.holes) cut += mapPath(h, map);
  let eng = '';
  for (const e of part.eng || []) {
    if (e.kind === 'text') {
      const [x, y] = map([e.x, e.y]);
      eng += `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" fill="#0000ff" font-size="3.2" font-family="sans-serif" text-anchor="middle">${escapeXml(e.text)}</text>`;
    } else if (e.kind === 'rect') {
      const a = map([e.x, e.y]);
      const b = map([e.x + e.w, e.y + e.h]);
      const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
      const w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
      eng += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"/>`;
      if (e.label) eng += `<text x="${(x + w / 2).toFixed(2)}" y="${(y + h / 2).toFixed(2)}" fill="#0000ff" font-size="3.2" font-family="sans-serif" text-anchor="middle">${escapeXml(e.label)}</text>`;
    } else if (e.kind === 'circle') {
      const [x, y] = map([e.x, e.y]);
      eng += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${e.r.toFixed(2)}"/>`;
    } else if (e.kind === 'cross') {
      const [x, y] = map([e.x, e.y]);
      eng += `<path d="M${(x - e.s).toFixed(2)} ${y.toFixed(2)} H${(x + e.s).toFixed(2)} M${x.toFixed(2)} ${(y - e.s).toFixed(2)} V${(y + e.s).toFixed(2)}"/>`;
    }
  }
  return {cut, eng};
}

function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderSheet(items, w, h, title, desc) {
  let cut = '', eng = '';
  for (const it of items) {
    const g = sheetItemSvg(it);
    cut += g.cut;
    eng += g.eng;
  }
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
<title>${escapeXml(title)}</title>
<desc>${escapeXml(desc)}</desc>
<g id="cut" fill="none" stroke="#ff0000" stroke-width="0.15" stroke-linejoin="round">${cut}</g>
<g id="engrave" fill="none" stroke="#0000ff" stroke-width="0.12">${eng}</g>
</svg>`;
  return svg;
}

export function laserSvgs(spec) {
  const lay = layoutSheets(spec);
  const groups = lay.groups.map(g => {
    const n = g.count;
    const sheets = g.sheets.map((sh, i) => {
      const pct = Math.round(sh.util * 1000) / 10;
      const title = `${g.thick} mm 第 ${i + 1} 張／共 ${n} 張　${g.w}×${g.h} mm　零件 ${sh.items.length}　外框利用率 ${pct}%`;
      const desc = `風力發電底座支架設計器 v${VERSION} ${title}。板邊留 ${SHEET_MARGIN} mm，零件間距 ${SHEET_GAP} mm。1 單位 = 1 mm，請以實際尺寸匯入，不要為了軟體比例另做縮放。紅 #ff0000 切割，藍 #0000ff 雕刻。原點在左上角，Y 向下。`;
      return {
        id: sh.id, title, svg: renderSheet(sh.items, g.w, g.h, title, desc), util: sh.util, w: g.w, h: g.h, thick: g.thick,
        partNames: sh.partNames,
        items: sh.items.map(it => ({id: it.part.id, name: it.part.name, w: it.part.w, h: it.part.h, rot: it.rot, placeX: it.placeX, placeY: it.placeY})),
      };
    });
    return {...g, sheets, notice: groupNotice({thick: g.thick, w: g.w, h: g.h, count: n, overflow: g.overflow})};
  });
  return {
    groups,
    unassigned: lay.unassigned,
    overflow: lay.overflow,
    fitWarnings: lay.fitWarnings,
    count: groups.reduce((s, g) => s + g.count, 0),
  };
}

export function sheetBounds(item) {
  const rot = item.rot || 0;
  const {placeX, placeY} = item;
  const w = item.part ? item.part.w : item.w;
  const h = item.part ? item.part.h : item.h;
  if (rot === 90) return {x0: placeX, y0: placeY, x1: placeX + h, y1: placeY + w, w: h, h: w};
  return {x0: placeX, y0: placeY, x1: placeX + w, y1: placeY + h, w, h};
}

// ── 3D 列印 ──
function sectionFrom(M, polys) {
  let s = new M.CrossSection([polys[0]]);
  for (const h of polys.slice(1)) {
    const hole = new M.CrossSection([h]);
    const next = s.subtract(hole);
    s.delete(); hole.delete(); s = next;
  }
  return s;
}

function extrude(M, polys, h) {
  const cs = sectionFrom(M, polys.map(ccw));
  const solid = cs.extrude(h);
  cs.delete();
  return solid;
}

export function buildPrinted(M, spec) {
  const {Manifold} = M;
  M.setCircularSegments(48);
  const out = {};

  // 輪轂：圓盤在床上，柄往上。前緣（圓盤底）是轉動面。
  const disc = Manifold.cylinder(8, HUB_R, HUB_R, 64, false);
  const shank = Manifold.cylinder(HUB_LEN - 8, 16, 16, 48, false).translate([0, 0, 8]);
  let hub = disc.add(shank);
  disc.delete(); shank.delete();
  const across = spec.params.shaftD;
  const hexPts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    hexPts.push([Math.cos(a) * across / 2, Math.sin(a) * across / 2]);
  }
  const hexCs = new M.CrossSection([ccw(hexPts)]);
  const bore = hexCs.extrude(32).translate([0, 0, HUB_LEN - 30]);
  hexCs.delete();
  const hub2 = hub.subtract(bore); hub.delete(); bore.delete(); hub = hub2;
  for (let k = 0; k < 3; k++) {
    const a = (90 + k * 120) * Math.PI / 180;
    for (const rad of [22, 30]) {
      const hx = Math.cos(a) * rad, hy = Math.sin(a) * rad;
      const hole = Manifold.cylinder(12, 2.1, 2.1, 20, false).translate([hx, hy, -2]);
      const n = hub.subtract(hole); hub.delete(); hole.delete(); hub = n;
    }
  }
  out.hub = finishPrint(M, hub, '加長輪轂');
  return out;
}

function finishPrint(M, solid, name) {
  const b = solid.boundingBox();
  const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  return {
    name, solid, size,
    tris: solid.numTri(), status: solid.status(), volume: solid.volume(),
  };
}

/** 雷切件擠出後放到世界座標，給 3D 預覽。與圖紙同一個輪廓。 */
export function buildLaserSolids(M, spec) {
  const {Manifold} = M;
  const T = spec.T;
  const parts = laserParts(spec);
  const byId = Object.fromEntries(parts.map(p => [p.id, p]));
  const solids = [];
  const add = (id, polys, height, mat, name) => {
    const solid = extrude(M, polys, height).transform(mat);
    solids.push({id, name: name || byId[id]?.name || id, solid});
    return solid;
  };
  const mat4 = (m, t) => [
    m[0], m[1], m[2], 0,
    m[3], m[4], m[5], 0,
    m[6], m[7], m[8], 0,
    t[0], t[1], t[2], 1,
  ];

  // 底板 z=0..T，輪廓在 XY（本地 y 就是世界 Y）
  const baseT = spec.baseT;
  add('base', [byId.base.outline, ...byId.base.holes], baseT, mat4([1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0]), `A1 底板・${baseWinLabel(spec.params.baseWin)}`);

  // 壁板：輪廓 (v→本地 x，高度→本地 y)，擠出厚度後立到四面。
  // 未旋轉時本地 x→世界 X、本地 y→世界 Z、厚度→世界 +Y，外側面在 +Y。
  const wallMatrix = (rot, ty) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const Rz = (x, y, z) => [c * x - s * y, s * x + c * y, z];
    const ex = Rz(1, 0, 0), ey = Rz(0, 0, 1), ez = Rz(0, 1, 0), t = Rz(0, ty, 0);
    return [ex[0], ex[1], ex[2], 0, ey[0], ey[1], ey[2], 0, ez[0], ez[1], ez[2], 0, t[0], t[1], t[2], 1];
  };
  const wallKinds = [
    ['wall-slot-0', 0],               // +Y
    ['wall-slot-1', Math.PI],         // −Y
    ['wall-wire', Math.PI / 2],       // −X 順風，出線口
    ['wall-plain', -Math.PI / 2],     // +X 迎風
  ];
  wallKinds.forEach(([id, rot], i) => {
    const src = byId[id];
    const solid = extrude(M, [src.outline, ...src.holes], T).transform(wallMatrix(rot, spec.OUT / 2 - T));
    solids.push({id: id + '-' + i, name: src.name, solid});
  });

  // 隔板水平放在 diaZ。榫在外形的 ±X，開槽的壁板在 ±Y，所以先繞 Z 轉 90° 再放。
  byId && spec.diaZ.forEach((z, i) => {
    const src = byId['dia-' + i];
    if (!src) return;
    const solid = extrude(M, [src.outline, ...src.holes], T).rotate(0, 0, 90).translate([0, 0, z - T / 2]);
    solids.push({id: 'dia-' + i, name: 'B4 隔板', solid});
  });

  // 套框
  {
    const src = byId.collar;
    const solid = extrude(M, [src.outline, ...src.holes], T).translate([0, 0, baseT]);
    solids.push({id: 'collar', name: 'A3 柱腳框', solid});
  }

  // 補強片：直角在柱面，+Y 為原型，再複製到四面
  {
    const src = byId['gus-0'];
    const proto = extrude(M, [src.outline], T);
    // 輪廓 x 從柱面往外、y 從底板頂面往上，榫在 y 負。擠出在 z。
    // 要把它立到 +Y：徑向沿 Y、厚度沿 X、底部在 z=T。
    // 本地 x→世界 Y，本地 y→世界 Z，本地 z→世界 X。
    const m = mat4([0, 0, 1, 1, 0, 0, 0, 1, 0], [-(T / 2), spec.OUT / 2, T]);
    // 等等 mat4 的排列要對。改用手動。
    proto.delete();
    const placed = extrude(M, [src.outline], T).transform([
      0, 1, 0, 0,   // local x → world Y
      0, 0, 1, 0,   // local y → world Z
      1, 0, 0, 0,   // local z → world X
      -T / 2, spec.OUT / 2, baseT, 1,
    ]);
    for (let k = 0; k < 4; k++) {
      const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2);
      const copy = placed.transform([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      solids.push({id: 'gus-' + k, name: 'A2 補強片', solid: copy});
    }
    placed.delete();
  }

  // 下層板固定在方柱上。本地 x 迎風為 0，世界 x = 95 - 本地 x。
  const lay = (src, z0, yaw, name, h) => {
    if (!src) return;
    solids.push({id: src.id, name, yaw, solid: extrude(M, [src.outline, ...src.holes], h || T).translate([0, 0, z0])});
  };
  if (spec.params.yawType !== 'bearing') {
    lay(byId.l2, spec.stack.zL2Bot, false, 'C3 柱頂板', spec.params.deckT);
    lay(byId.l1, spec.stack.zL1Bot, false, 'C2 轉盤下板', spec.params.deckT);
    lay(byId.upper, spec.stack.zUpperBot, true, 'C1 轉盤上板', spec.params.deckT);
  } else {
    const box = Manifold.cube([70, 70, 40], true);
    solids.push({id: 'bearing-box', name: '軸承盒（待確認）', yaw: false, solid: box.translate([0, 0, spec.stack.zL2Bot + 20])});
  }
  // 齒輪下板：前緣在迎風，本地 +x 往尾端。只擠出下板那 5 mm。上板不加長，留在示意裡。
  {
    const src = byId['gear-lower'];
    if (src && spec.stack) {
      solids.push({
        id: 'gear-lower', name: src.name, yaw: true,
        solid: extrude(M, [src.outline, ...src.holes], spec.params.gearPlateT).transform([
          -1, 0, 0, 0,
          0, 1, 0, 0,
          0, 0, 1, 0,
          GEAR_FRONT_X, 0, spec.stack.zGearBot, 1,
        ]),
      });
    }
  }
  // 尾桿厚 5 mm，底面貼在下板頂面。從加長段開始縮成寬 50 的地方往尾端伸出，不穿進上板。
  {
    const src = byId.boom;
    const neckX = GEAR_FRONT_X - (GEAR_PLATE.len + 20);
    solids.push({
      id: 'boom', name: 'D2 尾桿', yaw: true,
      solid: extrude(M, [src.outline, ...src.holes], BOOM.thick).transform([
        -1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        neckX, 0, spec.stack.zLowerTop, 1,
      ]),
    });
  }
  return solids;
}

export function placePrinted(M, spec, printed) {
  const hub = printed.hub.solid.transform([
    0, 1, 0, 0,
    0, 0, 1, 0,
    -1, 0, 0, 0,
    ROTOR_X, 0, spec.params.hubZ, 1,
  ]);
  return [{id: 'hub', name: '加長輪轂', solid: hub, yaw: true, print: printed.hub}];
}

export function gearCorrectionSvg(spec) {
  const g = gearCorrection(spec);
  const map = p => [10 + p[0], 80 - p[1]];
  const path = pts => `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${map(p).map(n => n.toFixed(2)).join(' ')}`).join(' ')}Z"/>`;
  let cut = path(g.outline);
  for (const h of g.holes) cut += path(h);
  g.guides.forEach((gd, i) => {
    const shift = p => [p[0] + 10, p[1] - 70 - i * 14];
    cut += `<path d="${gd.map((pt, k) => `${k ? 'L' : 'M'}${shift(pt).map(n => (n + (k ? 0 : 0)).toFixed(2)).join(' ')}`).join(' ')}Z"/>`;
  });
  const w = g.L + 40, h = g.W + 80;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
<title>D1 齒輪底板・加長（教具老師修正）</title>
<desc>D1 齒輪底板・加長。厚 5 mm。凸段對齊 C1。窗口罩住 C1 的十字螺帽和對角 Ø12。綠孔 15/175、±40、Ø5 是和齒輪上板互鎖，上板真實孔位還沒量，待確認。紅線切割，藍字雕刻。1 單位 = 1 mm。</desc>
<g fill="none" stroke="#ff0000" stroke-width="0.15">${cut}</g>
<g fill="#0000ff" font-size="3.5" font-family="sans-serif">
<text x="20" y="12">D1・凸段對齊 C1・綠孔 15/175 ±40 Ø5 待實量確認</text>
</g>
</svg>`;
}
