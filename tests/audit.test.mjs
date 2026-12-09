// 刻線不落在孔上、要鎖在一起的孔距一致、每個榫都有槽或孔、零件不重疊也不超出板材。
import {readFileSync} from 'node:fs';
import Module from 'manifold-3d';
import {
  compute, BOOM, GEAR_FRONT_X, GEAR_PLATE, TURN, DIA_TENON_W, COL_TENON_W,
  NUT_AF, GUSSET_H, l2Clearance, tailSlot, boomTailReach, WIRE_WOOD,
} from '../src/calc.mjs';
import {
  laserParts, laserSvgs, gearCorrectionSvg, layoutSheets, sheetBounds, wallHoles, buildLaserSolids,
  SHEET_MARGIN, SHEET_GAP, fitWarnings,
} from '../src/make.mjs';
import {STEPS, frontView, sideView, explodeView, wireZoneSvg, l2ZoneSvg} from '../src/draw.mjs';

let fail = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fail++; };
const spec = compute({});
const parts = laserParts(spec);
const byId = Object.fromEntries(parts.map(p => [p.id, p]));
const FONT = 3.2;

function textWidth(s) {
  let w = 0;
  for (const ch of s) w += ch.charCodeAt(0) < 128 ? FONT * 0.55 : FONT;
  return w;
}
function textBox(e) {
  const w = textWidth(e.text);
  return [e.x - w / 2, e.y - FONT * 0.25, e.x + w / 2, e.y + FONT];
}
function rectPoly(x, y, w, h) {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segHit(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
}
function polyHit(a, b) {
  if (a.some(p => pointInPoly(p[0], p[1], b)) || b.some(p => pointInPoly(p[0], p[1], a))) return true;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    if (segHit(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
  }
  return false;
}
function distPointSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 < 1e-12 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function minDist(a, b) {
  if (polyHit(a, b)) return 0;
  let d = Infinity;
  for (const p of a) for (let j = 0; j < b.length; j++) {
    const q = b[j], r = b[(j + 1) % b.length];
    d = Math.min(d, distPointSeg(p[0], p[1], q[0], q[1], r[0], r[1]));
  }
  for (const p of b) for (let j = 0; j < a.length; j++) {
    const q = a[j], r = a[(j + 1) % a.length];
    d = Math.min(d, distPointSeg(p[0], p[1], q[0], q[1], r[0], r[1]));
  }
  return d;
}
function boundsOf(poly) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of poly) {
    x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
  }
  return {x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0};
}
function circleInfo(poly) {
  const b = boundsOf(poly);
  return {x: b.cx, y: b.cy, r: Math.hypot(poly[0][0] - b.cx, poly[0][1] - b.cy)};
}
function edgeClear(pt, r, poly) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    d = Math.min(d, distPointSeg(pt[0], pt[1], a[0], a[1], b[0], b[1]));
  }
  return d - r;
}

let engraveHits = 0;
let outside = 0;
let holeOverlap = 0;
for (const part of parts) {
  for (let i = 0; i < part.holes.length; i++) for (let j = i + 1; j < part.holes.length; j++) {
    if (polyHit(part.holes[i], part.holes[j])) holeOverlap++;
  }
  const shapes = [];
  for (const e of part.eng || []) {
    if (e.kind === 'text') {
      const [x0, y0, x1, y1] = textBox(e);
      shapes.push(rectPoly(x0, y0, x1 - x0, y1 - y0));
    } else if (e.kind === 'rect') {
      shapes.push(rectPoly(e.x, e.y, e.w, e.h));
      if (e.label) {
        const [x0, y0, x1, y1] = textBox({text: e.label, x: e.x + e.w / 2, y: e.y + e.h / 2});
        shapes.push(rectPoly(x0, y0, x1 - x0, y1 - y0));
      }
    } else if (e.kind === 'cross') {
      shapes.push(rectPoly(e.x - e.s, e.y - 0.15, e.s * 2, 0.3), rectPoly(e.x - 0.15, e.y - e.s, 0.3, e.s * 2));
    } else if (e.kind === 'circle') {
      const pts = [];
      for (let i = 0; i < 32; i++) {
        const a = 2 * Math.PI * i / 32;
        pts.push([e.x + e.r * Math.cos(a), e.y + e.r * Math.sin(a)]);
      }
      if (pts.some(p => !pointInPoly(p[0], p[1], part.outline))) outside++;
      if (part.holes.some(h => pts.some(p => pointInPoly(p[0], p[1], h)))) engraveHits++;
    }
  }
  for (const sh of shapes) {
    if (sh.some(p => !pointInPoly(p[0], p[1], part.outline))) outside++;
    if (part.holes.some(h => polyHit(sh, h))) engraveHits++;
  }
}
ok(engraveHits === 0, `刻字或刻線落在孔裡 ${engraveHits} 處`);
ok(outside === 0, `刻字或刻線跑出零件 ${outside} 處`);
ok(holeOverlap === 0, `同一零件的孔互相重疊 ${holeOverlap} 處`);

