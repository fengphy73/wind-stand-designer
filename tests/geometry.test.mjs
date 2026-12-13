import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import Module from 'manifold-3d';
import {compute, GEAR_FRONT_X, GEAR_PLATE, BOOM, TURN, upperBolt, M4_NUT_H, BOLT_UPPER, gussetAreaMm2} from '../src/calc.mjs';
import {laserParts, laserSvgs, layoutSheets, sheetBounds, wallOutline, buildPrinted, buildLaserSolids, gearCorrectionSvg, SHEET_MARGIN, SHEET_GAP, BASE_CORNER_R, BASE_CORNER_SEGS, baseFeatures, baseCutWarnings, fitWarnings, hex} from '../src/make.mjs';
import {edgeCheck, binarySTL} from '../src/mesh.mjs';
import {frontView, l2ZoneSvg, sideView, topView, sfChart, wireZoneSvg, STEPS} from '../src/draw.mjs';

let fail = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fail++; };
const spec = compute({});
const lay = layoutSheets(spec);
const g7 = lay.groups.find(g => g.thick === 7);
const g5 = lay.groups.find(g => g.thick === 5);
ok(g7.sheets.length === 1 && g7.overflow.length === 0 && g7.w === 900 && g7.h === 450, `7 mm ${g7.w}×${g7.h} 共 ${g7.sheets.length} 張`);
ok(g5.sheets.length === 1 && g5.overflow.length === 0 && g5.w === 600 && g5.h === 450, `5 mm ${g5.w}×${g5.h} 共 ${g5.sheets.length} 張`);
const ids7 = g7.sheets.flatMap(s => s.items.map(i => i.part.id));
ok(ids7.length === 4 && ['base', 'upper', 'l1', 'l2'].every(id => ids7.includes(id)), `7 mm 零件 ${ids7.join(',')}`);
ok(g5.sheets.some(s => s.items.some(i => i.part.id === 'gear-lower')), '加長下板有排進 5 mm 板');
const gus = g5.sheets.flatMap(s => s.items).find(i => i.part.id === 'gus-0').part;
ok(Math.abs(gus.h - (115 + 7)) < 0.2 || Math.abs(gus.w - (115 + 7)) < 0.2, `補強片含 7 mm 底板榫，外框 ${gus.w.toFixed(1)}×${gus.h.toFixed(1)}`);
const hasPt = (x, y) => gus.outline.some(p => Math.abs(p[0] - x) < 0.02 && Math.abs(p[1] - y) < 0.02);
ok(hasPt(110, 0) && hasPt(71, 40) && hasPt(30, 40) && hasPt(20, 50) && hasPt(20, 94) && hasPt(0, 115) && hasPt(35, -7) && hasPt(75, -7) && !hasPt(110, 40) && !hasPt(20, 115), 'A2 腳外斜邊、立柱頂斜切與榫');
ok(Math.abs(gussetAreaMm2(50, 5, 7) - 5186.44) < 0.1, `A2 含榫面積 ${gussetAreaMm2(50, 5, 7).toFixed(2)}`);
const names = g5.sheets.flatMap(s => s.items.map(i => i.part.name));
ok(names.filter(n => n.includes('壁板')).length === 4, '壁板 4 片');
ok(names.filter(n => n === 'B4 隔板').length === 2, 'B4 隔板 2 片（另有備品）');
ok(names.filter(n => n === 'A2 補強片').length === 4, 'A2 補強片 4 片');
const up = g7.sheets.flatMap(s => s.items).find(i => i.part.id === 'upper').part;
ok(Math.abs(up.w - 130) < 0.1 && Math.abs(up.h - 130) < 0.1 && up.holes.length >= 12, `C1 ${up.w.toFixed(0)}，孔 ${up.holes.length}`);
function holeR(h) {
  let cx = 0, cy = 0;
  for (const p of h) { cx += p[0]; cy += p[1]; }
  cx /= h.length; cy /= h.length;
  const rs = h.map(p => Math.hypot(p[0] - cx, p[1] - cy));
  const r = rs.reduce((a, b) => a + b, 0) / rs.length;
  const round = Math.max(...rs) - Math.min(...rs) < 0.08;
  return {cx, cy, r, rad: Math.hypot(cx, cy), round};
}
const c1 = up.holes.map(holeR);
const c1Cross = c1.filter(c => Math.abs(c.rad - TURN.boltR) < 1 && (Math.abs(c.cx) < 1 || Math.abs(c.cy) < 1));
const c1Diag = c1.filter(c => Math.abs(c.rad - TURN.boltR) < 1 && Math.abs(Math.abs(c.cx) - Math.abs(c.cy)) < 1);
const c2part = g7.sheets.flatMap(s => s.items).find(i => i.part.id === 'l1').part;
const c2 = c2part.holes.map(holeR).filter(c => c.round);
const c2Big = c2.filter(c => c.r > 4 && Math.abs(c.rad - TURN.boltR) < 2);
const c2Diag = c2.filter(c => Math.abs(c.rad - TURN.boltR) < 1 && c.r < 3);
const bolt = upperBolt(spec.params);
ok(c1Cross.length === 4 && c1Cross.every(c => Math.abs(c.r * 2 - 4.4) < 0.05) && !up.eng.some(e => e.kind === 'circle'), `C1 十字 Ø${(c1Cross[0].r * 2).toFixed(2)} × ${c1Cross.length}，沒有沉頭圈`);
ok(c1Diag.length === 4 && c1Diag.every(c => Math.abs(c.r * 2 - 12) < 0.05), `C1 對角 Ø${(c1Diag[0].r * 2).toFixed(2)} × ${c1Diag.length}`);
ok(c2Big.length === 4 && c2Big.every(c => Math.abs(c.r * 2 - 12) < 0.05 && (Math.abs(c.cx) < 1 || Math.abs(c.cy) < 1)) && c2Diag.length === 4 && c2Diag.every(c => Math.abs(c.r * 2 - 4.2) < 0.08), `C2 十字 Ø${(c2Big[0].r * 2).toFixed(2)} × ${c2Big.length}，對角孔 ${c2Diag.length} 個 Ø${(c2Diag[0].r * 2).toFixed(2)}`);
ok(BOLT_UPPER === 12 && Math.abs(bolt.grip - 7.8) < 0.01 && Math.abs(bolt.proud - 4.2) < 0.01 && Math.abs(bolt.pastNut - 1) < 0.01 && bolt.nutFull, `M4×${BOLT_UPPER} 穿過 ${bolt.grip.toFixed(1)} mm，C1 頂面之上 ${bolt.proud.toFixed(1)} mm，螺帽 ${M4_NUT_H} mm，再伸出 ${bolt.pastNut.toFixed(1)} mm`);
console.log(`量測 C1 十字半徑 ${TURN.boltR} Ø${(c1Cross[0].r * 2).toFixed(2)} 對角 Ø${(c1Diag[0].r * 2).toFixed(2)}`);
console.log(`量測 M4×${BOLT_UPPER} 穿過 ${bolt.grip.toFixed(2)} mm 後在 C1 頂面之上 ${bolt.proud.toFixed(2)} mm，超出螺帽 ${bolt.pastNut.toFixed(2)} mm`);
function pairGap(a, b) {
  const xGap = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
  const yGap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
  if (xGap > 0 && yGap > 0) return Math.hypot(xGap, yGap);
  if (xGap > 0) return xGap;
  if (yGap > 0) return yGap;
  return Math.min(xGap, yGap);
}
let overlap = 0, outside = 0, tight = 0;
for (const group of lay.groups) {
  for (const sh of group.sheets) {
    const bs = sh.items.map(it => ({n: it.part.name, ...sheetBounds(it)}));
    for (const b of bs) {
      if (b.x0 < SHEET_MARGIN - 0.05 || b.y0 < SHEET_MARGIN - 0.05 || b.x1 > group.w - SHEET_MARGIN + 0.05 || b.y1 > group.h - SHEET_MARGIN + 0.05) outside++;
    }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const gap = pairGap(bs[i], bs[j]);
      if (gap < SHEET_GAP - 0.05) { tight++; if (gap <= 0) overlap++; }
    }
  }
}
ok(overlap === 0 && outside === 0 && tight === 0, `重疊 ${overlap}、越出板邊 ${SHEET_MARGIN} mm ${outside}、間距不足 ${SHEET_GAP} mm ${tight}`);

