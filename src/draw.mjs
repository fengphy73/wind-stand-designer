// 正視、側視、俯視、偏航掃掠、安全係數圖、爆炸圖。純 SVG，參數一變就重畫。
import {
  BOOM, CYL_H, CYL_R, GEAR_EXT, GEAR_FRONT_X, GEAR_OD_80, GEAR_PLATE, GUSSET_H, GUSSET_LEG,
  HUB_R, OVERHANG, ROTOR_X, TURN, YAW_LIMIT,
} from './calc.mjs';
import {baseFeatures, gussetPoly, laserParts, wallOutline} from './make.mjs';

const fmt = (v, d = 0) => Number(v).toFixed(d);
const bad = '#b42318';
const okc = '#1b7f4a';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

export const STEPS = [
  'B1、B2、B3 壁板對齊「上」字，B2 壁板・出線那片朝順風。四片指接咬合，B1 的槽兩兩相對，塗木工膠後夾緊，約一天。',
  '上下 B4 隔板從端部推入槽內（中孔 Ø20 對齊），中間保持中空。穿線先從上往下穿過。',
  '柱腳榫插入 A1 底板，套上 A3 柱腳框，四片 A2 補強片榫入 A1 底板，全部塗膠。A2 底角已讓出 A3，兩件不會疊在一起。出線孔開在中線旁邊，下緣高過 A3，導線從這個口拉出。',
  'C3 柱頂板套上柱頂榫，十字方向放入四顆 M4 螺帽，再蓋上 C2 轉盤下板對齊膠合。',
  '3 寸轉盤相對方柱轉 45°，讓四個安裝孔落在十字方向，夾在 C1 轉盤上板與 C2 轉盤下板之間。',
  '方管頂端套進 C3 柱頂板。四片壁板頂端各留一條榫，寬 20 mm、長度等於 C3 的板厚，插進 C3 中間的方孔來定位，不用另外開槽。C2 壓在榫頂上面。下框螺帽放進 C3 六角孔，平邊朝向方柱。',
  'C2 用 M4 盤頭由上往下鎖轉盤下框（對角四孔）。十字方向的 Ø12 是讓套筒從下面伸進去。',
  'C1 用 M4 沉頭鎖轉盤上框（十字四孔）。對角 Ø10 是讓位。C4 限位塊黏在 C2 頂面，擋銷鎖在 C1、距中心 58 mm。',
  'D1 齒輪底板・加長用 C1 的 4 顆 M4 鎖上，可以整組拆下。兩片齒輪底板各 5 mm。D1 才往尾端加長 80 mm（全長 270，後段寬 50），上板不加長。D2 尾桿厚 5 mm，底面貼在 D1 頂面。刻了「接下板」的那一端對準 D1 兩孔（孔距 30 mm），另一端刻「接尾翼」。孔對離前緣 55 與 135 的兩排（距長邊 10）。內框窗是切穿的，不再另割 Ø20。',
  '加長輪轂套上主軸（孔徑請依實測），三片葉片鎖在輪轂圓盤上。導線從 B2 出線孔拉出，標明正負極。',
];

function frame(vb, title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="100%" height="100%">
<title>${esc(title)}</title>
<rect width="100%" height="100%" fill="#f6f3ec"/>
${body}
</svg>`;
}

/** 世界座標（y 向上）畫進 viewBox。proj(x,z) → [svgX, svgY]。 */
function painter(proj, texts) {
  const out = [];
  const P = (x, z) => proj(x, z);
  return {
    raw: s => out.push(s),
    poly(pts, attrs) {
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${P(p[0], p[1]).map(n => n.toFixed(1)).join(' ')}`).join(' ') + 'Z';
      out.push(`<path d="${d}" ${attrs}/>`);
    },
    line(a, b, attrs) {
      const A = P(a[0], a[1]), B = P(b[0], b[1]);
      out.push(`<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" ${attrs}/>`);
    },
    circ(cx, cz, r, attrs) {
      const [x, y] = P(cx, cz);
      out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" ${attrs}/>`);
    },
    text(x, z, str, size, extra = '') {
      const [sx, sy] = P(x, z);
      texts.push(`<text x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" font-size="${size}" font-family="sans-serif" fill="#1d2a33" ${extra}>${esc(str)}</text>`);
    },
    dimH(x1, x2, z, label) {
      this.line([x1, z], [x2, z], 'stroke="#1d2a33" stroke-width="1.2"');
      this.line([x1, z - 8], [x1, z + 8], 'stroke="#1d2a33" stroke-width="1.2"');
      this.line([x2, z - 8], [x2, z + 8], 'stroke="#1d2a33" stroke-width="1.2"');
      this.text((x1 + x2) / 2, z + 6, label, 16, 'text-anchor="middle"');
    },
    dimV(z1, z2, x, label) {
      this.line([x, z1], [x, z2], 'stroke="#1d2a33" stroke-width="1.2"');
      this.line([x - 8, z1], [x + 8, z1], 'stroke="#1d2a33" stroke-width="1.2"');
      this.line([x - 8, z2], [x + 8, z2], 'stroke="#1d2a33" stroke-width="1.2"');
      this.text(x + 8, (z1 + z2) / 2, label, 16, 'dominant-baseline="middle"');
    },
    body: () => out.join(''),
  };
}

function sideProj(spec) {
  // 世界 x,z → 畫面。留白給標註。
  const x0 = -680, x1 = 720, z0 = -120, z1 = 1120;
  const W = x1 - x0, H = z1 - z0;
  const proj = (x, z) => [x - x0, z1 - z];
  return {vb: `${0} ${0} ${W} ${H}`, proj, x0, z1};
}