const base = byId.base;
const bags = base.eng.filter(e => e.label === '沙袋');
let bagDist = Infinity;
for (const b of bags) {
  const poly = rectPoly(b.x, b.y, b.w, b.h);
  for (const h of base.holes) bagDist = Math.min(bagDist, minDist(poly, h));
}
const edgeGap = spec.params.base / 2 - Math.max(...bags.flatMap(b => [Math.abs(b.x), Math.abs(b.y), Math.abs(b.x + b.w), Math.abs(b.y + b.h)]));
ok(bags.length === 4 && bags.every(b => {
  const a = Math.min(b.w, b.h), c = Math.max(b.w, b.h);
  return Math.abs(a - 64) < 0.05 && Math.abs(c - 103.8) < 0.05;
}), `沙袋框 ${bags.length} 個 ${bags.map(b => b.w + '×' + b.h).join('、')}`);
ok(bagDist >= 8, `沙袋框離孔最近 ${bagDist.toFixed(2)} mm`);
ok(edgeGap >= 7.5 && edgeGap <= 8.5, `沙袋框離板邊 ${edgeGap.toFixed(2)} mm`);

const studs = byId.upper.holes.map(circleInfo).filter(c => Math.hypot(c.x - 47.5, c.y - 40) < 1 || Math.hypot(c.x - 47.5, c.y + 40) < 1 || Math.hypot(c.x + 32.5, c.y - 40) < 1 || Math.hypot(c.x + 32.5, c.y + 40) < 1);
ok(studs.length === 0, 'C1 不再有舊的 M4×22 孔');

const boomH = byId.boom.holes.map(circleInfo).sort((a, b) => a.x - b.x);
ok(boomH.length === 2 && Math.abs((boomH[1].x - boomH[0].x) - 30) < 0.05, `尾桿只剩接 D1 的 2 孔，孔距 ${(boomH.length === 2 ? boomH[1].x - boomH[0].x : 0).toFixed(2)} mm`);
ok(Math.abs(boomH[0].x - 20) < 0.05 && Math.abs(boomH[1].x - 50) < 0.05, `尾桿孔心 ${boomH.map(c => c.x.toFixed(1)).join('、')}`);
const boomEdge = Math.min(...boomH.map(c => edgeClear([c.x, c.y], c.r, byId.boom.outline)));
ok(boomEdge > 3, `尾桿孔離邊緣最近 ${boomEdge.toFixed(2)} mm`);
const slot = spec.tailSlot;
ok(Math.abs(slot.length - 207.5) < 0.05 && Math.abs(slot.width - 5.2) < 0.05 && Math.abs(slot.side - 12.4) < 0.05 && slot.side >= WIRE_WOOD && slot.toHole >= WIRE_WOOD, `槽長 ${slot.length} 槽寬 ${slot.width} 兩側木條 ${slot.side} 離 D1 孔 ${slot.toHole}`);
const notch = byId.boom.outline.filter(p => Math.abs(Math.abs(p[1]) - slot.width / 2) < 0.05);
ok(notch.some(p => Math.abs(p[0] - slot.inner) < 0.05) && notch.some(p => Math.abs(p[0] - BOOM.len) < 0.05), '外形上有從尾端開口的槽');
const moved = compute({tailLen: 240, tailThick: 3});
const expectLen = boomTailReach() - moved.params.tailArm + moved.params.tailLen / 2;
ok(Math.abs(moved.tailSlot.length - expectLen) < 0.05 && Math.abs(moved.tailSlot.width - 3.2) < 0.05 && !moved.tailSlot.lengthLimited, `改參數後槽長 ${moved.tailSlot.length} 槽寬 ${moved.tailSlot.width}`);
const tooLong = compute({tailArm: 180, tailLen: 340});
ok(tooLong.tailSlot.lengthLimited && tooLong.warnings.some(w => w.includes('槽內端')), `過長的槽會限制並警告：${tooLong.warnings.find(w => w.includes('槽')) || '沒有'}`);
const neckForTail = GEAR_FRONT_X - (GEAR_PLATE.len + 20);
const innerWorld = neckForTail - slot.inner;
ok(Math.abs(innerWorld - (-spec.params.tailArm + spec.params.tailLen / 2)) < 0.05 && spec.params.tailArm === 360, `槽內端在 ${innerWorld.toFixed(1)}，尾翼中心離軸 ${spec.params.tailArm}`);
const boomLabels = byId.boom.eng.map(e => e.text);
ok(boomLabels.some(t => t.includes('接下板')) && boomLabels.some(t => t.includes('接尾翼')), `尾桿刻字 ${boomLabels.join('、')}`);