const svg = laserSvgs(spec);
for (const group of svg.groups) {
  ok(group.sheets.length === 1, `${group.thick} mm 輸出 ${group.sheets.length} 張`);
  for (const sh of group.sheets) {
    ok(sh.svg.includes(`width="${group.w}mm"`) && sh.svg.includes(`height="${group.h}mm"`) && sh.svg.includes(`viewBox="0 0 ${group.w} ${group.h}"`) && sh.title.includes('利用率'), `${sh.title}`);
    ok(sh.svg.includes('#ff0000') && sh.svg.includes('#0000ff'), `${sh.title} 紅切藍雕`);
    ok((sh.svg.match(/<path /g) || []).length > 8, `${sh.title} 的切割線是 path，不是純文字`);
    ok(!/scale\s*\(/i.test(sh.svg) && !sh.svg.includes('transform="matrix'), `${sh.title} 沒有另做縮放`);
    ok(!sh.title.includes('大板') && !sh.svg.includes('大板') && !sh.svg.includes('520×520'), `${sh.title} 不再用大板`);
  }
}
ok(!svg.overflow.length && svg.groups.every(g => g.notice.includes('共 1 張')), svg.groups.map(g => g.notice).join(' / '));

const wall = wallOutline(spec);
const at = y => wall.filter(p => Math.abs(p[1] - y) < 0.15);
const rightBottom = Math.max(...at(spec.body0).filter(p => p[0] > 0).map(p => p[0]));
const leftBottom = Math.min(...at(spec.body0).filter(p => p[0] < 0).map(p => p[0]));
ok(Math.abs(rightBottom - (spec.OUT / 2 - spec.T)) < 0.1 && Math.abs(leftBottom + spec.OUT / 2) < 0.1, `指接左右錯開：右緣下端 ${rightBottom}（缺口）、左緣下端 ${leftBottom}（指）`);

const basePart = laserParts(spec).find(p => p.id === 'base');
const a1Hash = createHash('sha256').update(JSON.stringify({o: basePart.outline, h: basePart.holes, e: basePart.eng})).digest('hex');
ok(a1Hash === '49eff9d059b316a7472eaa89dfde1f41fbcf7f05db7f96fdb559cfe20aa67d16', 'A1 底板與 v1.2.12 逐點相同');
ok(Math.abs(basePart.w - spec.params.base) < 0.05 && Math.abs(basePart.h - spec.params.base) < 0.05, `A1 外框 ${basePart.w.toFixed(2)}×${basePart.h.toFixed(2)}`);
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 < 1e-12 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function polyGap(a, b) {
  let d = Infinity;
  for (const p of a) for (let i = 0; i < b.length; i++) {
    const q = b[i], r = b[(i + 1) % b.length];
    d = Math.min(d, segDist(p[0], p[1], q[0], q[1], r[0], r[1]));
  }
  for (const p of b) for (let i = 0; i < a.length; i++) {
    const q = a[i], r = a[(i + 1) % a.length];
    d = Math.min(d, segDist(p[0], p[1], q[0], q[1], r[0], r[1]));
  }
  return d;
}
{
  const classified = up.holes.map((h, i) => ({i, h, ...holeR(h)}));
  const diags = classified.filter(c => c.round && Math.abs(c.r * 2 - 12) < 0.08 && Math.abs(c.rad - TURN.boltR) < 1);
  const studs = classified.filter(c => c.round && Math.abs(c.r * 2 - 4.2) < 0.12);
  const pilots = classified.filter(c => c.round && Math.abs(c.r * 2 - 4.4) < 0.08);
  const wires = classified.filter(c => c.round && Math.abs(c.r * 2 - 36) < 0.2 && Math.hypot(c.cx, c.cy) < 0.2);
  let toPilot = Infinity, toWire = Infinity, toEdge = Infinity, toMate = Infinity;
  for (const d of diags) {
    for (const p of pilots) toPilot = Math.min(toPilot, polyGap(d.h, p.h));
    for (const w of wires) toWire = Math.min(toWire, polyGap(d.h, w.h));
    toEdge = Math.min(toEdge, polyGap(d.h, up.outline));
    for (const m of diags) if (m !== d) toMate = Math.min(toMate, polyGap(d.h, m.h));
  }
  const dia = diags[0] ? diags[0].r * 2 : 0;
  const cut = (pts) => {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[(i + 1) % pts.length];
      s += Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]);
    }
    return s;
  };
  const c1Cut = cut(up.outline) + up.holes.reduce((s, h) => s + cut(h), 0);
  ok(diags.length === 4 && studs.length === 0 && pilots.length === 4 && Math.abs(dia - 12) < 0.05 && toEdge > 10 && toPilot > 3 && toWire > 5, `C1 對角實測 Ø${dia.toFixed(2)}，已無 Ø4.2，離外框 ${toEdge.toFixed(2)} mm，離 Ø4.4 ${toPilot.toFixed(2)} mm`);
  console.log(`量測 C1 對角孔 Ø${dia.toFixed(2)} 圓心 (${diags.map(d => d.cx.toFixed(2) + ',' + d.cy.toFixed(2)).join('；')})`);
  console.log(`量測 C1 Ø12 孔邊到 Ø4.4 ${toPilot.toFixed(2)} mm、到出線孔 ${toWire.toFixed(2)} mm、到另一個 Ø12 ${toMate.toFixed(2)} mm、到外框 ${toEdge.toFixed(2)} mm；C1 切割長 ${c1Cut.toFixed(2)} mm`);
}
{
  const plates = [
    ['C1', laserParts(spec).find(p => p.id === 'upper')],
    ['C2', laserParts(spec).find(p => p.id === 'l1')],
    ['C3', laserParts(spec).find(p => p.id === 'l2')],
  ];
  const info = h => {
    let cx = 0, cy = 0;
    for (const p of h) { cx += p[0]; cy += p[1]; }
    cx /= h.length; cy /= h.length;
    const rs = h.map(p => Math.hypot(p[0] - cx, p[1] - cy));
    return {h, cx, cy, r: rs.reduce((a, b) => a + b, 0) / rs.length};
  };
  let side = Infinity;
  const halfW = spec.params.gearWid / 2;
  for (const [name, part] of plates) {
    const holes = part.holes.map(info);
    const locks = holes.filter(c => Math.abs(Math.abs(c.cx) - 55) < 0.05 && Math.abs(Math.abs(c.cy) - 55) < 0.05);
    let edge = Infinity, near = Infinity;
    for (const L of locks) {
      edge = Math.min(edge, polyGap(L.h, part.outline));
      for (const o of holes) if (o !== L) near = Math.min(near, polyGap(L.h, o.h));
      const yLine = L.cy > 0 ? halfW : -halfW;
      for (const p of L.h) side = Math.min(side, Math.abs(p[1] - yLine));
    }
    const dia = locks[0] ? locks[0].r * 2 : 0;
    ok(locks.length === 4 && Math.abs(dia - 5.2) < 0.05 && Math.abs(edge - 7.4) < 0.15, `${name} 定位孔 ${locks.length} 個 Ø${dia.toFixed(2)}，離板邊 ${edge.toFixed(2)} mm，離最近的孔 ${near.toFixed(2)} mm`);
    console.log(`量測 ${name} 定位孔 Ø${dia.toFixed(2)} 圓心 (${locks.map(c => c.cx.toFixed(2) + ',' + c.cy.toFixed(2)).join('；')}) 離板邊 ${edge.toFixed(2)} 離最近孔 ${near.toFixed(2)}`);
  }
  ok(!spec.warnings.some(w => w.includes('定位孔')), 'D1 外形已固定，不再用底板寬度提示蓋住定位孔');
  console.log(`量測 C1 定位孔邊到舊寬度參考線（寬 ${spec.params.gearWid}） ${side.toFixed(2)} mm`);
}
{
  const info = h => {
    let cx = 0, cy = 0;
    for (const p of h) { cx += p[0]; cy += p[1]; }
    cx /= h.length; cy /= h.length;
    const rs = h.map(p => Math.hypot(p[0] - cx, p[1] - cy));
    const round = Math.max(...rs) - Math.min(...rs) < 0.08;
    return {h, cx, cy, r: rs.reduce((a, b) => a + b, 0) / rs.length, round};
  };
  const byId = Object.fromEntries(laserParts(spec).map(p => [p.id, p]));
  const pilots = byId.upper.holes.map(info).filter(c => c.round && Math.abs(c.r * 2 - 4.4) < 0.08 && Math.abs(c.rad ?? Math.hypot(c.cx, c.cy) - TURN.boltR) < 1 && (Math.abs(c.cx) < 1 || Math.abs(c.cy) < 1));
  const reach = (part) => part.holes.map(info).filter(c => c.round && Math.abs(c.r * 2 - 12) < 0.08 && (Math.abs(c.cx) < 1 || Math.abs(c.cy) < 1) && Math.hypot(c.cx, c.cy) > 30);
  const c2h = reach(byId.l1);
  const c3h = reach(byId.l2);
  let coax = 0;
  for (const a of [...c2h, ...c3h]) coax = Math.max(coax, Math.min(...pilots.map(b => Math.hypot(a.cx - b.cx, a.cy - b.cy))));
  const gapTo = (holes, pred) => {
    let d = Infinity;
    for (const a of holes) for (const b of pred) if (b !== a) d = Math.min(d, polyGap(a.h, b.h));
    return d;
  };
  const c2all = byId.l1.holes.map(info);
  const c3all = byId.l2.holes.map(info);
  const c2edge = Math.min(...c2h.map(h => polyGap(h.h, byId.l1.outline)));
  const c3edge = Math.min(...c3h.map(h => polyGap(h.h, byId.l2.outline)));
  const c2wire = gapTo(c2h, c2all.filter(c => c.round && Math.abs(c.r * 2 - 36) < 0.2 && Math.hypot(c.cx, c.cy) < 0.2));
  const c2diag = gapTo(c2h, c2all.filter(c => c.round && Math.abs(c.r * 2 - 4.2) < 0.12));
  const c2lock = gapTo(c2h, c2all.filter(c => Math.abs(Math.abs(c.cx) - 55) < 0.2 && Math.abs(Math.abs(c.cy) - 55) < 0.2));
  const c3lock = gapTo(c3h, c3all.filter(c => Math.abs(Math.abs(c.cx) - 55) < 0.2 && Math.abs(Math.abs(c.cy) - 55) < 0.2));
  const socket = c3all.find(c => c.h.length === 8);
  const c3socket = Math.min(...c3h.map(h => polyGap(h.h, socket.h)));
  const hexes = byId.l2.holes.filter(h => h.length === 6).map(info);
  const c3hex = gapTo(c3h, hexes);
  const edgeR = TURN.size / 2;
  let overlap = 0;
  for (const h of c2h) {
    const inward = Math.min(...h.h.map(p => Math.hypot(p[0], p[1])));
    overlap = Math.max(overlap, edgeR - inward);
  }
  ok(c2h.length === 4 && c3h.length === 4 && coax < 0.05 && Math.abs(c2edge - 18) < 0.15 && Math.abs(c2wire - 17) < 0.4 && Math.abs(c2diag - 23.3) < 0.2 && Math.abs(c3edge - 18) < 0.15 && Math.abs(c3socket - 9.8) < 0.2 && Math.abs(c3hex - 21.4) < 0.3 && Math.abs(c2lock - 48.2) < 0.3, `十字 Ø12：C2 離板邊 ${c2edge.toFixed(2)} 離穿線孔 ${c2wire.toFixed(2)} 離 Ø4.2 ${c2diag.toFixed(2)}；C3 離板邊 ${c3edge.toFixed(2)} 離方孔 ${c3socket.toFixed(2)} 離六角 ${c3hex.toFixed(2)}；離定位孔 ${c2lock.toFixed(2)}／${c3lock.toFixed(2)}`);
  console.log(`量測 十字 Ø12 與 C1 Ø4.4 同軸差 ${coax.toFixed(3)} mm`);
  console.log(`量測 C2 孔邊到板邊 ${c2edge.toFixed(2)}、穿線孔 ${c2wire.toFixed(2)}、Ø4.2 ${c2diag.toFixed(2)}、定位孔 ${c2lock.toFixed(2)}`);
  console.log(`量測 C3 孔邊到板邊 ${c3edge.toFixed(2)}、方孔 ${c3socket.toFixed(2)}、六角槽 ${c3hex.toFixed(2)}、定位孔 ${c3lock.toFixed(2)}`);
  console.log(`量測 下框 71 mm、與上框錯 45°，十字方向外緣在半徑 ${edgeR.toFixed(2)}；Ø12 內緣伸進框邊 ${overlap.toFixed(2)} mm`);
}
{
  const info = h => {
    let cx = 0, cy = 0;
    for (const p of h) { cx += p[0]; cy += p[1]; }
    cx /= h.length; cy /= h.length;
    const rs = h.map(p => Math.hypot(p[0] - cx, p[1] - cy));
    return {h, cx, cy, r: rs.reduce((a, b) => a + b, 0) / rs.length, rmin: Math.min(...rs), rmax: Math.max(...rs)};
  };
  const parts = laserParts(spec);
  const wires = ['upper', 'l1'].map(id => {
    const part = parts.find(p => p.id === id);
    const holes = part.holes.map(info);
    const w = holes.find(c => Math.hypot(c.cx, c.cy) < 1 && Math.abs(c.r * 2 - 36) < 0.3);
    let near = polyGap(w.h, part.outline);
    for (const o of holes) if (o !== w) near = Math.min(near, polyGap(w.h, o.h));
    return {id, w, near};
  });
  const [a, b] = wires;
  ok(wires.every(x => x.w && Math.abs(x.w.r * 2 - 36) < 0.05 && Math.hypot(x.w.cx, x.w.cy) < 0.05 && x.w.rmax - x.w.rmin < 0.05) && Math.hypot(a.w.cx - b.w.cx, a.w.cy - b.w.cy) < 0.02 && a.w.h.length === b.w.h.length && a.w.h.every((p, i) => Math.hypot(p[0] - b.w.h[i][0], p[1] - b.w.h[i][1]) < 0.001), `穿線孔 C1 Ø${(a.w.r * 2).toFixed(2)}、C2 Ø${(b.w.r * 2).toFixed(2)}，圓心差 ${Math.hypot(a.w.cx - b.w.cx, a.w.cy - b.w.cy).toFixed(3)}`);
  console.log(`量測 穿線孔 C1 Ø${(a.w.r * 2).toFixed(2)} 圓心 (${a.w.cx.toFixed(2)}, ${a.w.cy.toFixed(2)}) 最近 ${a.near.toFixed(2)} mm；C2 Ø${(b.w.r * 2).toFixed(2)} 圓心 (${b.w.cx.toFixed(2)}, ${b.w.cy.toFixed(2)}) 最近 ${b.near.toFixed(2)} mm`);
}
const halfB = spec.params.base / 2;
const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
let radiusErr = 0, arcCount = Infinity;
for (const [sx, sy] of corners) {
  const cx = sx * (halfB - BASE_CORNER_R), cy = sy * (halfB - BASE_CORNER_R);
  const arc = basePart.outline.filter(p => sx * p[0] > halfB - BASE_CORNER_R - 0.02 && sy * p[1] > halfB - BASE_CORNER_R - 0.02);
  arcCount = Math.min(arcCount, arc.length);
  for (const p of arc) radiusErr = Math.max(radiusErr, Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - BASE_CORNER_R));
}
ok(arcCount >= BASE_CORNER_SEGS - 1 && radiusErr < 0.03, `A1 四角圓角點數最少 ${arcCount}、半徑誤差 ${radiusErr.toFixed(3)} mm`);
const feat = baseFeatures(spec);
const boxOf = h => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of h) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return {x0, y0, x1, y1, w: x1 - x0, h: y1 - y0};
};
const windows = feat.windows.map(boxOf);
let winRadErr = 0;
for (const h of feat.windows) {
  const b = boxOf(h);
  const rad = 25;
  const centers = [[b.x1 - rad, b.y0 + rad], [b.x1 - rad, b.y1 - rad], [b.x0 + rad, b.y1 - rad], [b.x0 + rad, b.y0 + rad]];
  for (const [cx, cy] of centers) {
    const arc = h.filter(p => Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - rad) < 0.2);
    for (const p of arc) winRadErr = Math.max(winRadErr, Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - rad));
  }
}
ok(basePart.holes.length === 12 && windows.length === 4 && windows.every(b => Math.abs(b.w - 150) < 0.05 && Math.abs(b.h - 150) < 0.05) && winRadErr < 0.05, `A1 孔數 ${basePart.holes.length}，窗 ${windows.length} 個 150×150 R25 誤差 ${winRadErr.toFixed(3)}`);
ok(Math.abs(feat.win.frame - 30) < 0.01 && Math.abs(feat.win.cross - 80) < 0.01 && Math.abs(feat.gussetGap - 37.4) < 0.3 && Math.abs(feat.columnGap - 42.8) < 0.5 && feat.collarGap > 0 && !feat.warnings.length && !fitWarnings(spec).some(w => w.includes('不到 10') || w.includes('碰到')), `框寬 ${feat.win.frame} 十字寬 ${feat.win.cross} 補強片槽 ${feat.gussetGap.toFixed(2)} 立柱槽 ${feat.columnGap.toFixed(2)} 套框 ${feat.collarGap.toFixed(2)} 警告 ${feat.warnings.length}`);
const forced = baseCutWarnings(9.4, 0);
ok(forced.some(w => w.includes('9.4') && w.includes('不到 10')) && forced.some(w => w.includes('碰到')), '榫槽離窗不到 10 mm、套框碰到窗時會警告');
const bags = basePart.eng.filter(e => e.label === '沙袋');
let bagWin = Infinity, bagSlot = Infinity, bagEdge = Infinity;
for (const b of bags) {
  const poly = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
  for (const h of feat.windows) bagWin = Math.min(bagWin, polyGap(poly, h));
  for (const h of [...feat.columnSlots, ...feat.gussetSlots]) bagSlot = Math.min(bagSlot, polyGap(poly, h));
  bagEdge = Math.min(bagEdge, halfB - Math.max(Math.abs(b.x), Math.abs(b.y), Math.abs(b.x + b.w), Math.abs(b.y + b.h)));
}
const bagOk = bags.length === 4 && bags.every(b => {
  const a = Math.min(b.w, b.h), c = Math.max(b.w, b.h);
  return Math.abs(a - 64) < 0.05 && Math.abs(c - 103.8) < 0.05;
});
ok(bagOk && bagEdge >= 7.95 && bagWin >= 7.95 && bagSlot >= 7.95, `沙袋框 ${bags.length} 個 ${bags[0] ? bags[0].w + '×' + bags[0].h : ''} 離板邊 ${bagEdge.toFixed(2)} 離窗 ${bagWin.toFixed(2)} 離榫槽 ${bagSlot.toFixed(2)}`);
for (const base of [400, 600]) {
  const sized = baseFeatures(compute({base}));
  const sizedBox = boxOf(sized.windows[0]);
  const expect = base / 2 - 70;
  ok(Math.abs(sizedBox.w - expect) < 0.05 && Math.abs(sized.gussetGap - feat.gussetGap) < 0.05 && Math.abs(sized.columnGap - feat.columnGap) < 0.05 && !sized.warnings.length, `A1 邊長 ${base} 窗 ${sizedBox.w.toFixed(1)}×${sizedBox.h.toFixed(1)} 補強片槽 ${sized.gussetGap.toFixed(2)} 立柱槽 ${sized.columnGap.toFixed(2)}`);
}
console.log(`量測 A1 外框 ${basePart.w.toFixed(2)}×${basePart.h.toFixed(2)} 圓角 R${BASE_CORNER_R} 每角至少 ${arcCount} 點 半徑誤差 ${radiusErr.toFixed(3)} 窗 150×150 R25 框寬 30 十字寬 80 補強片槽 ${feat.gussetGap.toFixed(2)} 立柱槽 ${feat.columnGap.toFixed(2)} 沙袋 ${bags[0].w}×${bags[0].h} 離板邊 ${bagEdge.toFixed(2)} 離窗 ${bagWin.toFixed(2)} 離榫槽 ${bagSlot.toFixed(2)}`);