export function sideView(spec, yaw = 0) {
  const g = sideProj(spec);
  const texts = [];
  const d = painter(g.proj, texts);
  const p = spec.params;
  const envBad = !spec.env.radiusOk || !spec.env.topOk;
  const cyl = envBad ? bad : okc;
  // 圓柱範圍（側視是 1000×1000 的矩形）
  d.poly([[-CYL_R, 0], [CYL_R, 0], [CYL_R, CYL_H], [-CYL_R, CYL_H]], `fill="${cyl}" fill-opacity="0.06" stroke="${cyl}" stroke-width="2" stroke-dasharray="10 6"`);
  d.text(0, CYL_H + 28, envBad ? '超出 Ø100 cm × 高 100 cm' : 'KidWind 圓柱 Ø100 cm × 高 100 cm', 18, 'text-anchor="middle" fill="' + cyl + '"');
  // 地面、大會轉盤示意
  d.line([-CYL_R, 0], [CYL_R, 0], 'stroke="#8a8175" stroke-width="3"');
  d.text(-CYL_R + 8, -18, '轉盤頂面／放置面 z=0', 14, 'fill="#667"');

  const yawC = Math.cos(yaw * Math.PI / 180), yawS = Math.sin(yaw * Math.PI / 180);
  // 側視只畫偏航角在 XZ 的投影：迎風距離乘 cos
  const rx = ROTOR_X * yawC;
  // 底板
  const zB = spec.baseT;
  d.poly([[-p.base / 2, 0], [p.base / 2, 0], [p.base / 2, zB], [-p.base / 2, zB]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.5"');
  // 柱
  d.poly([[-spec.OUT / 2, zB], [spec.OUT / 2, zB], [spec.OUT / 2, spec.colTop], [-spec.OUT / 2, spec.colTop]], 'fill="#d7b98a" stroke="#6a4b2b" stroke-width="1.5"');
  d.poly([[-spec.INN / 2, zB], [spec.INN / 2, zB], [spec.INN / 2, spec.colTop], [-spec.INN / 2, spec.colTop]], 'fill="#f6f3ec" stroke="none"');
  // 隔板
  for (const z of spec.diaZ) d.line([-spec.INN / 2, z], [spec.INN / 2, z], 'stroke="#6a4b2b" stroke-width="3"');
  // 補強（側視看到前後兩片的外廓）
  const go = spec.OUT / 2 + GUSSET_LEG;
  d.poly([[spec.OUT / 2, zB], [go, zB], [spec.OUT / 2, zB + GUSSET_H]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.2" fill-opacity="0.85"');
  d.poly([[-spec.OUT / 2, zB], [-go, zB], [-spec.OUT / 2, zB + GUSSET_H]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.2" fill-opacity="0.85"');
  // 塔頂
  const slab = (x0, x1, z0, z1, fill) => d.poly([[x0 * yawC, z0], [x1 * yawC, z0], [x1 * yawC, z1], [x0 * yawC, z1]], `fill="${fill}" stroke="#6a4b2b" stroke-width="1.2"`);
  if (spec.stack) {
    slab(-65, 65, spec.stack.zL2Bot, spec.stack.zL2Top, '#b9926a');
    slab(-65, 65, spec.stack.zL1Bot, spec.stack.zL1Top, '#c4a574');
    d.poly([[-36, spec.stack.zTurnBot], [36, spec.stack.zTurnBot], [36, spec.stack.zTurnTop], [-36, spec.stack.zTurnTop]], 'fill="#c5ccd3" stroke="#5c6b78" stroke-width="1.2"');
    slab(-65, 65, spec.stack.zUpperBot, spec.stack.zUpperTop, '#d7b98a');
    const zLo = spec.stack.zGearBot, zMid = spec.stack.zLowerTop, zHi = spec.stack.zGearTop;
    slab(GEAR_FRONT_X - GEAR_PLATE.len - GEAR_EXT, GEAR_FRONT_X, zLo, zMid, '#6f8b78');
    slab(GEAR_FRONT_X - GEAR_PLATE.len, GEAR_FRONT_X, zMid, zHi, '#8aa0b2');
    const neckX = GEAR_FRONT_X - GEAR_PLATE.len - 20;
    slab(neckX - BOOM.len, neckX, zMid, zMid + BOOM.thick, '#6a4b2b');
  }
  const gf = GEAR_FRONT_X * yawC;
  d.line([rx, p.hubZ], [gf, p.hubZ], 'stroke="#3e5160" stroke-width="3"');
  d.circ(rx, p.hubZ, 8, 'fill="#2f6f9f"');
  // 葉片圓
  const over = spec.env.tipOver > 0;
  d.circ(rx, p.hubZ, p.blade + HUB_R, `fill="none" stroke="${over ? bad : '#1f7a4d'}" stroke-width="3"`);
  d.line([rx, p.hubZ - (p.blade + HUB_R)], [rx, p.hubZ + (p.blade + HUB_R)], `stroke="${over ? bad : '#1f7a4d'}" stroke-width="2" stroke-dasharray="6 4"`);
  // 尾翼
  const arm = -p.tailArm * yawC;
  const finX = arm, finTop = spec.tailTop, finBot = spec.tailBot;
  d.poly([[finX - p.tailLen / 2 * yawC, finBot], [finX + p.tailLen / 2 * Math.max(yawC, 0.15), finBot], [finX + p.tailLen / 2 * Math.max(yawC, 0.15), finTop], [finX - p.tailLen / 2 * yawC, finTop]], 'fill="#e09a3e" fill-opacity="0.85" stroke="#8a5a12" stroke-width="1.2"');

  // 標註
  d.dimV(0, p.hubZ, 560, `輪轂高 ${fmt(p.hubZ, 0)}`);
  d.dimV(0, spec.env.topZ, 630, `最高 ${fmt(spec.env.topZ, 0)}`);
  d.dimH(0, rx, p.hubZ + (p.blade + HUB_R) + 36, `懸伸 ${fmt(OVERHANG, 1)}`);
  d.dimV(p.hubZ, p.hubZ + p.blade + HUB_R, rx + 36, `葉尖半徑 ${fmt(p.blade + HUB_R, 0)}`);
  d.dimV(spec.T, spec.clearance.tipZ, rx - 50, `葉尖離底板 ${fmt(spec.clearance.abovePlate, 0)}`);
  d.text(rx, -36, over ? `葉尖超出圓柱 ${fmt(spec.env.tipOver, 1)} mm` : `葉尖半徑 ${fmt(spec.env.tipR, 1)}（餘裕 ${fmt(CYL_R - spec.env.tipR, 1)}）`, 16, `text-anchor="middle" fill="${over ? bad : okc}" font-weight="700"`);
  d.text(-520, 180, '風 →', 20, 'fill="#7a1f2b" font-weight="700"');
  d.line([-430, 168], [-250, 168], 'stroke="#7a1f2b" stroke-width="2"');
  // 風從右：在右側畫箭頭指向左（從迎風吹向尾翼）
  if (spec.stack) d.text(70, spec.colTop - 28, '壁板頂端榫插入 C3 方孔，不用另開槽', 15, 'fill="#7a1f2b"');
  d.text(400, p.hubZ + 80, '風從右來', 16, 'fill="#7a1f2b"');
  d.line([520, p.hubZ + 60], [300, p.hubZ + 60], 'stroke="#7a1f2b" stroke-width="2"');

  const title = `側視（風從右來）${Math.abs(yaw) > 0.5 ? '　偏航 ' + fmt(yaw, 0) + '°' : ''}`;
  return frame(`0 0 ${g.vb.split(' ')[2]} ${g.vb.split(' ')[3]}`, title, `${d.body()}<g>${texts.join('')}</g>`);
}

export function frontView(spec) {
  const x0 = -680, x1 = 680, z0 = -80, z1 = 1120;
  const proj = (y, z) => [y - x0, z1 - z];
  const texts = [];
  const d = painter(proj, texts);
  const p = spec.params;
  const over = spec.env.tipOver > 0 || spec.env.topOver > 0;
  const cyl = over ? bad : okc;
  d.poly([[-CYL_R, 0], [CYL_R, 0], [CYL_R, CYL_H], [-CYL_R, CYL_H]], `fill="${cyl}" fill-opacity="0.06" stroke="${cyl}" stroke-width="2" stroke-dasharray="10 6"`);
  const zB = spec.baseT;
  d.poly([[-p.base / 2, 0], [p.base / 2, 0], [p.base / 2, zB], [-p.base / 2, zB]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.5"');
  d.poly([[-spec.OUT / 2, zB], [spec.OUT / 2, zB], [spec.OUT / 2, spec.colTop], [-spec.OUT / 2, spec.colTop]], 'fill="#d7b98a" stroke="#6a4b2b" stroke-width="1.5"');
  d.poly([[-65, spec.stack.zL2Bot], [65, spec.stack.zL2Bot], [65, spec.stack.zGearTop], [-65, spec.stack.zGearTop]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.2" fill-opacity="0.9"');
  // 左右補強
  d.poly([[-spec.OUT / 2, zB], [-spec.OUT / 2 - GUSSET_LEG, zB], [-spec.OUT / 2, zB + GUSSET_H]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.2"');
  d.poly([[spec.OUT / 2, zB], [spec.OUT / 2 + GUSSET_LEG, zB], [spec.OUT / 2, zB + GUSSET_H]], 'fill="#c4a574" stroke="#6a4b2b" stroke-width="1.2"');
  d.circ(0, p.hubZ, p.blade + HUB_R, `fill="none" stroke="${spec.env.tipOver > 0 ? bad : '#1f7a4d'}" stroke-width="3"`);
  d.circ(0, p.hubZ, HUB_R, 'fill="#2f6f9f" stroke="#1d4e73" stroke-width="1.5"');
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + k * 2 * Math.PI / 3;
    const R = p.blade + HUB_R;
    d.line([Math.cos(a) * HUB_R, p.hubZ + Math.sin(a) * HUB_R], [Math.cos(a) * R, p.hubZ + Math.sin(a) * R], 'stroke="#1f7a4d" stroke-width="8" stroke-linecap="round"');
  }
  d.dimH(-p.base / 2, p.base / 2, -40, `A1 ${fmt(p.base, 0)}`);
  d.dimV(0, spec.env.topZ, CYL_R + 40, `最高 ${fmt(spec.env.topZ, 0)}`);
  d.dimH(0, p.blade + HUB_R, p.hubZ + 24, `R ${fmt(p.blade + HUB_R, 0)}`);
  d.text(0, CYL_H + 36, '正視（從迎風側看風輪）', 18, 'text-anchor="middle"');
  if (spec.stack) d.text(160, spec.colTop, '頂端四榫插入 C3 方孔', 14, 'fill="#7a1f2b"');
  const W = x1 - x0, H = z1 - z0;
  return frame(`0 0 ${W} ${H}`, '正視', `${d.body()}<g>${texts.join('')}</g>`);
}

export function topView(spec, yaw = 0) {
  const S = 620;
  const proj = (x, y) => [x + S, S - y];
  const texts = [];
  const d = painter(proj, texts);
  const p = spec.params;
  const yr = yaw * Math.PI / 180;
  const rot = (x, y) => [x * Math.cos(yr) - y * Math.sin(yr), x * Math.sin(yr) + y * Math.cos(yr)];
  const radiusBad = spec.env.tipOver > 0 || spec.env.tailOver > 0 || spec.env.baseOver > 0;
  d.circ(0, 0, CYL_R, `fill="${radiusBad ? bad : okc}" fill-opacity="0.05" stroke="${radiusBad ? bad : okc}" stroke-width="2" stroke-dasharray="8 5"`);
  // 允許偏航扇形（尾翼那側，以對風為 0）
  // 允許範圍：對風（+X，畫面右側）左右各 170°。紅弧是順風側轉不過去的約 20°。
  const a0 = -YAW_LIMIT * Math.PI / 180, a1 = YAW_LIMIT * Math.PI / 180;
  const arc = [[0, 0]];
  for (let i = 0; i <= 64; i++) {
    const a = a0 + (a1 - a0) * i / 64;
    arc.push([Math.cos(a) * (CYL_R - 8), Math.sin(a) * (CYL_R - 8)]);
  }
  d.poly(arc, 'fill="#1b7f4a" fill-opacity="0.08" stroke="#1b7f4a" stroke-width="1.5"');
  d.text(CYL_R - 180, 36, `可偏航 ±${YAW_LIMIT}°`, 16, 'fill="#1b7f4a"');
  const gap0 = YAW_LIMIT * Math.PI / 180, gap1 = (360 - YAW_LIMIT) * Math.PI / 180;
  d.raw(`<path d="M${proj(Math.cos(gap0) * CYL_R, Math.sin(gap0) * CYL_R).join(' ')} A${CYL_R} ${CYL_R} 0 0 0 ${proj(Math.cos(gap1) * CYL_R, Math.sin(gap1) * CYL_R).join(' ')}" fill="${bad}" fill-opacity="0.18" stroke="${bad}" stroke-width="3"/>`);

  // 底板（不轉）。外框、圓角窗和雷切、3D 同一條折線。
  const baseFeat = baseFeatures(spec);
  d.poly(baseFeat.outline, 'fill="#c4a574" fill-opacity="0.55" stroke="#6a4b2b" stroke-width="1.5"');
  for (const w of baseFeat.windows) d.poly(w, 'fill="#f7f4ee" stroke="#6a4b2b" stroke-width="1.2"');
  for (const e of baseFeat.bags) d.poly([[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [e.x, e.y + e.h]], 'fill="none" stroke="#1d4e89" stroke-width="1" stroke-dasharray="4 3"');
  d.poly([[-spec.OUT / 2, -spec.OUT / 2], [spec.OUT / 2, -spec.OUT / 2], [spec.OUT / 2, spec.OUT / 2], [-spec.OUT / 2, spec.OUT / 2]], 'fill="#8d6a3f" stroke="#4a3420" stroke-width="1.5"');
  // 轉盤菱形（轉 45°）
  const t = TURN.size / 2;
  d.poly([[0, t], [t, 0], [0, -t], [-t, 0]], 'fill="none" stroke="#5c6b78" stroke-width="1.5"');

  const deck = [[65, 65], [65, -65], [-65, -65], [-65, 65]].map(([x, y]) => rot(x, y));
  d.poly(deck, 'fill="#d7b98a" fill-opacity="0.9" stroke="#6a4b2b" stroke-width="1.2"');
  const half = p.gearWid / 2;
  const front = GEAR_FRONT_X;
  const neck = GEAR_PLATE.len + 20;
  const full = GEAR_PLATE.len + GEAR_EXT;
  const lower = [[front, half], [front, -half], [front - neck, -half], [front - neck, -25], [front - full, -25], [front - full, 25], [front - neck, 25], [front - neck, half]].map(([x, y]) => rot(x, y));
  const upper = [[front, half], [front, -half], [front - GEAR_PLATE.len, -half], [front - GEAR_PLATE.len, half]].map(([x, y]) => rot(x, y));
  d.poly(lower, 'fill="#6f8b78" fill-opacity="0.9" stroke="#2f4a3c" stroke-width="1.2"');
  d.poly(upper, 'fill="#8aa0b2" fill-opacity="0.75" stroke="#3e5160" stroke-width="1.2"');
  // 建議穿線
  const yawP = rot(0, 0);
  d.circ(yawP[0], yawP[1], 10, 'fill="none" stroke="#1d4e89" stroke-width="1.5" stroke-dasharray="3 2"');

  const c = rot(ROTOR_X, 0);
  const dir = rot(0, 1); // 葉片在俯視是一條垂直於懸伸的線
  const R = p.blade + HUB_R;
  const t1 = [c[0] + dir[0] * R, c[1] + dir[1] * R];
  const t2 = [c[0] - dir[0] * R, c[1] - dir[1] * R];
  d.line(t1, t2, `stroke="${spec.env.tipOver > 0 ? bad : '#1f7a4d'}" stroke-width="6" stroke-linecap="round"`);
  d.circ(c[0], c[1], HUB_R, 'fill="#2f6f9f" stroke="#1d4e73"');
  // 葉尖圓（任何偏航的最大半徑）
  d.circ(0, 0, spec.env.tipR, `fill="none" stroke="${spec.env.tipOver > 0 ? bad : '#1f7a4d'}" stroke-width="1.4" stroke-dasharray="4 4"`);

  const finC = rot(-p.tailArm, 0);
  const finDir = rot(-1, 0);
  const finN = rot(0, 1);
  const fl = p.tailLen / 2, fw = 16;
  const fin = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [finC[0] + finDir[0] * fl * a + finN[0] * fw * b, finC[1] + finDir[1] * fl * a + finN[1] * fw * b]);
  d.poly(fin, `fill="${spec.env.tailOver > 0 ? bad : '#e09a3e'}" fill-opacity="0.9" stroke="#8a5a12" stroke-width="1.2"`);
  d.line(rot(-20, 0), finC, 'stroke="#6a4b2b" stroke-width="3"');

  d.text(0, CYL_R + 36, `俯視　葉尖最大半徑 ${fmt(spec.env.tipR, 1)}　尾翼 ${fmt(spec.env.tailR, 0)}　底座角 ${fmt(spec.env.baseR, 0)}`, 16, 'text-anchor="middle"');
  d.text(0, -CYL_R - 28, spec.env.tipOver > 0 ? `葉尖超出 ${fmt(spec.env.tipOver, 1)} mm` : `葉尖餘裕 ${fmt(-spec.env.tipOver, 1)} mm`, 16, `text-anchor="middle" fill="${spec.env.tipOver > 0 ? bad : okc}" font-weight="700"`);
  return frame(`0 0 ${S * 2} ${S * 2}`, '俯視', `${d.body()}<g>${texts.join('')}</g>`);
}

export function sfChart(spec) {
  const W = 640, H = 320, L = 54, R = 16, T = 16, B = 36;
  const xs = [], s0 = [], s1 = [];
  for (let v = 1; v <= 5.001; v += 0.1) {
    xs.push(v); s0.push(spec.sfAt(v, 0)); s1.push(spec.sfAt(v, 1));
  }
  const ymax = 10;
  const X = v => L + (v - 1) / 4 * (W - L - R);
  const Y = s => T + (1 - s / ymax) * (H - T - B);
  const path = arr => arr.map((s, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(Math.min(s, ymax)).toFixed(1)}`).join(' ');
  const y15 = Y(1.5);
  const ticks = [];
  for (let s = 0; s <= ymax; s += ymax > 16 ? 4 : 2) {
    ticks.push(`<line x1="${L}" y1="${Y(s).toFixed(1)}" x2="${W - R}" y2="${Y(s).toFixed(1)}" stroke="#e4ddd2"/>`);
    ticks.push(`<text x="${L - 6}" y="${(Y(s) + 4).toFixed(1)}" font-size="11" text-anchor="end" fill="#667" font-family="sans-serif">${s.toFixed(0)}</text>`);
  }
  const marks = [2, 3, 4].map(v => {
    const s = spec.sf[v].SF0;
    const col = s >= 1.5 ? okc : bad;
    return `<circle cx="${X(v).toFixed(1)}" cy="${Y(s).toFixed(1)}" r="4.5" fill="${col}"/><text x="${X(v).toFixed(1)}" y="${(Y(s) - 8).toFixed(1)}" font-size="12" text-anchor="middle" fill="${col}" font-family="sans-serif" font-weight="700">${s.toFixed(2)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%">
<title>安全係數對風速</title>
<rect width="100%" height="100%" fill="#f6f3ec"/>
${ticks.join('')}
<line x1="${L}" y1="${y15.toFixed(1)}" x2="${W - R}" y2="${y15.toFixed(1)}" stroke="${bad}" stroke-dasharray="5 4" stroke-width="1.4"/>
<text x="${W - R}" y="${(y15 - 4).toFixed(1)}" font-size="11" text-anchor="end" fill="${bad}" font-family="sans-serif">1.5 門檻</text>
<path d="${path(s1)}" fill="none" stroke="#8aa0b2" stroke-width="2" stroke-dasharray="5 3"/>
<path d="${path(s0)}" fill="none" stroke="#7a1f2b" stroke-width="2.4"/>
${marks}
<text x="${(L + W) / 2}" y="${H - 8}" font-size="12" text-anchor="middle" fill="#1d2a33" font-family="sans-serif">風速（m/s）</text>
<text x="14" y="${H / 2}" font-size="12" fill="#1d2a33" font-family="sans-serif" transform="rotate(-90 14 ${H / 2})">安全係數</text>
<text x="${L}" y="14" font-size="12" fill="#7a1f2b" font-family="sans-serif">實線：不加重</text>
<text x="${L + 130}" y="14" font-size="12" fill="#5c6b78" font-family="sans-serif">虛線：+1 kg 沙袋</text>
</svg>`;
}

export function explodeView(spec) {
  // 簡化側視，零件沿高度拆開，右側編號。
  const p = spec.params;
  const gap = 70;
  let z = 28;
  const blocks = [];
  const add = (h, draw, label) => { blocks.push({z, h, draw, label}); z += h + gap; };
  add(spec.baseT, (d, z0) => d.poly([[-p.base / 2, z0], [p.base / 2, z0], [p.base / 2, z0 + spec.baseT], [-p.base / 2, z0 + spec.baseT]], 'fill="#c4a574" stroke="#6a4b2b"'), 'A1 底板');
  add(GUSSET_H, (d, z0) => {
    d.poly([[-spec.OUT / 2, z0], [spec.OUT / 2, z0], [spec.OUT / 2, z0 + 20], [-spec.OUT / 2, z0 + 20]], 'fill="#d7b98a" stroke="#6a4b2b"');
    d.poly([[spec.OUT / 2, z0], [spec.OUT / 2 + 70, z0], [spec.OUT / 2, z0 + GUSSET_H]], 'fill="#c4a574" stroke="#6a4b2b"');
    d.poly([[-spec.OUT / 2, z0], [-spec.OUT / 2 - 70, z0], [-spec.OUT / 2, z0 + GUSSET_H]], 'fill="#c4a574" stroke="#6a4b2b"');
  }, 'A2 補強與柱');
  add(36, (d, z0) => {
    d.poly([[-spec.INN / 2, z0], [spec.INN / 2, z0], [spec.INN / 2, z0 + 8], [-spec.INN / 2, z0 + 8]], 'fill="#8d6a3f" stroke="#4a3420"');
    d.poly([[-spec.INN / 2, z0 + 28], [spec.INN / 2, z0 + 28], [spec.INN / 2, z0 + 36], [-spec.INN / 2, z0 + 36]], 'fill="#8d6a3f" stroke="#4a3420"');
  }, 'B4 上下隔板（中間中空）');
  add(spec.T, (d, z0) => d.poly([[-90, z0], [100, z0], [100, z0 + spec.T], [-90, z0 + spec.T]], 'fill="#b9926a" stroke="#6a4b2b"'), 'C2 轉盤下板');
  add(TURN.thick, (d, z0) => d.poly([[-36, z0], [36, z0], [36, z0 + TURN.thick], [-36, z0 + TURN.thick]], 'fill="#c5ccd3" stroke="#5c6b78"'), '5 轉盤（轉 45°，夾在兩層中間）');
  add(spec.T + 14, (d, z0) => {
    d.poly([[-90, z0], [100, z0], [100, z0 + spec.T], [-90, z0 + spec.T]], 'fill="#c4a574" stroke="#6a4b2b"');
    d.poly([[-90, z0 + spec.T], [100, z0 + spec.T], [100, z0 + spec.T + 10], [-90, z0 + spec.T + 10]], 'fill="#8aa0b2" stroke="#3e5160"');
  }, 'C1 與齒輪組');
  add(30, (d, z0) => {
    d.circ(90, z0 + 15, 14, 'fill="#2f6f9f"');
    d.line([40, z0 + 15], [90, z0 + 15], 'stroke="#2f6f9f" stroke-width="4"');
    d.line([-160, z0 + 8], [-20, z0 + 8], 'stroke="#6a4b2b" stroke-width="4"');
    d.poly([[-220, z0], [-140, z0], [-140, z0 + 28], [-220, z0 + 28]], 'fill="#e09a3e" stroke="#8a5a12"');
  }, '輪轂、D2 尾桿、尾翼');
  const zMax = z + 36;
  const proj = (x, zz) => [x + 360, zMax - zz];
  const texts = [];
  const d = painter(proj, texts);
  for (const b of blocks) {
    b.draw(d, b.z);
    d.text(200, b.z + b.h / 2, b.label, 16, 'dominant-baseline="middle"');
  }
  d.text(0, zMax - 16, '爆炸圖（由下往上組）', 18, 'text-anchor="middle"');
  return frame(`0 0 720 ${zMax}`, '爆炸圖', `${d.body()}<g>${texts.join('')}</g>`);
}

/** 壁板底部出線孔放大圖。1 單位 = 1 mm，給人看位置，不是雷切檔。 */
export function wireZoneSvg(spec) {
  const w = spec.wire;
  const T = spec.T;
  const gus = gussetPoly(spec);
  const clearY = Math.min(...gus.filter(p => Math.abs(p[0]) < 0.05 && p[1] > 0).map(p => p[1]));
  const collarTop = spec.baseT + T;
  const gussetHalf = T / 2;
  const slotHalf = spec.params.slotFit / 2;
  const notchX = spec.OUT / 2 - T;
  const xLo = -6, xHi = 24, yLo = 3, yHi = 36;
  const diaBot = spec.diaZ[0] - spec.T / 2;
  const padL = 12, padR = 4, padT = 8, padB = 26;
  const font = 2.15;
  const textW = s => {
    let w = 0;
    for (const ch of s) w += ch.charCodeAt(0) < 128 ? font * 0.56 : font;
    return w;
  };
  const X = x => padL + (x - xLo);
  const Y = y => padT + (yHi - y);
  const n = v => (Math.round(v * 100) / 100).toString();
  const path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(2)} ${Y(p[1]).toFixed(2)}`).join(' ') + 'Z';
  const outline = wallOutline(spec);
  const hole = [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.y1], [w.x0, w.y1]];
  const band = (x0, y0, x1, y1) => path([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const legend = [
    `出線孔 ${n(w.w)}×${n(w.h)} mm，中線右側 ${n(w.x0)}–${n(w.x1)} mm`,
    `離 A1 底板頂面 ${n(w.y0 - spec.baseT)}–${n(w.y1 - spec.baseT)} mm，下緣比 A3 高 ${n(w.y0 - collarTop)} mm`,
    `指接缺口在 ${n(notchX)} mm，孔緣留 ${n(notchX - w.x1)} mm 木料`,
    `插槽邊在 ±${n(slotHalf)} mm，孔離槽邊 ${n(w.x0 - slotHalf)} mm；A2 板面在 ±${n(T / 2)} mm，孔離板面 ${n(w.x0 - T / 2)} mm`,
    `B4 底緣離 A1 底板頂面 ${n(spec.diaZ[0] - spec.T / 2 - spec.baseT)} mm，孔上緣離它 ${n(spec.diaZ[0] - spec.T / 2 - w.y1)} mm`,
    `扣掉 A2 和 A3 之後，留下 ${n(w.w)}×${n(w.h)} mm 的完整開口`,
  ];
  const W = Math.max(padL + (xHi - xLo) + padR, padL + Math.max(...legend.map(textW)) + 3);
  const H = padT + (yHi - yLo) + padB;
  const lines = legend.map((s, i) => `<text x="${padL}" y="${(padT + (yHi - yLo) + 4 + i * 3.3).toFixed(2)}" font-size="2.15" font-family="sans-serif" fill="#1d2a33">${esc(s)}</text>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">
<title>B2 出線孔（含 A2 與 A3 的位置）</title>
<desc>放大看 B2 出線孔、A2 與 A3。1 單位 = 1 mm。這張是位置說明，不是雷切檔。橘色是組裝後 A2 蓋住的範圍，綠色是 A3 蓋住的範圍，都不是這片壁板的切割線。</desc>
<rect width="100%" height="100%" fill="#f6f3ec"/>
<g fill="#e4cfae" stroke="#6a4b2b" stroke-width="0.35" fill-rule="evenodd">
<path d="${path(outline)} ${path(hole)}"/>
</g>
<path d="${band(xLo, spec.baseT, notchX, collarTop)}" fill="#1f8a70" fill-opacity="0.28" stroke="#0f6e58" stroke-width="0.25"/>
<path d="${band(-gussetHalf, spec.baseT + clearY, gussetHalf, yHi)}" fill="#e07a2f" fill-opacity="0.42" stroke="#a65312" stroke-width="0.25"/>
<path d="${band(-slotHalf, yLo, slotHalf, spec.baseT)}" fill="none" stroke="#a65312" stroke-width="0.2" stroke-dasharray="0.8 0.5"/>
<path d="${path(hole)}" fill="none" stroke="#b42318" stroke-width="0.45"/>
<line x1="${X(xLo).toFixed(2)}" y1="${Y(diaBot).toFixed(2)}" x2="${X(xHi).toFixed(2)}" y2="${Y(diaBot).toFixed(2)}" stroke="#3e5160" stroke-width="0.25" stroke-dasharray="1.1 0.6"/>
<text x="${X(xHi).toFixed(2)}" y="${(Y(diaBot) - 0.7).toFixed(2)}" font-size="1.7" font-family="sans-serif" fill="#3e5160" text-anchor="end">B4 底緣</text>
<line x1="${X(0).toFixed(2)}" y1="${Y(yHi).toFixed(2)}" x2="${X(0).toFixed(2)}" y2="${Y(yLo).toFixed(2)}" stroke="#7a1f2b" stroke-width="0.15" stroke-dasharray="0.7 0.45"/>
<line x1="${X(notchX).toFixed(2)}" y1="${Y(spec.baseT).toFixed(2)}" x2="${X(notchX).toFixed(2)}" y2="${Y(yHi).toFixed(2)}" stroke="#3e5160" stroke-width="0.15" stroke-dasharray="0.7 0.45"/>
<text x="${X(w.x0 + w.w / 2).toFixed(2)}" y="${Y((w.y0 + w.y1) / 2).toFixed(2)}" font-size="2.2" font-family="sans-serif" fill="#7a1f2b" text-anchor="middle">出線孔</text>
<text x="${X(-gussetHalf - 0.4).toFixed(2)}" y="${Y(yHi - 1.2).toFixed(2)}" font-size="1.8" font-family="sans-serif" fill="#a65312" text-anchor="end">A2</text>
<text x="${X(xLo + 0.6).toFixed(2)}" y="${Y((spec.baseT + collarTop) / 2).toFixed(2)}" font-size="1.8" font-family="sans-serif" fill="#0f6e58">A3</text>
<text x="${(padL + (xHi - xLo) / 2).toFixed(2)}" y="5.2" font-size="2.6" font-family="sans-serif" fill="#1d2a33" text-anchor="middle">B2 出線孔（含 A2、A3）</text>
${lines}
</svg>`;
}

/** L2 六角孔放大圖。1 單位 = 1 mm，給人看尺寸，不是雷切檔。 */
export function l2ZoneSvg(spec) {
  const l2 = laserParts(spec).find(p => p.id === 'l2');
  const socket = l2.holes[0];
  const nuts = l2.holes.slice(1);
  const distSeg = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l2s = dx * dx + dy * dy;
    let t = l2s < 1e-12 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2s;
    t = Math.max(0, Math.min(1, t));
    const qx = ax + t * dx, qy = ay + t * dy;
    return {d: Math.hypot(px - qx, py - qy), x: qx, y: qy};
  };
  const pair = (a, b) => {
    let best = {d: Infinity};
    for (const p of a) for (let i = 0; i < b.length; i++) {
      const q = b[i], r = b[(i + 1) % b.length];
      const hit = distSeg(p[0], p[1], q[0], q[1], r[0], r[1]);
      if (hit.d < best.d) best = {d: hit.d, x0: p[0], y0: p[1], x1: hit.x, y1: hit.y};
    }
    for (const p of b) for (let i = 0; i < a.length; i++) {
      const q = a[i], r = a[(i + 1) % a.length];
      const hit = distSeg(p[0], p[1], q[0], q[1], r[0], r[1]);
      if (hit.d < best.d) best = {d: hit.d, x0: hit.x, y0: hit.y, x1: p[0], y1: p[1]};
    }
    return best;
  };
  const center = poly => {
    let x = 0, y = 0;
    for (const p of poly) { x += p[0]; y += p[1]; }
    return [x / poly.length, y / poly.length];
  };
  const span = (poly, ux, uy) => {
    let lo = Infinity, hi = -Infinity, plo = null, phi = null;
    for (const p of poly) {
      const t = p[0] * ux + p[1] * uy;
      if (t < lo) { lo = t; plo = p; }
      if (t > hi) { hi = t; phi = p; }
    }
    return {d: hi - lo, lo: plo, hi: phi};
  };
  const nutInfo = nuts.map(poly => {
    const [cx, cy] = center(poly);
    const len = Math.hypot(cx, cy) || 1;
    const flat = span(poly, -cx / len, -cy / len);
    const edges = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      edges.push({mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2});
    }
    edges.sort((p, q) => Math.hypot(p.mx, p.my) - Math.hypot(q.mx, q.my));
    let corner = 0;
    for (let i = 0; i < poly.length; i++) for (let j = i + 1; j < poly.length; j++) {
      corner = Math.max(corner, Math.hypot(poly[i][0] - poly[j][0], poly[i][1] - poly[j][1]));
    }
    return {poly, cx, cy, flat, corner, flatIn: edges[0], flatOut: edges[edges.length - 1]};
  });
  const af = Math.min(...nutInfo.map(n => n.flat.d));
  const corner = Math.min(...nutInfo.map(n => n.corner));
  const toSocket = nuts.map(n => pair(n, socket)).reduce((a, b) => a.d < b.d ? a : b);
  const toEdge = nuts.map(n => pair(n, l2.outline)).reduce((a, b) => a.d < b.d ? a : b);
  let between = {d: Infinity};
  for (let i = 0; i < nuts.length; i++) for (let j = i + 1; j < nuts.length; j++) {
    const hit = pair(nuts[i], nuts[j]);
    if (hit.d < between.d) between = hit;
  }
  const shown = nutInfo.find(n => n.cx > 0 && n.cy > 0) || nutInfo[0];
  const xLo = -78, xHi = 78, yLo = -78, yHi = 78;
  const padL = 8, padT = 8, padB = 24, font = 2.3;
  const textW = s => {
    let w = 0;
    for (const ch of s) w += ch.charCodeAt(0) < 128 ? font * 0.56 : font;
    return w;
  };
  const X = x => padL + (x - xLo);
  const Y = y => padT + (yHi - y);
  const n = v => (Math.round(v * 100) / 100).toFixed(2);
  const path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(2)} ${Y(p[1]).toFixed(2)}`).join(' ') + 'Z';
  const legend = [
    `對邊 ${n(af)} mm，對角 ${n(corner)} mm，平邊朝柱`,
    `到八角方孔最薄木料 ${n(toSocket.d)} mm`,
    `到板邊最薄木料 ${n(toEdge.d)} mm`,
    `相鄰兩孔之間木料 ${n(between.d)} mm`,
  ];
  const W = Math.max(padL + (xHi - xLo) + 6, padL + Math.max(...legend.map(textW)) + 4);
  const H = padT + (yHi - yLo) + padB;
  const lines = legend.map((s, i) => `<text x="${padL}" y="${(padT + (yHi - yLo) + 4.2 + i * 3.6).toFixed(2)}" font-size="${font}" font-family="sans-serif" fill="#1d2a33">${esc(s)}</text>`).join('');
  const dim = (a, b, label) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    return `<line x1="${X(a[0]).toFixed(2)}" y1="${Y(a[1]).toFixed(2)}" x2="${X(b[0]).toFixed(2)}" y2="${Y(b[1]).toFixed(2)}" stroke="#1d2a33" stroke-width="0.2"/>
<text x="${X(mx).toFixed(2)}" y="${(Y(my) - 0.8).toFixed(2)}" font-size="2.1" font-family="sans-serif" fill="#1d2a33" text-anchor="middle">${esc(label)}</text>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">
<title>C3 柱頂板六角孔</title>
<desc>放大看 C3 的四個 M4 螺帽孔。1 單位 = 1 mm。這張是尺寸說明，不是雷切檔。平邊朝柱。</desc>
<rect width="100%" height="100%" fill="#f6f3ec"/>
<g fill="#e4cfae" stroke="#6a4b2b" stroke-width="0.35" fill-rule="evenodd">
<path d="${path(l2.outline)} ${nuts.map(path).join(' ')} ${path(socket)}"/>
</g>
<path d="${path(socket)}" fill="none" stroke="#b42318" stroke-width="0.35"/>
${nuts.map(path).map(d => `<path d="${d}" fill="none" stroke="#b42318" stroke-width="0.4"/>`).join('')}
<line x1="${X(shown.flatIn.mx).toFixed(2)}" y1="${Y(shown.flatIn.my).toFixed(2)}" x2="${X(shown.flatOut.mx).toFixed(2)}" y2="${Y(shown.flatOut.my).toFixed(2)}" stroke="#1d2a33" stroke-width="0.2"/>
<text x="${X(shown.flatOut.mx + shown.cx / (Math.hypot(shown.cx, shown.cy) || 1) * 9).toFixed(2)}" y="${Y(shown.flatOut.my + shown.cy / (Math.hypot(shown.cx, shown.cy) || 1) * 9).toFixed(2)}" font-size="2.1" font-family="sans-serif" fill="#1d2a33" text-anchor="middle">對邊 ${n(shown.flat.d)}</text>
${dim([toSocket.x0, toSocket.y0], [toSocket.x1, toSocket.y1], n(toSocket.d))}
${dim([toEdge.x0, toEdge.y0], [toEdge.x1, toEdge.y1], n(toEdge.d))}
${dim([between.x0, between.y0], [between.x1, between.y1], n(between.d))}
<text x="${(padL + (xHi - xLo) / 2).toFixed(2)}" y="5.4" font-size="3" font-family="sans-serif" fill="#1d2a33" text-anchor="middle">C3 柱頂板　M4 螺帽孔</text>
${lines}
</svg>`;
}