const neck = GEAR_PLATE.len + 20;
const neckX = GEAR_FRONT_X - neck;
const gearSmall = byId['gear-lower'].holes.map(circleInfo).filter(c => c.r < 3);
const lugs = gearSmall.filter(c => Math.abs(c.y) < 1).sort((a, b) => a.x - b.x);
ok(lugs.length === 2 && Math.abs((lugs[1].x - lugs[0].x) - 30) < 0.05, `下板凸耳孔距 ${(lugs[1].x - lugs[0].x).toFixed(2)} mm`);
const lugEdge = Math.min(...lugs.map(c => edgeClear([c.x, c.y], c.r, byId['gear-lower'].outline)));
ok(lugEdge > 3, `下板凸耳孔離邊緣最近 ${lugEdge.toFixed(2)} mm`);
let mateErr = 0;
for (const b of boomH.slice(0, 2)) {
  const wx = neckX - b.x, wy = b.y;
  const best = Math.min(...lugs.map(g => Math.hypot(wx - (GEAR_FRONT_X - g.x), wy - g.y)));
  mateErr = Math.max(mateErr, best);
}
ok(mateErr < 0.15, `尾桿接下板端與下板孔心相差 ${mateErr.toFixed(3)} mm`);

const reds = byId['gear-lower'].holes.map(circleInfo).filter(c => Math.abs(c.r * 2 - 5.2) < 0.08);
const corners = [[55, 55], [55, -55], [-55, 55], [-55, -55]];
ok(reds.length === 4 && corners.every(([x, y]) => reds.some(g => Math.hypot((GEAR_FRONT_X - g.x) - x, g.y - y) < 0.05)), 'D1 紅孔和 C1 四角 Ø5.2 同軸');

const l1c = byId.l1.holes.map(circleInfo).filter(c => Math.abs(c.r - 2.1) < 0.08 && Math.hypot(c.x, c.y) > 30);
const l2Nuts = byId.l2.holes.filter(h => h.length === 6);
const l2c = l2Nuts.map(circleInfo);
ok(l1c.length === 4 && l2c.length === 4, `L1 對角孔 ${l1c.length}、L2 六角孔 ${l2c.length}`);
let boltErr = 0;
for (const a of l1c) boltErr = Math.max(boltErr, Math.min(...l2c.map(b => Math.hypot(a.x - b.x, a.y - b.y))));
ok(boltErr < 0.15, `L1 與 L2 要鎖在一起的孔心相差 ${boltErr.toFixed(3)} mm`);

let nutWood = Infinity;
const nutAfs = [];
for (const nut of l2Nuts) {
  nutWood = Math.min(nutWood, minDist(nut, byId.l2.holes[0]));
  const c = circleInfo(nut);
  const len = Math.hypot(c.x, c.y) || 1;
  const ux = -c.x / len, uy = -c.y / len;
  let lo = Infinity, hi = -Infinity;
  for (const p of nut) {
    const t = p[0] * ux + p[1] * uy;
    lo = Math.min(lo, t); hi = Math.max(hi, t);
  }
  nutAfs.push(hi - lo);
}
const nutAf = Math.min(...nutAfs);
ok(NUT_AF === 7.6 && Math.abs(nutAf - 7.6) < 0.03, `L2 六角孔對邊標稱 ${NUT_AF}、量到 ${nutAf.toFixed(3)} mm`);
ok(nutWood >= 5 && Math.abs(nutWood - l2Clearance().gapFlat) < 0.05, `L2 螺帽孔旁邊的木料最薄 ${nutWood.toFixed(2)} mm（公式 ${l2Clearance().gapFlat.toFixed(2)}）`);
ok(!byId.l2.holes.some(h => Math.abs(circleInfo(h).r - 10) < 0.4), 'L2 不再另割 Ø20');
ok(!byId['gear-lower'].holes.some(h => Math.abs(circleInfo(h).r - 10) < 0.4), '齒輪下板不再另割 Ø20');