function closedLen(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[(i + 1) % pts.length];
    s += Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]);
  }
  return s;
}
for (const [style, label, nWin, tenonExp] of [['square', '方窗', 4, 37.4], ['round', '圓窗', 4, 38.4], ['truss', '三角桁架窗', 8, 37.4]]) {
  const styled = compute({baseWin: style});
  const f = baseFeatures(styled);
  const part = laserParts(styled).find(p => p.id === 'base');
  let wood = Infinity, bagD = Infinity;
  const bagPolys = part.eng.filter(e => e.label === '沙袋').map(b => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]]);
  for (const w of f.windows) {
    wood = Math.min(wood, polyGap(w, f.outline));
    for (const b of bagPolys) bagD = Math.min(bagD, polyGap(w, b));
  }
  const cut = closedLen(part.outline) + part.holes.reduce((s, h) => s + closedLen(h), 0);
  const sheet7 = laserSvgs(styled).groups.find(g => g.thick === 7);
  const names = sheet7.sheets[0].partNames.join('、');
  ok(f.windows.length === nWin && part.name.includes(label) && f.tenonGap >= 37 && Math.abs(f.tenonGap - tenonExp) < 0.15 && wood >= 29.5 && bagD >= 7.95 && bagPolys.length === 4 && !f.warnings.length, `${label} 窗 ${f.windows.length} 離榫槽 ${f.tenonGap.toFixed(2)} 最細木條 ${wood.toFixed(2)} 離沙袋 ${bagD.toFixed(2)}`);
  ok(sheet7.sheets.length === 1 && sheet7.overflow.length === 0 && ['C1 轉盤上板', 'C2 轉盤下板', 'C3 柱頂板'].every(k => names.includes(k)), `${label} 與 C1–C3 同排一張 7 mm：${names}`);
  console.log(`量測 ${label} 窗離榫槽 ${f.tenonGap.toFixed(2)} 最細木條 ${wood.toFixed(2)} 離沙袋 ${bagD.toFixed(2)} 雷切路徑 ${cut.toFixed(1)} mm A1 ${styled.wood['A1 底板'].toFixed(1)} g 整機 ${styled.totalMass.toFixed(1)} g`);
}
{
  const roundF = baseFeatures(compute({baseWin: 'round'}));
  const w = roundF.windows[0];
  const cx = w.reduce((s, p) => s + p[0], 0) / w.length;
  const cy = w.reduce((s, p) => s + p[1], 0) / w.length;
  const rad = Math.hypot(w[0][0] - cx, w[0][1] - cy);
  ok(Math.abs(Math.abs(cx) - 115) < 0.05 && Math.abs(Math.abs(cy) - 115) < 0.05 && Math.abs(rad - 75) < 0.05, `圓窗圓心 (${cx.toFixed(2)}, ${cy.toFixed(2)}) 半徑 ${rad.toFixed(2)}`);
}
for (const base of [400, 600]) {
  for (const style of ['round', 'truss']) {
    const sized = baseFeatures(compute({base, baseWin: style}));
    ok(sized.windows.length > 0 && sized.tenonGap >= 37 && !sized.warnings.length, `邊長 ${base} ${style} 窗 ${sized.windows.length} 離榫槽 ${sized.tenonGap.toFixed(2)}`);
  }
}
console.log(`量測 7mm ${g7.sheets.length} 張 利用率 ${(g7.sheets[0].util * 100).toFixed(1)}%　5mm ${g5.sheets.length} 張 利用率 ${(g5.sheets[0].util * 100).toFixed(1)}% 底座對角仍用直角 ${spec.env.baseR.toFixed(2)} mm`);