function edgesCross(a, b) {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    if (segHit(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
  }
  return false;
}
function boundaryGap(a, b) {
  if (edgesCross(a, b)) return 0;
  let d = Infinity;
  for (const p of a) for (let j = 0; j < b.length; j++) {
    const q = b[j], r = b[(j + 1) % b.length];
    d = Math.min(d, distPointSeg(p[0], p[1], q[0], q[1], r[0], r[1]));
  }
  for (const p of b) for (let j = 0; j < a.length; j++) {
    const q = a[j], r = a[(j + 1) % a.length];
    d = Math.min(d, distPointSeg(p[0], p[1], q[0], q[1], r[0], r[1]));
  }
  return d;
}
function xAt(outline, y) {
  const xs = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const dy = b[1] - a[1];
    if (Math.abs(dy) < 1e-9) continue;
    const t = (y - a[1]) / dy;
    if (t >= -1e-6 && t <= 1 + 1e-6) xs.push(a[0] + t * (b[0] - a[0]));
  }
  xs.sort((p, q) => p - q);
  return xs;
}
function subtractRects(hole, blockers) {
  let rects = [hole];
  for (const b of blockers) {
    const next = [];
    for (const r of rects) {
      const x0 = Math.max(r.x0, b.x0), x1 = Math.min(r.x1, b.x1);
      const y0 = Math.max(r.y0, b.y0), y1 = Math.min(r.y1, b.y1);
      if (x1 <= x0 + 1e-9 || y1 <= y0 + 1e-9) { next.push(r); continue; }
      if (r.y0 < y0 - 1e-9) next.push({x0: r.x0, y0: r.y0, x1: r.x1, y1: y0});
      if (y1 < r.y1 - 1e-9) next.push({x0: r.x0, y0: y1, x1: r.x1, y1: r.y1});
      if (r.x0 < x0 - 1e-9) next.push({x0: r.x0, y0, x1: x0, y1});
      if (x1 < r.x1 - 1e-9) next.push({x0: x1, y0, x1: r.x1, y1});
    }
    rects = next;
  }
  return rects.filter(r => r.x1 - r.x0 > 0.01 && r.y1 - r.y0 > 0.01);
}
const wirePart = byId['wall-wire'];
const wireHolePoly = wirePart.holes[0];
const wireBox = boundsOf(wireHolePoly);
const wirePts = [[wireBox.x0, wireBox.y0], [wireBox.x1, wireBox.y0], [wireBox.x1, wireBox.y1], [wireBox.x0, wireBox.y1]];
const gusContact = byId['gus-0'].outline.filter(p => Math.abs(p[0]) < 0.05 && p[1] > 0).map(p => p[1]);
const gusY0 = spec.baseT + Math.min(...gusContact);
const gusY1 = spec.baseT + GUSSET_H;
const collarTop = spec.baseT + spec.T;
const gussetHalf = spec.T / 2;
const slotHalf = spec.params.slotFit / 2;
const shift = (spec.params.slotFit - spec.T) / 2;
const blockers = [
  {x0: -gussetHalf, y0: gusY0, x1: gussetHalf, y1: gusY1},
  {x0: -1000, y0: spec.baseT, x1: 1000, y1: collarTop},
];
const shifted = [
  {x0: -gussetHalf + shift, y0: gusY0, x1: gussetHalf + shift, y1: gusY1},
  blockers[1],
];
const open = subtractRects(wireBox, blockers);
const openShift = subtractRects(wireBox, shifted);
const woodAround = boundaryGap(wirePts, wirePart.outline);
let sideWood = Infinity;
for (const y of [wireBox.y0 + 0.4, (wireBox.y0 + wireBox.y1) / 2, wireBox.y1 - 0.4]) {
  const xs = xAt(wirePart.outline, y);
  sideWood = Math.min(sideWood, wireBox.x0 - xs[0], xs[xs.length - 1] - wireBox.x1);
}
const diaBot = spec.diaZ[0] - spec.T / 2;
const diaSlotBot = spec.diaZ[0] - spec.params.slotFit / 2;
const tallTop = spec.baseT + 28;
const toDia = diaBot - wireBox.y1;
const toDiaSlot = diaSlotBot - wireBox.y1;
const toGussetFace = wireBox.x0 - gussetHalf;
const toSlotEdge = wireBox.x0 - slotHalf;
const toCollar = wireBox.y0 - collarTop;
ok(wirePart.holes.length === 1 && open.length === 1 && openShift.length === 1, `出線孔扣掉補強板和套框後剩 ${open.length} 個開口，槽裡偏到一邊時剩 ${openShift.length} 個`);
ok(Math.abs((open[0].x1 - open[0].x0) - (wireBox.x1 - wireBox.x0)) < 0.02 && Math.abs((open[0].y1 - open[0].y0) - (wireBox.y1 - wireBox.y0)) < 0.02, `沒被擋住的開口 ${(open[0].x1 - open[0].x0).toFixed(2)}×${(open[0].y1 - open[0].y0).toFixed(2)} mm，和孔一樣大`);
ok(Math.abs(wireBox.x0 - 5.6) < 0.02 && Math.abs(wireBox.x1 - 17) < 0.02 && Math.abs(wireBox.y0 - 13) < 0.02 && Math.abs(wireBox.y1 - 29) < 0.02, `出線孔 x ${wireBox.x0.toFixed(2)}–${wireBox.x1.toFixed(2)}、y ${wireBox.y0.toFixed(2)}–${wireBox.y1.toFixed(2)}`);
ok(Math.abs((wireBox.x1 - wireBox.x0) - 11.4) < 0.02 && Math.abs((wireBox.y1 - wireBox.y0) - 16) < 0.02, `出線孔 ${ (wireBox.x1 - wireBox.x0).toFixed(2) }×${(wireBox.y1 - wireBox.y0).toFixed(2)} mm，用 11.4×16`);
ok(Math.abs(toSlotEdge - 3) < 0.02 && toGussetFace >= 2.99, `離插槽邊 ${toSlotEdge.toFixed(2)} mm、離補強板面 ${toGussetFace.toFixed(2)} mm`);
ok(Math.abs(toCollar - 1) < 0.02 && wireBox.y0 > collarTop && wirePts.every(p => pointInPoly(p[0], p[1], wirePart.outline)), `下緣高過套框 ${toCollar.toFixed(2)} mm（套框頂 ${collarTop.toFixed(2)}）`);
ok(diaBot - tallTop < 2.99 && diaSlotBot - tallTop < 2.99, `上緣若抬到 y ${tallTop.toFixed(2)}，離隔板底緣 ${(diaBot - tallTop).toFixed(2)} mm、離槽下緣 ${(diaSlotBot - tallTop).toFixed(2)} mm，不到 3 mm`);
ok(woodAround >= 2.99 && sideWood >= 2.99 && toDia >= 2.99, `出線孔周圍木料 ${woodAround.toFixed(2)} mm，到指接 ${sideWood.toFixed(2)} mm，到隔板底緣 ${toDia.toFixed(2)} mm`);
ok(Math.abs(spec.diaZ[0] - 34.5) < 0.05 && Math.abs(spec.diaZ[1] - 381.2) < 0.05, `隔板仍在 ${spec.diaZ.map(z => z.toFixed(1)).join('、')} mm`);