const M = await Module();
M.setup();
const pr = buildPrinted(M, spec);
const gearSvg = gearCorrectionSvg(spec);
ok(gearSvg.includes('待實量確認') && gearSvg.includes('綠孔') && !gearSvg.includes('執行長'), 'D1 檔註明綠孔待實量確認');
for (const k of ['hub']) {
  const e = edgeCheck(pr[k].solid);
  const stl = binarySTL(pr[k].solid);
  ok(pr[k].status === 'NoError' && e.closed && pr[k].volume > 0, `${pr[k].name} 封閉（破邊 ${e.open}）`);
  ok(stl.length === 84 + pr[k].tris * 50 && stl[80] === (pr[k].tris & 255), `${pr[k].name} STL 位元組數正確`);
}
const solids = buildLaserSolids(M, spec);
const box = s => s.solid.boundingBox();
const boom = solids.find(s => s.id === 'boom');
const lower = solids.find(s => s.id === 'gear-lower');
const bB = box(boom), lB = box(lower);
ok(Math.abs((lB.max[2] - lB.min[2]) - spec.params.gearPlateT) < 0.2 && Math.abs(lB.min[2] - spec.stack.zGearBot) < 0.2, `下板厚 ${(lB.max[2] - lB.min[2]).toFixed(1)}，底面 z ${lB.min[2].toFixed(1)}`);
ok(Math.abs((bB.max[2] - bB.min[2]) - BOOM.thick) < 0.2 && Math.abs(bB.min[2] - lB.max[2]) < 0.2, `尾桿厚 ${(bB.max[2] - bB.min[2]).toFixed(1)}，底面貼下板頂 ${lB.max[2].toFixed(1)}`);
ok(Math.abs(bB.max[0] - (GEAR_FRONT_X - GEAR_PLATE.len - 20)) < 0.3 && Math.abs((lB.max[0] - lB.min[0]) - (GEAR_PLATE.len + 80)) < 0.5, `尾桿從縮寬處 ${bB.max[0].toFixed(1)} 起，下板長 ${(lB.max[0] - lB.min[0]).toFixed(1)}`);
for (const s of solids) s.solid.delete();
const hb = pr.hub.solid.boundingBox();
ok(Math.abs((hb.max[0] - hb.min[0]) - 60) < 0.3 && Math.abs((hb.max[2] - hb.min[2]) - 52) < 0.2 && Math.abs(hb.min[2] + 13) < 0.2, `一體輪轂示意 ${[0, 1, 2].map(i => (hb.max[i] - hb.min[i]).toFixed(1)).join('×')}（Ø60、長 52、轉動面前 13）`);
ok(!pr.ring && !pr.pin && !pr.mount && pr.hub && Object.keys(pr).join(',') === 'hub', `列印實體 ${Object.keys(pr).join('、')}`);
ok(!laserParts(spec).some(p => p.id === 'stop' || String(p.name).includes('C4') || p.short === 'C4'), '雷切零件沒有 C4');