function insideAny(corners, holes, maxArea) {
  return holes.some(h => {
    const b = boundsOf(h);
    if (b.w * b.h > maxArea) return false;
    return corners.every(p => pointInPoly(p[0], p[1], h));
  });
}
function wallFoot(rot, halfW) {
  const ty = spec.OUT / 2 - spec.T;
  const c = Math.cos(rot), s = Math.sin(rot);
  const pts = [];
  for (const x of [-halfW, halfW]) for (const z of [0, spec.T]) {
    pts.push([-s * ty + c * x - s * z, c * ty + s * x + c * z]);
  }
  return pts;
}
const wall = byId['wall-slot-0'].outline;
const bottomHalf = Math.max(...wall.filter(p => p[1] < spec.body0 - 0.5).map(p => Math.abs(p[0])));
const topHalf = Math.max(...wall.filter(p => p[1] > spec.body1 + 0.5).map(p => Math.abs(p[0])));
ok(Math.abs(bottomHalf - COL_TENON_W / 2) < 0.05 && Math.abs(topHalf - COL_TENON_W / 2) < 0.05, `壁板上下榫半寬 ${bottomHalf.toFixed(2)}、${topHalf.toFixed(2)}`);
const rots = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
const bottomOk = rots.every(rot => insideAny(wallFoot(rot, bottomHalf), base.holes, 800));
ok(bottomOk, '四片壁板底端榫都落在底板榫槽裡');
const socket = byId.l2.holes[0];
const topOk = rots.every(rot => wallFoot(rot, topHalf).every(p => pointInPoly(p[0], p[1], socket)));
ok(topOk && Math.abs(spec.topTenon - spec.params.deckT) < 0.05 && Math.abs(spec.wallLen - spec.stack.zL2Top) < 0.05, `四片壁板頂端榫落在 L2 方孔內，榫長 ${spec.topTenon} mm，榫頂與 L2 頂面齊平`);