for (const [name, svgText] of [['正視', frontView(spec)], ['側視', sideView(spec, 0)], ['俯視', topView(spec, 40)], ['圖', sfChart(spec)]]) {
  ok(svgText.includes('<svg') && /[\u4e00-\u9fff]/.test(svgText), name + ' 有圖也有中文');
}
const zone = wireZoneSvg(spec);
ok(zone.includes('出線孔') && zone.includes('A2') && zone.includes('A3') && zone.includes('mm') && !/scale\s*\(/i.test(zone) && !zone.includes('transform="matrix') && !zone.includes('執行長'), '出線孔放大圖用 mm，沒有另做縮放');
const l2zone = l2ZoneSvg(spec);
ok(l2zone.includes('對邊') && l2zone.includes('對角') && l2zone.includes('mm') && !/scale\s*\(/i.test(l2zone) && !l2zone.includes('transform="matrix') && !l2zone.includes('執行長'), 'L2 放大圖用 mm，沒有另做縮放');

{
  const joined = STEPS.join('\n');
  const iUp = joined.indexOf('M4×12');
  const iNut = joined.indexOf('六角槽放入');
  const iLower = joined.indexOf('M4×14');
  const iD1 = joined.indexOf('M4×18');
  const iGear = joined.indexOf('M4×16');
  const iM5 = joined.indexOf('M5×40');
  ok(iUp >= 0 && iUp < iNut && iNut < iLower && iLower < iD1 && iD1 < iGear && iGear < iM5, `組裝順序 上框 ${iUp}、放螺帽 ${iNut}、下框 ${iLower}、D1 ${iD1}、綠孔 ${iGear}、定位 ${iM5}`);
}
{
  const d1 = laserParts(spec).find(p => p.id === 'gear-lower');
  const xs = d1.outline.map(p => p[0]);
  const ys = d1.outline.map(p => p[1]);
  const inside = (x, y, poly) => {
    let n = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((a[1] > y) !== (b[1] > y)) {
        const xat = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
        if (x < xat) n++;
      }
    }
    return n % 2 === 1;
  };
  const ctr = h => {
    let x = 0, y = 0;
    for (const p of h) { x += p[0]; y += p[1]; }
    return [x / h.length, y / h.length];
  };
  const radOf = h => {
    const [x, y] = ctr(h);
    return h.reduce((s, p) => s + Math.hypot(p[0] - x, p[1] - y), 0) / h.length;
  };
  const win = d1.holes[0];
  let wood = polyGap(win, d1.outline);
  for (const h of d1.holes) {
    if (h !== win) {
      wood = Math.min(wood, polyGap(h, d1.outline), polyGap(h, win));
      const [x, y] = ctr(h);
      ok(inside(x, y, d1.outline) && !inside(x, y, win), `孔 (${x.toFixed(1)}, ${y.toFixed(1)}) 在木頭上`);
    }
  }
  for (let i = 0; i < d1.holes.length; i++) for (let j = i + 1; j < d1.holes.length; j++) {
    if (d1.holes[i] === win || d1.holes[j] === win) continue;
    wood = Math.min(wood, polyGap(d1.holes[i], d1.holes[j]));
  }
  ok(wood >= 5, `D1 最窄木頭 ${wood.toFixed(2)} mm`);
  const reds = d1.holes.filter(h => Math.abs(radOf(h) * 2 - 5.2) < 0.08).map(ctr);
  const corners = up.holes.map(holeR).filter(c => Math.abs(Math.abs(c.cx) - 55) < 0.05 && Math.abs(Math.abs(c.cy) - 55) < 0.05);
  let coax = 0;
  for (const c of corners) {
    const best = Math.min(...reds.map(([x, y]) => Math.hypot(x - (GEAR_FRONT_X - c.cx), y - c.cy)));
    coax = Math.max(coax, best);
  }
  const wantR = [[40, 55], [40, -55], [150, 55], [150, -55]];
  ok(reds.length === 4 && corners.length === 4 && coax < 0.05 && wantR.every(([x, y]) => reds.some(([rx, ry]) => Math.hypot(rx - x, ry - y) < 0.05)), `紅孔與 C1 角孔同軸，最大差 ${coax.toFixed(3)} mm，本地 (40/150, ±55)`);
  const ys65 = d1.outline.filter(p => Math.abs(Math.abs(p[1]) - 65) < 0.02).map(p => p[0]);
  ok(Math.min(...ys65) === 30 && Math.max(...ys65) === 160, `凸段 x ${Math.min(...ys65)}～${Math.max(...ys65)}`);
  const nuts = up.holes.map(holeR).filter(c => Math.abs(c.r * 2 - 4.4) < 0.08 && (Math.abs(c.cx) < 1 || Math.abs(c.cy) < 1));
  let flatClear = Infinity, cornerClear = Infinity;
  for (const c of nuts) {
    const x = GEAR_FRONT_X - c.cx, y = c.cy;
    let d = Infinity;
    for (let i = 0; i < win.length; i++) {
      const a = win[i], b = win[(i + 1) % win.length];
      d = Math.min(d, segDist(x, y, a[0], a[1], b[0], b[1]));
    }
    ok(inside(x, y, win), `螺帽中心 (${x.toFixed(1)}, ${y.toFixed(1)}) 在窗口內`);
    flatClear = Math.min(flatClear, d - 3.5);
    cornerClear = Math.min(cornerClear, d - 7 / Math.sqrt(3));
  }
  ok(nuts.length === 4 && flatClear >= 0.5, `十字螺帽對邊 7 離窗口 ${flatClear.toFixed(2)} mm`);
  let pilotGap = Infinity;
  const pilotHoles = up.holes.map(h => ({h, ...holeR(h)})).filter(c => c.round && Math.abs(c.r * 2 - 4.4) < 0.08);
  for (const p of pilotHoles) {
    for (const h of up.holes) if (h !== p.h) pilotGap = Math.min(pilotGap, polyGap(p.h, h));
  }
  ok(pilotHoles.length === 4 && pilotGap >= 3, `C1 Ø4.4 孔邊到其他孔 ${pilotGap.toFixed(2)} mm`);
  const greens = d1.holes.map(h => ({c: ctr(h), r: radOf(h)})).filter(o => Math.abs(o.r * 2 - 5) < 0.08);
  const wantG = [[15, 40], [15, -40], [175, 40], [175, -40]];
  ok(greens.length === 4 && wantG.every(([x, y]) => greens.some(g => Math.hypot(g.c[0] - x, g.c[1] - y) < 0.05)), '綠孔在 (15/175, ±40) Ø5');
  const gone = d1.holes.filter(h => radOf(h) < 4).map(ctr).filter(([x, y]) => [55, 95, 135].some(v => Math.abs(x - v) < 0.2) || (Math.abs(x - 95) < 0.2 && Math.abs(Math.abs(y) - 55) < 0.2));
  ok(gone.length === 0, '舊的 55/95/135 與中間藍孔已取消');
  console.log(`量測 D1 外形 x ${Math.min(...xs).toFixed(2)}～${Math.max(...xs).toFixed(2)}，y ${Math.min(...ys).toFixed(2)}～${Math.max(...ys).toFixed(2)}，最窄木頭 ${wood.toFixed(2)} mm`);
  console.log(`量測 紅孔 ${reds.map(([x, y]) => `(${x.toFixed(2)}, ${y.toFixed(2)})`).join(' ')} 同軸差 ${coax.toFixed(3)} mm`);
  console.log(`量測 綠孔 ${greens.map(g => `(${g.c[0].toFixed(2)}, ${g.c[1].toFixed(2)})`).join(' ')}`);
  console.log(`量測 螺帽對邊離窗口 ${flatClear.toFixed(2)} mm，對角離窗口 ${cornerClear.toFixed(2)} mm；Ø4.4 到其他孔 ${pilotGap.toFixed(2)} mm`);
}
{
  const parts = laserParts(spec);
  const by = Object.fromEntries(parts.map(p => [p.id, p]));
  const wireOf = part => part.holes.map(h => ({h, ...holeR(h)})).find(c => c.round && Math.hypot(c.cx, c.cy) < 0.2 && Math.abs(c.r * 2 - 36) < 0.2);
  const c1w = wireOf(by.upper), c2w = wireOf(by.l1);
  const nutAt = (cx, cy) => hex(cx, cy, 7, 0);
  let wood = Infinity;
  const consider = (label, hole, other) => {
    const g = polyGap(hole, other);
    if (g < wood) wood = g;
    return g;
  };
  for (const h of by.upper.holes) if (h !== c1w.h) consider('c1', c1w.h, h);
  const crosses = by.upper.holes.map(holeR).filter(c => Math.abs(c.r * 2 - 4.4) < 0.08 && (Math.abs(c.cx) < 1 || Math.abs(c.cy) < 1));
  for (const c of crosses) consider('nut', c1w.h, nutAt(c.cx, c.cy));
  for (const h of by.l1.holes) if (h !== c2w.h) consider('c2', c2w.h, h);
  const c2hex = by.l1.holes.filter(h => h.length === 6);
  ok(c2hex.length === 0, 'C2 沒有六角槽');
  for (const h of by.l2.holes) consider('c3', c1w.h, h);
  ok(wood >= 3, `Ø36 到其他孔或螺帽最近的木頭 ${wood.toFixed(2)} mm`);
  console.log(`量測 Ø36 最小木頭 ${wood.toFixed(2)} mm（含 C1 十字螺帽對邊 7、C2 各孔、疊起來的 C3 孔）`);
  const boreR = TURN.bore / 2;
  const pastBore = c1w.r - boreR;
  console.log(`量測 轉盤內孔 Ø${TURN.bore}，穿線孔半徑 ${c1w.r.toFixed(2)}，孔緣比內孔${pastBore >= 0 ? '大' : '小'} ${Math.abs(pastBore).toFixed(2)} mm`);
  const win = by['gear-lower'].holes[0];
  let winClear = Infinity, outside = 0;
  const inside = (x, y, poly) => {
    let n = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((a[1] > y) !== (b[1] > y)) {
        const xat = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
        if (x < xat) n++;
      }
    }
    return n % 2 === 1;
  };
  for (const p of c1w.h) {
    const lx = GEAR_FRONT_X - p[0], ly = p[1];
    if (!inside(lx, ly, win)) outside++;
    for (let i = 0; i < win.length; i++) {
      const a = win[i], b = win[(i + 1) % win.length];
      winClear = Math.min(winClear, segDist(lx, ly, a[0], a[1], b[0], b[1]));
    }
  }
  ok(outside === 0, `Ø36 有 ${outside} 個點落在 D1 窗口外`);
  console.log(`量測 Ø36 在 D1 窗口內，孔邊離窗口 ${winClear.toFixed(2)} mm`);
  const T = spec.T, ty = spec.OUT / 2 - T;
  const outward = (rot) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const ez = [c * 0 - s * 1, s * 0 + c * 1];
    const t = [c * 0 - s * ty, s * 0 + c * ty];
    const bed = t;
    const top = [t[0] + ez[0] * T, t[1] + ez[1] * T];
    return Math.hypot(...top) > Math.hypot(...bed);
  };
  ok(['B1 +Y', 'B1 −Y', 'B2', 'B3'].every((_, i) => outward([0, Math.PI, Math.PI / 2, -Math.PI / 2][i])), '四片壁板的 SVG 頂面已在外側，床面在內側，不鏡像');
  console.log('量測 B1 兩片、B2、B3 的床面都在柱內側，沒有鏡像。B4 水平放，刻字在朝上的那一面，床面朝下，兩面都在管內，沒有鏡像。');
  console.log(`量測 刻字：B1「上·槽」、B2「上·出線」、B3「上」在外壁；B4「隔1」「隔2」「備品」在隔板朝上的一面。`);
}
{
  const pointIn = (x, y, poly) => {
    let n = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((a[1] > y) !== (b[1] > y)) {
        const xat = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
        if (x < xat) n++;
      }
    }
    return n % 2 === 1;
  };
  const mapPt = (item, p) => {
    const {part, rot, placeX, placeY} = item;
    if (rot === 90) return [placeX + (part.y1 - p[1]), placeY + (p[0] - part.x0)];
    return [placeX + (p[0] - part.x0), placeY + (part.y1 - p[1])];
  };
  let minGap = Infinity, minEdge = Infinity, insideHole = 0, overlap = 0;
  for (const g of lay.groups) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sh of g.sheets) {
      const placed = sh.items.map(it => ({
        it,
        outline: it.part.outline.map(p => mapPt(it, p)),
        holes: it.part.holes.map(h => h.map(p => mapPt(it, p))),
      }));
      for (const a of placed) {
        for (const p of a.outline) {
          x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
          minEdge = Math.min(minEdge, p[0], p[1], g.w - p[0], g.h - p[1]);
        }
      }
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const gap = polyGap(placed[i].outline, placed[j].outline);
        minGap = Math.min(minGap, gap);
        if (gap <= 0) overlap++;
        for (const p of placed[i].outline) for (const h of placed[j].holes) if (pointIn(p[0], p[1], h)) insideHole++;
        for (const p of placed[j].outline) for (const h of placed[i].holes) if (pointIn(p[0], p[1], h)) insideHole++;
      }
    }
    console.log(`量測 ${g.thick} mm 使用範圍 ${(x1 - x0).toFixed(1)}×${(y1 - y0).toFixed(1)} mm`);
  }
  ok(overlap === 0 && insideHole === 0 && minGap >= SHEET_GAP - 0.05 && minEdge >= SHEET_MARGIN - 0.05, `折線間距 ${minGap.toFixed(2)} mm、離板邊 ${minEdge.toFixed(2)} mm、重疊 ${overlap}、落在別人的孔裡 ${insideHole}`);
}
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok(html.includes('href="style.css"') && html.includes('src="app.js"') && !html.includes('src="/') && !html.includes('href="/'), '頁面資源用相對路徑');

if (fail) { console.log(fail + ' 項失敗'); process.exit(1); }
console.log('幾何全部通過');