const gus = byId['gus-0'];
const tab = gus.outline.filter(p => p[1] < -0.5);
const gx0 = Math.min(...tab.map(p => p[0])), gx1 = Math.max(...tab.map(p => p[0]));
function gusFoot(k) {
  const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2);
  const raw = [];
  for (const x of [gx0, gx1]) for (const z of [0, spec.T]) raw.push([-spec.T / 2 + z, spec.OUT / 2 + x]);
  return raw.map(([x, y]) => [c * x - s * y, s * x + c * y]);
}
ok([0, 1, 2, 3].every(k => insideAny(gusFoot(k), base.holes, 800)), '四片補強片的榫都落在底板榫槽裡');

const dia = byId['dia-0'];
const inn = spec.INN / 2;
const tips = dia.outline.filter(p => Math.abs(p[0]) > inn + 0.5).map(([x, y]) => [-y, x]);
const slotW = (DIA_TENON_W + 0.2) / 2;
const tipOk = tips.length >= 4 && tips.every(p => Math.abs(p[0]) <= slotW + 0.02 && Math.abs(Math.abs(p[1]) - spec.OUT / 2) < 0.05);
const slots = wallHoles(spec, 'slot').map(boundsOf);
const slotZ = slots.map(b => b.cy).sort((a, b) => a - b);
const diaZ = [...spec.diaZ].sort((a, b) => a - b);
ok(tipOk && slots.length === diaZ.length && slotZ.every((z, i) => Math.abs(z - diaZ[i]) < 0.05) && slots.every(b => Math.abs(b.w - (DIA_TENON_W + 0.2)) < 0.05 && Math.abs(b.h - spec.params.slotFit) < 0.05), `隔板榫對得上壁板槽，槽寬 ${slots[0].w.toFixed(2)}、槽高 ${slots[0].h.toFixed(2)}`);
ok(byId['dia-spare'].outline.length === dia.outline.length, '備品隔板和正式隔板同一種外形，榫同樣對得上槽');

const lay = layoutSheets(spec);
let overlap = 0, offSheet = 0, tight = 0, minGap = Infinity;
function pairGap(a, b) {
  const xGap = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
  const yGap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
  if (xGap > 0 && yGap > 0) return Math.hypot(xGap, yGap);
  if (xGap > 0) return xGap;
  if (yGap > 0) return yGap;
  return Math.min(xGap, yGap);
}
for (const g of lay.groups) {
  ok(g.sheets.length === 1 && g.overflow.length === 0, `${g.thick} mm ${g.w}×${g.h} 共 ${g.sheets.length} 張`);
  for (const sh of g.sheets) {
    const bs = sh.items.map(it => sheetBounds(it));
    for (const b of bs) {
      if (b.x0 < SHEET_MARGIN - 0.05 || b.y0 < SHEET_MARGIN - 0.05 || b.x1 > g.w - SHEET_MARGIN + 0.05 || b.y1 > g.h - SHEET_MARGIN + 0.05) offSheet++;
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const gap = pairGap(bs[i], bs[j]);
      minGap = Math.min(minGap, gap);
      if (gap < SHEET_GAP - 0.05) { tight++; if (gap <= 0) overlap++; }
    }
  }
}
ok(overlap === 0 && offSheet === 0 && tight === 0, `零件重疊 ${overlap}、超出板邊 ${offSheet}、間距不足 ${tight}，最小間距 ${minGap.toFixed(2)} mm`);
ok(fitWarnings(spec).length === 0, '預設值沒有板材超出提示');
const tooBig = compute({base: 500});
ok(fitWarnings(tooBig).some(w => w.includes('底板邊長') && w.includes('440')), fitWarnings(tooBig)[0]);
const tooHigh = compute({shaftAbove: 600});
ok(fitWarnings(tooHigh).some(w => w.includes('主軸') && w.includes('壁板')), fitWarnings(tooHigh)[0]);
const custom = laserSvgs(compute({sheet5W: 700, sheet5H: 500, sheet7W: 800, sheet7H: 500}));
ok(custom.groups.find(g => g.thick === 5).w === 700 && custom.groups.find(g => g.thick === 7).w === 800, '板材尺寸跟網頁參數走');
for (const sh of custom.groups.flatMap(g => g.sheets)) {
  ok(!/scale\s*\(/i.test(sh.svg) && !sh.svg.includes('transform="matrix'), `${sh.id} 的 SVG 沒有另做縮放`);
}

const M = await Module();
M.setup();
const solids = buildLaserSolids(M, spec);
const solidBy = Object.fromEntries(solids.map(s => [s.id, s]));
function hitVol(a, b) {
  const hit = a.solid.intersect(b.solid);
  const v = hit.volume();
  hit.delete();
  return v;
}
let diaHit = 0;
for (const id of ['dia-0', 'dia-1']) {
  const box = solidBy[id].solid.boundingBox();
  const reachY = Math.max(Math.abs(box.min[1]), Math.abs(box.max[1]));
  const reachX = Math.max(Math.abs(box.min[0]), Math.abs(box.max[0]));
  ok(reachY > 24 && reachX < 21, `${id} 榫朝向開槽的兩面，Y 伸到 ${reachY.toFixed(1)}、X 只到 ${reachX.toFixed(1)}`);
  for (const w of ['wall-slot-0-0', 'wall-slot-1-1', 'wall-wire-2', 'wall-plain-3']) diaHit += hitVol(solidBy[id], solidBy[w]);
}
ok(diaHit < 1, `隔板和壁板相交體積 ${diaHit.toFixed(2)} mm³`);
let gusHit = 0;
for (let k = 0; k < 4; k++) gusHit += hitVol(solidBy['gus-' + k], solidBy.collar);
ok(gusHit < 1, `補強片和柱腳套框相交體積 ${gusHit.toFixed(3)} mm³`);
const gusBox = solidBy['gus-1'].solid.boundingBox();
const colBox = solidBy.collar.solid.boundingBox();
const wallBox = solidBy['wall-wire-2'].solid.boundingBox();
ok(Math.abs(gusBox.min[1] + gussetHalf) < 0.05 && Math.abs(gusBox.max[1] - gussetHalf) < 0.05 && gusBox.max[0] < -20, `順風補強板蓋住 Y ${gusBox.min[1].toFixed(2)}–${gusBox.max[1].toFixed(2)}，在出線這一面`);
ok(Math.abs(colBox.min[2] - spec.baseT) < 0.05 && Math.abs(colBox.max[2] - collarTop) < 0.05, `套框 z ${colBox.min[2].toFixed(2)}–${colBox.max[2].toFixed(2)}`);
ok(wallBox.max[0] < -19 && wallBox.min[0] > -26, `出線壁板在 −X，X ${wallBox.min[0].toFixed(2)}–${wallBox.max[0].toFixed(2)}`);
for (const s of solids) s.solid.delete();

for (const f of ['src/app.mjs', 'src/make.mjs', 'src/calc.mjs', 'src/draw.mjs', 'README.md', 'index.html']) {
  ok(!readFileSync(new URL('../' + f, import.meta.url), 'utf8').includes('執行長'), `${f} 沒有不該出現的稱呼`);
}
const banned = ['上木板', '下木板 L1', '下木板 L2', '三角補強片', '柱腳套框', '內隔板', '限位擋塊', '齒輪下板加長', '尾桿導槽條'];
const visible = [];
for (const part of parts) {
  visible.push(part.name, part.short || '');
  for (const e of part.eng || []) {
    if (e.text) visible.push(e.text);
    if (e.label) visible.push(e.label);
  }
}
for (const sh of laserSvgs(spec).groups.flatMap(g => g.sheets)) visible.push(sh.svg);
visible.push(gearCorrectionSvg(spec), ...STEPS, frontView(spec), sideView(spec, 0), explodeView(spec), wireZoneSvg(spec), l2ZoneSvg(spec));
visible.push(...Object.keys(spec.wood), ...fitWarnings(spec), ...fitWarnings(tooBig), ...fitWarnings(tooHigh));
const hit = banned.filter(name => visible.some(s => String(s).includes(name)));
ok(hit.length === 0, `使用者看得到的文字還有舊名稱：${hit.join('、') || '沒有'}`);
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('## 更新紀錄')[0];
const readmeHit = banned.filter(name => readme.includes(name));
ok(readmeHit.length === 0, `說明正文還有舊名稱：${readmeHit.join('、') || '沒有'}`);

const g5 = lay.groups.find(g => g.thick === 5);
const g7 = lay.groups.find(g => g.thick === 7);
console.log(`量測 5mm ${g5.sheets.length} 張 ${g5.w}×${g5.h} 零件 ${g5.sheets[0].items.length} 利用率 ${(g5.sheets[0].util * 100).toFixed(1)}%`);
console.log(`量測 7mm ${g7.sheets.length} 張 ${g7.w}×${g7.h} 零件 ${g7.sheets[0].items.length} 利用率 ${(g7.sheets[0].util * 100).toFixed(1)}%`);
console.log(`量測 沙袋框離孔 ${bagDist.toFixed(2)} mm、離板邊 ${edgeGap.toFixed(2)} mm`);
console.log(`量測 尾桿孔 ${boomH.map(c => c.x.toFixed(1)).join('/')} 孔距 ${(boomH[1].x - boomH[0].x).toFixed(2)} 離邊緣 ${boomEdge.toFixed(2)} mm 與下板孔差 ${mateErr.toFixed(3)} mm 槽長 ${slot.length} 槽寬 ${slot.width}`);
console.log(`量測 下板凸耳孔離邊緣 ${lugEdge.toFixed(2)} mm`);
function vertexSpan(poly) {
  let d = 0;
  for (let i = 0; i < poly.length; i++) for (let j = i + 1; j < poly.length; j++) {
    d = Math.max(d, Math.hypot(poly[i][0] - poly[j][0], poly[i][1] - poly[j][1]));
  }
  return d;
}
const nutCorner = Math.min(...l2Nuts.map(vertexSpan));
let nutEdge = Infinity, nutBetween = Infinity;
for (const nut of l2Nuts) nutEdge = Math.min(nutEdge, boundaryGap(nut, byId.l2.outline));
for (let i = 0; i < l2Nuts.length; i++) for (let j = i + 1; j < l2Nuts.length; j++) {
  nutBetween = Math.min(nutBetween, minDist(l2Nuts[i], l2Nuts[j]));
}
ok(Math.abs(nutCorner - NUT_AF / Math.cos(Math.PI / 6)) < 0.05, `L2 六角孔對角 ${nutCorner.toFixed(3)} mm`);
ok(nutEdge > 3 && nutBetween > 3, `L2 六角孔到板邊 ${nutEdge.toFixed(2)} mm、兩孔之間 ${nutBetween.toFixed(2)} mm`);
console.log(`量測 L2 螺帽孔旁木料 ${nutWood.toFixed(2)} mm 對邊 ${nutAf.toFixed(3)} 對角 ${nutCorner.toFixed(3)} 到板邊 ${nutEdge.toFixed(2)} 兩孔之間 ${nutBetween.toFixed(2)} mm`);
console.log(`量測 出線孔 x ${wireBox.x0.toFixed(2)}–${wireBox.x1.toFixed(2)} y ${wireBox.y0.toFixed(2)}–${wireBox.y1.toFixed(2)} 寬 ${(wireBox.x1 - wireBox.x0).toFixed(2)} 高 ${(wireBox.y1 - wireBox.y0).toFixed(2)} 採用 11.4×16`);
console.log(`量測 離底板頂面 ${(wireBox.y0 - spec.baseT).toFixed(2)}–${(wireBox.y1 - spec.baseT).toFixed(2)} 離插槽邊 ${toSlotEdge.toFixed(2)} 離補強板面 ${toGussetFace.toFixed(2)} 離套框 ${toCollar.toFixed(2)}`);
console.log(`量測 到隔板底緣 ${toDia.toFixed(2)} 到隔板槽下緣 ${toDiaSlot.toFixed(2)} 到指接缺口 ${sideWood.toFixed(2)} 周圍木料 ${woodAround.toFixed(2)}`);
console.log(`量測 若上緣抬到 y ${tallTop.toFixed(2)}，離隔板底緣 ${(diaBot - tallTop).toFixed(2)}、離槽下緣 ${(diaSlotBot - tallTop).toFixed(2)}`);
console.log(`量測 沒被擋住的開口 ${(open[0].x1 - open[0].x0).toFixed(2)}×${(open[0].y1 - open[0].y0).toFixed(2)}`);
console.log(`量測 最小零件間距 ${minGap.toFixed(2)} mm`);

if (fail) { console.log(fail + ' 項失敗'); process.exit(1); }
console.log('自動檢查通過');
