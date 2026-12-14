// 風力發電底座支架設計器 v1.2.14 — 幾何與力學（瀏覽器與 Node 共用）
// 計算方法沿用方案 D 的 calcD.py：夾板體積 × 密度、推力 Ct=0.8、傾倒力矩、懸臂撓度。
// 座標：+X 迎風（風輪）、−X 順風（尾翼）、Z 向上、Y 向右。單位 mm、g、N。

export const VERSION = '1.2.14';

export const HUB_R = 35;
export const GEAR_FRONT_X = 95;          // 齒輪底板前緣（迎風）。偏航軸在 D1 本地 x = 95
// v1.2.14：轉動面改由葉片壓模設計器 v1.6.0 的一體輪轂推算，不再用舊的 75 mm 加長輪轂。
export const FRAME_FROM_FRONT = 0;       // 齒輪組前框離 D1 前緣（往尾端為正）。待實量，暫抓 0
export const SHAFT_OUT = 37.5;           // 主軸伸出前框（原 100 mm 六角棒）
export const ROTOR_SHIFT = 25;           // 葉片往前移：主軸加長 25（125 mm）或一體輪轂加長量 27→52，兩者擇一
export const HUB_INSERT = 25;            // 一體輪轂六角盲孔深，主軸插到底
export const HUB_EXT = 27;               // 一體輪轂加長量（葉片設計器預設）
export const HUB_ROD_BACK = 12 + HUB_EXT; // 連接棒後面（葉片貼這面）離輪轂後端
export const HUB_LEN = HUB_INSERT + HUB_EXT; // 一體輪轂總長 52
export const HUB_DISC_R = 30;            // 一體輪轂圓盤 Ø60
export const ROTOR_AHEAD = SHAFT_OUT - FRAME_FROM_FRONT - HUB_INSERT + HUB_ROD_BACK + ROTOR_SHIFT; // 轉動面在 D1 前緣前方
export const FRAME_AHEAD = -FRAME_FROM_FRONT; // 前框在 D1 前緣前方（負值＝在後方）
export const OVERHANG = GEAR_FRONT_X + ROTOR_AHEAD; // 轉動面到偏航軸
export const ROTOR_X = OVERHANG;         // 轉動面 x
export const SHAFT_25 = 70;             // 主軸中心在齒輪上板頂面往上
export const SHAFT_30 = 75;
export const TURN = {size: 71, thick: 8.8, bore: 35.5, holeD: 4.1, boltR: 41};
// 齒輪底板：PDF 側視以 50 mm 框當比例尺，板長 189.4 mm，取 190。
// 厚度已實測：兩片各 5 mm，總厚 10 mm。下板才往尾端加長，上板不加長。
// 寬度側視看不到。80 齒外徑 82，兩排 M4 需要左右邊，取 100（寬度仍待確認）。
export const GEAR_LAYERS = 2;
export const GEAR_PLATE = {len: 190, wid: 100, thick: 5};
// 兩排各 6 孔，對準 PDF 上框 1（兩處）、框 2、框 3、發電機兩處。y=±38 離板邊 12 mm。
// 轉盤維持 45°：全長板不會破邊，但 0° 的對角螺帽會貼到方柱角。
export const TURN_DEG = 45;
export const GEAR_OD_80 = 82;            // 80 齒外徑，半徑 41，齒頂 = 輪轂高 + 41
export const GUSSET_LEG = 110;
export const GUSSET_H = 115;
export const GUSSET_TENON = 40;
export const GUSSET_FOOT_H = 40;
export const GUSSET_POST_W = 20;
export const COLLAR = 70;
export const COL_TENON_W = 20;
/** A1 外框圓角、外框寬、十字全寬、象限窗圓角。邊長 400–600 時這四個數固定。 */
export const BASE_CORNER_R = 10;
export const BASE_FRAME = 30;
export const BASE_CROSS = 80;
export const BASE_WINDOW_R = 25;
export const BASE_RIB = 20;
export const BASE_TRUSS_R = 8;
export const DIA_TENON_W = 10;
export const DIA_HOLE = 20;
export const WIRE = {h: 20};
// 出線孔不開在正中間。內緣離插槽邊、也離補強板面至少 3 mm，外緣離指接缺口 3 mm。
// 下緣比套框頂面再高 1 mm。上緣維持離底板頂面 22 mm：再抬到 28 mm 會進入下方隔板。
export const WIRE_WOOD = 3;
export const WIRE_ABOVE_COLLAR = 1;
export const TOP_HOLE = 34;
export const BOOM = {len: 342.5, wid: 30, thick: 5}; // 比 350 短 7.5，尾翼中心仍離偏航軸 360
export const DECK = 130;                 // 轉盤上下木板邊長
export const GEAR_EXT = 80;              // 下板往後加長
export const GEAR_HOLE_XS = [15, 55, 95, 135, 175]; // 待確認
export const STUD_XS = [55, 135];        // 上層板螺柱對這兩站
export const HEX_CORNER = 7;             // 主軸六角對角
export const NUT_AF = 7.6;               // M4 螺帽對邊 7.0，實切 7.2 太緊，改開 7.6
export const M4_NUT_H = 3.2;             // M4 螺帽高度
export const FRAME_STEEL = 0.8;          // 轉盤上框鋼板厚，估計值
export const WOOD_HEAD = 1.9;            // 木螺絲頭厚，估計值，要放進上下框空隙
export const WOOD_LEN = 6;               // 3.5×6，長度從頭部底面到尖端
export const BOLT_LOWER = 14;            // 下框 M4×14。C3 六角槽是切穿的，螺帽會往下掉，12 mm 不夠。
export const BOLT_UPPER = 12;            // C1 與轉盤上框，由下往上
export const BOLT_D1 = 18;               // D1 紅孔鎖到 C1 四角
export const BOLT_GEAR = 16;             // D1 綠孔鎖到齒輪上板
export const BOLT_GEN = 12;              // 發電機 M4×12
export const GEN_QTY = 4;                // 發電機兩處、兩側各一
export const LOCK_DIA = 5.2;             // 四角定位孔，C1、C2、C3 對齊
export const LOCK_C = 55;                // 孔心，離 130 板邊 10 mm
export const BOLT_LOCK = 40;             // 不需轉動時，M5×40 從 C3 底下往上鎖
export const SOCKET_CHAMFER = 12;        // L2 方孔四角倒角。加大後螺帽孔旁的木料較厚，直邊仍蓋得住頂端榫
export const BEND_ROOT = 10;
export const BEND_TIP = 40;
export const TE_AT_380 = 48.2;           // 葉長 380 時後緣最大後伸
export const CT = 0.8;
export const RHO_AIR = 1.2;
export const E_MPA = 6000;
export const GLUE_G = 15;
export const UPPER_25 = 661;             // 上半部＋轉盤下板（calcD：631+30）
export const UPPER_30 = 666;             // 30 倍齒輪組重 5 g
export const CYL_R = 500;
export const CYL_H = 1000;
export const REF_BLADE = 380;

export const DEFAULTS = {
  thickness: 5,
  slotFit: 5.2,
  tube: 50,
  diaphragms: 2,
  base: 440,
  baseT: 7,
  blade: 415,
  gear: '25',
  tailLen: 220,
  tailH: 125,
  tailThick: 5,
  tailArm: 360,
  density: 0.65,
  hubZ: 507,
  shaftD: 7,
  yawType: 'turntable',
  baseWin: 'square',
  deckT: 7,
  shaftAbove: 500,
  gearWid: 100,
  gearPlateT: 5,
  gearEdge: 10,
  gearHoleD: 5,
  gearInnerL: 180,
  gearInnerW: 60,
  sheet7W: 900,
  sheet7H: 450,
  sheet5W: 600,
  sheet5H: 450,
};

export const LIMITS = {
  thickness: [3, 8],
  slotFit: [3.2, 9],
  tube: [40, 80],
  diaphragms: [0, 8],
  base: [400, 600],
  baseT: [4, 12],
  blade: [200, 450],
  tailLen: [80, 340],
  tailH: [40, 220],
  tailThick: [2, 8],
  tailArm: [180, 460],
  density: [0.40, 0.95],
  hubZ: [300, 700],
  shaftD: [5, 12],
  deckT: [4, 10],
  shaftAbove: [400, 600],
  gearWid: [80, 140],
  gearPlateT: [3, 8],
  gearEdge: [6, 20],
  gearHoleD: [3, 8],
  gearInnerL: [100, 190],
  gearInnerW: [30, 80],
  sheet7W: [200, 2000],
  sheet7H: [200, 2000],
  sheet5W: [200, 2000],
  sheet5H: [200, 2000],
};

export const LABELS = {
  thickness: '板厚', slotFit: '榫孔寬', tube: '方管邊長', diaphragms: 'B4 隔板片數',
  base: 'A1 底板邊長', baseT: 'A1 底板厚度', blade: '葉片長度', gear: '齒輪組', tailLen: '尾翼長度', tailH: '尾翼高度',
  tailThick: '尾翼板厚', tailArm: '尾翼中心距偏航軸', density: '夾板密度', hubZ: '輪轂中心高', shaftD: '主軸六角對角',
  deckT: '轉盤木板厚', shaftAbove: '主軸離底板頂面', gearWid: '齒輪底板寬',
  gearPlateT: '齒輪底板單層厚', gearEdge: '齒輪孔距長邊', gearHoleD: '齒輪孔徑',
  gearInnerL: '下板內框長', gearInnerW: '下板內框寬',
  sheet7W: '7 mm 板寬', sheet7H: '7 mm 板高', sheet5W: '5 mm 板寬', sheet5H: '5 mm 板高',
};

export function round1(v) { return Math.round(v * 10) / 10; }

/** 出線孔在壁板本地座標。x 向右、y 從板底（含插入底板的榫）往上，組裝後 y 就是世界 Z。 */
export function wireHole(baseTop, T, tube, slotFit) {
  const x0 = round1(Math.max(T / 2 + WIRE_WOOD, slotFit / 2 + WIRE_WOOD));
  const x1 = round1(tube / 2 - T - WIRE_WOOD);
  const y1 = round1(baseTop + 2 + WIRE.h);
  const y0 = round1(baseTop + T + WIRE_ABOVE_COLLAR);
  return {x0, y0, x1, y1, w: round1(x1 - x0), h: round1(y1 - y0)};
}
export function round2(v) { return Math.round(v * 100) / 100; }

function roundRectArea(w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  return w * h - (4 - Math.PI) * rad * rad;
}

/** 象限窗的內緣、外緣與邊長。內緣在軸向外 40 mm，外緣離板邊 30 mm。 */
export function baseWindowSize(base) {
  const half = base / 2;
  const inner = BASE_CROSS / 2;
  const outer = half - BASE_FRAME;
  const size = outer - inner;
  const r = Math.min(BASE_WINDOW_R, Math.max(0, size / 2));
  return {half, inner, outer, size, frame: BASE_FRAME, cross: BASE_CROSS, r};
}

function ringArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x * y2 - x2 * y;
  }
  return Math.abs(s) / 2;
}

/** A2 雷切面積，mm²。腳外角與立柱頂都斜切，扣掉柱腳缺口，再加上榫。 */
export function gussetAreaMm2(tube, thickness, baseT) {
  const clearX = (COLLAR - tube) / 2 + 0.3;
  const clearY = thickness + 0.2;
  const body = ringArea([
    [clearX, 0], [GUSSET_LEG, 0], [71, 40], [30, 40], [20, 50], [20, 94], [0, GUSSET_H],
    [0, clearY], [clearX, clearY],
  ]);
  return body + GUSSET_TENON * baseT;
}

/** 八個榫槽的開口面積，mm²。立柱槽 4、補強片槽 4，寬度含 0.4 mm 配合。 */
export function baseTenonArea(slotFit) {
  return 4 * slotFit * ((COL_TENON_W + 0.4) + (GUSSET_TENON + 0.4));
}

function loopArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return Math.abs(a) / 2;
}

/** 圓角封閉折線。方窗仍用 make.mjs 的 roundedRect，這裡只給三角桁架窗。 */
export function filletLoop(pts, radius, segs = 8) {
  const n = pts.length;
  const out = [];
  const steps = Math.max(3, segs);
  for (let i = 0; i < n; i++) {
    const prev = pts[(i + n - 1) % n], cur = pts[i], next = pts[(i + 1) % n];
    const v1x = prev[0] - cur[0], v1y = prev[1] - cur[1];
    const v2x = next[0] - cur[0], v2y = next[1] - cur[1];
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    const u1x = v1x / l1, u1y = v1y / l1, u2x = v2x / l2, u2y = v2y / l2;
    let cos = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
    const ang = Math.acos(cos);
    const t = radius / Math.tan(ang / 2);
    const tUse = Math.min(t, l1 * 0.45, l2 * 0.45);
    const rUse = tUse * Math.tan(ang / 2);
    const p1 = [cur[0] + u1x * tUse, cur[1] + u1y * tUse];
    const p2 = [cur[0] + u2x * tUse, cur[1] + u2y * tUse];
    const bx = u1x + u2x, by = u1y + u2y;
    const bl = Math.hypot(bx, by) || 1;
    const dist = rUse / Math.sin(ang / 2);
    const cx = cur[0] + (bx / bl) * dist, cy = cur[1] + (by / bl) * dist;
    const a1 = Math.atan2(p1[1] - cy, p1[0] - cx);
    let da = Math.atan2(p2[1] - cy, p2[0] - cx) - a1;
    while (da <= -Math.PI) da += Math.PI * 2;
    while (da > Math.PI) da -= Math.PI * 2;
    for (let k = 0; k <= steps; k++) {
      const a = a1 + da * (k / steps);
      out.push([cx + rUse * Math.cos(a), cy + rUse * Math.sin(a)]);
    }
  }
  return out;
}

/** 圓窗與三角桁架窗。方窗回空陣列，改走原來的圓角矩形，頂點才和 v1.2.4 一樣。 */
export function baseStyleWindows(base, style = 'square') {
  const g = baseWindowSize(base);
  if (g.size < 8 || style === 'square') return [];
  if (style === 'round') {
    const c = (g.inner + g.outer) / 2, rad = g.size / 2;
    const out = [];
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const pts = [];
      const n = 64;
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n;
        pts.push([sx * c + rad * Math.cos(a), sy * c + rad * Math.sin(a)]);
      }
      out.push(pts);
    }
    return out;
  }
  const off = (BASE_RIB / 2) * Math.SQRT2;
  const inn = g.inner, outE = g.outer;
  if (outE - inn - off < BASE_TRUSS_R * 3) return [];
  const tris = [];
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const X = (v) => sx * v, Y = (v) => sy * v;
    let upper = [
      [X(inn), Y(inn + off)],
      [X(inn), Y(outE)],
      [X(outE - off), Y(outE)],
    ];
    let lower = [
      [X(inn + off), Y(inn)],
      [X(outE), Y(outE - off)],
      [X(outE), Y(inn)],
    ];
    if (sx * sy < 0) { upper.reverse(); lower.reverse(); }
    tris.push(filletLoop(upper, BASE_TRUSS_R, 8));
    tris.push(filletLoop(lower, BASE_TRUSS_R, 8));
  }
  return tris;
}

export function baseWinLabel(style = 'square') {
  if (style === 'round') return '圓窗';
  if (style === 'truss') return '三角桁架窗';
  return '方窗';
}

/** A1 實際板面積，mm²。方窗沿用圓角矩形公式，才和 v1.2.4 的重量一致。 */
export function baseNetAreaMm2(base, slotFit, style = 'square') {
  const g = baseWindowSize(base);
  const outline = roundRectArea(base, base, BASE_CORNER_R);
  let wins = 0;
  if (g.size > 1) {
    if (style === 'round') wins = 4 * Math.PI * (g.size / 2) ** 2;
    else if (style === 'truss') wins = baseStyleWindows(base, 'truss').reduce((s, p) => s + loopArea(p), 0);
    else wins = 4 * roundRectArea(g.size, g.size, g.r);
  }
  return outline - wins - baseTenonArea(slotFit);
}
export function round3(v) { return Math.round(v * 1000) / 1000; }

/** 下框螺絲。頭穿過 C1 的 Ø12，座在下框鋼板上，再穿過 C2，螺帽在 C3。鋼板厚用上框的估計值。 */
export function lowerBolt(p) {
  const frame = FRAME_STEEL;
  const toNutBottomFlush = frame + p.deckT + M4_NUT_H;
  const proudFlush = round1(BOLT_LOWER - toNutBottomFlush);
  const drop = p.deckT - M4_NUT_H;
  const engageDrop = round1(BOLT_LOWER - (frame + p.deckT + drop));
  const pastC3 = round1(BOLT_LOWER - (frame + p.deckT + p.deckT));
  return {frame, proudFlush, engageDrop, pastC3};
}

/** C1 與上框的 M4×12。頭在上框底下，牙向上，螺帽在 C1 上面。 */
export function upperBolt(p) {
  const frame = FRAME_STEEL;
  const grip = frame + p.deckT;
  const proud = round1(BOLT_UPPER - grip);
  const pastNut = round1(proud - M4_NUT_H);
  return {frame, grip, proud, pastNut, nutFull: pastNut + 1e-9 >= 0};
}

/** 整台實際用到的螺絲。長度常數在上面，不要在說明裡另寫一套。 */
export function screwList(p) {
  const up = upperBolt(p);
  const low = lowerBolt(p);
  const rows = [
    {
      where: '轉盤上框鎖進 C1 轉盤上板',
      spec: `盤頭 M4×${BOLT_UPPER}`,
      qty: 4, nuts: 4,
      dir: '由上框底下往上',
      nut: 'M4 螺帽 ×4，在 C1 上面',
      note: `C1 正面朝上。十字孔 Ø4.4。上框鋼板按 ${up.frame} mm 估計，穿過 ${up.grip.toFixed(1)} mm 後在 C1 頂面之上 ${up.proud.toFixed(1)} mm，螺帽吃滿，再伸出 ${up.pastNut.toFixed(1)} mm。起子從 C3、C2 的十字 Ø12 伸上來頂住螺絲頭。`,
    },
    {
      where: '轉盤下框鎖 C2 轉盤下板，螺帽在 C3 柱頂板',
      spec: `盤頭 M4×${BOLT_LOWER}`,
      qty: 4, nuts: 4,
      dir: '由上往下',
      nut: 'M4 螺帽 ×4，放進 C3 六角槽',
      note: `螺絲頭穿過 C1 對角 Ø12，座在下框上。下框鋼板按 ${low.frame} mm 估計。螺帽貼著 C2 底面時，牙伸出螺帽底 ${low.proudFlush.toFixed(1)} mm。螺帽落到 C3 槽底時，吃入 ${low.engageDrop.toFixed(1)} mm，尖端在 C3 底面之上 ${Math.abs(low.pastC3).toFixed(1)} mm，不穿出 C3。`,
    },
    {
      where: 'D1 紅孔鎖到 C1 四角',
      spec: `盤頭 M4×${BOLT_D1}`,
      qty: 4, nuts: 4,
      dir: '由上往下',
      nut: 'M4 螺帽 ×4，在 C1 底下',
      note: '和 C1 四角 Ø5.2 同軸，D1 側開 Ø5.2。不轉動時這四孔改穿 M5×40。',
    },
    {
      where: 'D1 綠孔鎖到齒輪上板',
      spec: `盤頭 M4×${BOLT_GEAR}`,
      qty: 4, nuts: 4,
      dir: '由上往下',
      nut: 'M4 螺帽 ×4，在 D1 底下',
      note: '孔在 (15/175, ±40)，Ø5。齒輪上板真實孔位還沒量，待實量確認。',
    },
    {
      where: '發電機鎖在齒輪組',
      spec: `盤頭 M4×${BOLT_GEN}`,
      qty: GEN_QTY, nuts: 0,
      dir: '由齒輪底板鎖向發電機',
      nut: '無另配螺帽',
      note: '原齒輪組，兩側各兩顆。孔位這次沒有改。',
    },
    {
      where: '不需轉動時鎖住 C3、C2 與 C1（可選）',
      spec: `盤頭 M5×${BOLT_LOCK}`,
      qty: 4, nuts: 4,
      dir: '由 C3 底下往上',
      nut: 'M5 小螺帽 ×4，在 D1 上面',
      note: '不需偏航時才用。螺絲頭在 C3 底下，由下往上穿過 C3、C2、轉盤空隙、C1 和 D1，小螺帽在 D1 上面，不加大墊片。',
    },
  ];
  const totals = [];
  for (const row of rows) {
    let t = totals.find(x => x.spec === row.spec);
    if (!t) { t = {spec: row.spec, qty: 0, nuts: 0}; totals.push(t); }
    t.qty += row.qty;
    t.nuts += row.nuts;
  }
  const nutTotal = rows.reduce((s, r) => s + r.nuts, 0);
  return {rows, totals, nutTotal, upper: up, lower: low};
}

/** 目前設計：主軸中心在齒輪上板頂面往上 70 mm，30 倍再加 5 mm。calcD 對照仍用 80／85，才能對上 json。 */
export function shaftH(gear, legacy = false) {
  if (legacy) return gear === '30' ? 85 : 80;
  return gear === '30' ? SHAFT_30 : SHAFT_25;
}

/** 轉盤版疊層。主軸離地高度用 shaftAbove，不因 70 mm 這段而改。平台和下面的柱由齒輪上板頂面往下排。 */
export function stackOf(p) {
  const deckT = p.deckT;
  const gearT = p.gearPlateT * GEAR_LAYERS;
  const sH = shaftH(p.gear);
  const above = p.shaftAbove + (p.gear === '30' ? SHAFT_30 - SHAFT_25 : 0);
  const zBaseTop = p.baseT;
  const zShaft = round1(zBaseTop + above);
  const zGearTop = round1(zShaft - sH);
  const zGearBot = round1(zGearTop - gearT);
  const zUpperBot = round1(zGearBot - deckT);
  const zTurnBot = round1(zUpperBot - TURN.thick);
  const zL1Bot = round1(zTurnBot - deckT);
  const zL2Bot = round1(zL1Bot - deckT);
  return {
    zBaseTop, zShaft, zGearTop, zGearBot, zLowerTop: round1(zGearBot + p.gearPlateT), zUpperTop: zGearBot, zUpperBot,
    zTurnTop: zUpperBot, zTurnBot, zL1Top: zTurnBot, zL1Bot, zL2Top: zL1Bot, zL2Bot,
    gearLayers: GEAR_LAYERS, gearEach: p.gearPlateT, gearTotal: gearT,
    towerAbove: round1(zL1Bot - zBaseTop),
    approx397: round1(above - sH - deckT - TURN.thick - deckT),
  };
}

/** 葉尖到底板留隙，同時不超出圓柱。主軸 500 時葉長上限約 415。 */
export function autoFit(input = {}) {
  const src = typeof input === 'number' ? {thickness: input} : input;
  const {params: p} = sanitize(src);
  const st = stackOf(p);
  const notes = [];
  const tipMin = p.baseT + BEND_TIP + 10;
  let byTip = Math.floor((st.zShaft - tipMin - HUB_R) / 5) * 5;
  const maxRb = Math.sqrt(CYL_R * CYL_R - OVERHANG * OVERHANG);
  let byCyl = Math.floor((maxRb - HUB_R) / 5) * 5;
  const tipR = L => Math.hypot(L + HUB_R, OVERHANG);
  while (byCyl > LIMITS.blade[0] && tipR(byCyl) > CYL_R - 0.05) byCyl -= 5;
  let byTop = Math.floor((CYL_H - st.zShaft - HUB_R) / 5) * 5;
  let blade = Math.max(LIMITS.blade[0], Math.min(byTip, byCyl, byTop, LIMITS.blade[1]));
  const why = blade === byTip ? '葉尖到 A1 底板要留彎曲預留' : blade === byCyl ? '圓柱半徑 500' : '最高點 1000';
  notes.push(`主軸高 ${st.zShaft} mm（A1 底板頂面之上 ${st.zShaft - st.zBaseTop}）。葉尖最低要 ≥ ${tipMin} mm，所以葉長上限 ${byTip} mm。圓柱限制 ${byCyl} mm，高度限制 ${byTop} mm。採用 ${blade} mm，受「${why}」卡住。`);
  const Rb = blade + HUB_R;
  return {blade, hubZ: st.zShaft, tipMin, low: st.zShaft - Rb, high: st.zShaft + Rb, marginR: CYL_R - tipR(blade), notes, why, zShaft: st.zShaft};
}

/** L2 六角孔到方孔倒角的木料。六角孔平邊朝向方孔時，厚度是 gapFlat。 */
export function l2Clearance(tube = 50, chamfer = SOCKET_CHAMFER) {
  const side = tube + 0.4;
  const nut = TURN.boltR / Math.SQRT2;
  const dist = (nut * 2 - (side - chamfer)) / Math.SQRT2;
  const flat = NUT_AF / 2;
  const point = NUT_AF / Math.sqrt(3);
  return {dist, gapFlat: dist - flat, gapPoint: dist - point, side, chamfer};
}

/** 六角螺帽到方管的木料。平邊朝向方柱，管頂四角倒角後比較厚。 */
export function nutGap(chamfer = 2) {
  const hole = TURN.boltR / Math.SQRT2;
  const dist = (hole * 2 - (50 - chamfer)) / Math.SQRT2;
  const flat = NUT_AF / 2;
  const point = NUT_AF / Math.sqrt(3);
  return {
    toChamfer: dist,
    gapFlat: dist - flat,
    gapPoint: dist - point,
    rawGapPoint: ((hole * 2 - 50) / Math.SQRT2) - point,
  };
}

export function sanitize(input = {}) {
  const warnings = [];
  const p = {...DEFAULTS, ...input};
  for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
    if (k === 'gear') continue;
    let v = Number(p[k]);
    if (!Number.isFinite(v)) { v = DEFAULTS[k]; warnings.push(`${LABELS[k]}不是數字，已改回 ${v}`); }
    if (v < lo || v > hi) {
      const c = Math.min(hi, Math.max(lo, v));
      warnings.push(`${LABELS[k]}超出 ${lo}–${hi}，已改為 ${c}`);
      v = c;
    }
    p[k] = v;
  }
  p.diaphragms = Math.round(p.diaphragms);
  p.gear = p.gear === '30' ? '30' : '25';
  p.yawType = p.yawType === 'bearing' ? 'bearing' : 'turntable';
  p.baseWin = p.baseWin === 'round' || p.baseWin === 'truss' ? p.baseWin : 'square';
  p.thickness = round1(p.thickness);
  p.slotFit = round1(p.slotFit);
  p.tube = round1(p.tube);
  p.base = round1(p.base);
  p.baseT = round1(p.baseT);
  p.blade = round1(p.blade);
  p.hubZ = round1(p.hubZ);
  p.density = Math.round(p.density * 1000) / 1000;
  p.shaftD = round1(p.shaftD);
  p.tailLen = round1(p.tailLen);
  p.tailH = round1(p.tailH);
  p.tailThick = round1(p.tailThick);
  p.tailArm = round1(p.tailArm);
  p.sheet7W = round1(p.sheet7W);
  p.sheet7H = round1(p.sheet7H);
  p.sheet5W = round1(p.sheet5W);
  p.sheet5H = round1(p.sheet5H);
  if (p.slotFit < p.thickness + 0.15) {
    p.slotFit = round1(p.thickness + 0.2);
    warnings.push(`榫孔寬比板厚還小，已改為 ${p.slotFit} mm`);
  }
  const inn = p.tube - 2 * p.thickness;
  if (inn < 24) {
    const t = Math.max(LIMITS.thickness[0], round1((p.tube - 24) / 2));
    warnings.push(`板太厚，方管內徑會小於 24 mm，板厚已改為 ${t} mm`);
    p.thickness = t;
  }
  if (p.tube / 2 - p.thickness < COL_TENON_W / 2 + 1) {
    const t = Math.max(LIMITS.thickness[0], round1(p.tube / 2 - COL_TENON_W / 2 - 1));
    warnings.push(`指接根部會切到上下榫，板厚已改為 ${t} mm`);
    p.thickness = t;
  }
  return {params: p, warnings};
}

function squareReach(half, ang) {
  const c = Math.abs(Math.cos(ang)), s = Math.abs(Math.sin(ang));
  return half / Math.max(c, s, 1e-6);
}

/** D1 側邊到四角定位孔內緣的空隙。負值表示側邊蓋住孔。 */
export function lockHoleSideGap(gearWid) {
  return (LOCK_C - LOCK_DIA / 2) - gearWid / 2;
}

/** D2 尾端到偏航軸的距離。尾端在世界 x = 頸部 − 尾桿長。 */
export function boomTailReach() {
  const neckX = GEAR_FRONT_X - (GEAR_PLATE.len + 20);
  return round1(Math.abs(neckX - BOOM.len));
}

/** 尾翼槽。寬 = 板厚 + 0.2。長 = 尾端離軸 − 尾翼中心距 + 半個尾翼長。兩側木條不得少於 WIRE_WOOD。 */
export function tailSlot(p) {
  const widthReq = round1(p.tailThick + 0.2);
  const lengthReq = round1(boomTailReach() - p.tailArm + p.tailLen / 2);
  const maxWidth = round1(BOOM.wid - 2 * WIRE_WOOD);
  const width = round1(Math.min(widthReq, Math.max(0.2, maxWidth)));
  const holeOuter = 50 + 2.1;
  const minInner = round1(holeOuter + WIRE_WOOD);
  const innerReq = round1(BOOM.len - lengthReq);
  const inner = round1(Math.min(BOOM.len - 1, Math.max(innerReq, minInner)));
  const length = round1(BOOM.len - inner);
  const side = round1((BOOM.wid - width) / 2);
  const toHole = round1(inner - holeOuter);
  return {
    widthReq, lengthReq, width, length, side, inner, toHole,
    reach: boomTailReach(),
    widthLimited: widthReq > maxWidth + 0.01,
    lengthLimited: innerReq < minInner - 0.01,
  };
}

export function compute(input = {}, opt = {}) {
  const {params: p, warnings} = sanitize(input);
  const slot = tailSlot(p);
  if (slot.widthLimited) warnings.push(`尾翼板厚 ${p.tailThick} mm 會讓槽兩側木條少於 ${WIRE_WOOD} mm。槽寬已限制成 ${slot.width} mm。`);
  if (slot.lengthLimited) warnings.push(`這個尾翼長度與中心距會讓槽內端離接 D1 的孔不到 ${WIRE_WOOD} mm。槽長已限制成 ${slot.length} mm。`);
  const T = p.thickness;
  const OUT = p.tube;
  const INN = OUT - 2 * T;
  const legacy = !!opt.legacy;
  const sH = shaftH(p.gear, legacy);
  const baseTop = legacy ? T : p.baseT;
  // legacy 維持 calcD 的塔頂，用來對照 json。v1.1 轉盤版由主軸離底板頂面往下扣。
  const st = legacy ? null : stackOf(p);
  if (!legacy) p.hubZ = st.zShaft;
  const zGearTop = legacy ? round1(p.hubZ - sH) : st.zGearTop;
  const zUpperTop = legacy ? zGearTop : st.zUpperTop;
  const zUpperBot = legacy ? zGearTop : st.zUpperBot;
  const zT = legacy ? round1(p.hubZ - sH - T - TURN.thick) : st.zL1Top;
  const colTop = legacy ? round1(zT - 2 * T) : st.zL2Top;
  const topTenon = legacy ? T : p.deckT;
  const Lcol = legacy ? colTop : st.zL2Bot;
  const wallLen = legacy ? round1(colTop + T) : colTop;
  const body0 = baseTop;
  const body1 = legacy ? colTop : round1(colTop - topTenon);
  const bodyLen = round1(body1 - body0);
  let nSeg = Math.max(4, Math.round(bodyLen / 25.4));
  if (nSeg % 2 === 1) nSeg += 1;               // 偶數段，左右錯開後兩端都收得乾淨
  const pitch = bodyLen / nSeg;
  const topSize = opt.topSize || (legacy ? 80 : Math.max(96, Math.ceil(OUT + 16)));
  const holeR = Math.min(DIA_HOLE / 2, INN / 2 - 3);

  // 隔板：上下兩端各一片為預設；多于 2 片時中間均布。下端避開出線口。
  // 上緣沿用原本的 baseTop+2+高度，下端隔板的高度才不會因為抬孔而改掉。
  const wire = wireHole(baseTop, T, OUT, p.slotFit);
  const wireBot = wire.y0;
  const wireTop = wire.y1;
  const zLo = round1(Math.max(wireTop + T / 2 + 3, baseTop + 18));
  const zHi = round1(body1 - 16);
  const diaZ = [];
  const nDia = p.diaphragms;
  if (nDia === 1) diaZ.push(round1((zLo + zHi) / 2));
  else if (nDia >= 2) {
    for (let i = 0; i < nDia; i++) diaZ.push(round1(zLo + (zHi - zLo) * i / (nDia - 1)));
  }

  const platTop = legacy ? round1(zT + TURN.thick + T) : zUpperBot;
  const gearTop = round1(p.hubZ + GEAR_OD_80 / 2);
  const tailTop = round1(p.hubZ - 2);
  const tailBot = round1(tailTop - p.tailH);
  const gussetOuter = OUT / 2 + GUSSET_LEG;

  // ── 質量（塔頂板用實際邊長）──
  // legacy 的 A1 仍用 calcD 的整板 × 0.70，才能對上 calcD.json。
  // 目前的底板改用實際板面積（外框圓角、四個圓角窗、八個榫槽），不再乘 0.70。
  const rho = p.density;
  const cm3 = (mm3) => mm3 / 1000;
  const openArea = 20 * 8 + Math.PI * 10 * 10;
  const deckNet = DECK * DECK - openArea;
  const baseMm2 = legacy ? p.base * p.base * 0.70 : baseNetAreaMm2(p.base, p.slotFit, legacy ? 'square' : p.baseWin);
  const wood = {
    'B1–B3 壁板': cm3((OUT * OUT - INN * INN) * Lcol) * rho,
    'B4 隔板': nDia * cm3((INN * INN - Math.PI * holeR * holeR) * T) * rho,
    'A1 底板': cm3(baseMm2 * baseTop) * rho,
    'A2 補強片': 4 * cm3((legacy ? GUSSET_LEG * GUSSET_H / 2 : gussetAreaMm2(OUT, T, baseTop)) * T) * rho,
    'A3 柱腳框': cm3((COLLAR * COLLAR - (OUT + 0.4) * (OUT + 0.4)) * T) * rho,
    '木工膠': GLUE_G,
  };
  if (legacy) wood['塔頂板'] = 2 * cm3((topSize * topSize - Math.PI * (TOP_HOLE / 2) ** 2) * T) * rho;
  else {
    wood['C2 轉盤下板'] = cm3(deckNet * p.deckT) * rho;
    wood['C3 柱頂板'] = cm3((DECK * DECK - OUT * OUT) * p.deckT) * rho;
  }
  const towerMass = Object.values(wood).reduce((a, b) => a + b, 0);
  // v1.0 的 661 g 含 250×110×5 平台。v1.1 換成 130×130×7 上木板。加長下板另計木料差。
  const oldPlatCm3 = legacy ? 0 : 250 * 110 * 5 / 1000;
  const newUpperCm3 = legacy ? 0 : deckNet * p.deckT / 1000;
  const extCm3 = legacy ? 0 : ((GEAR_PLATE.len + GEAR_EXT) * p.gearWid - GEAR_PLATE.len * p.gearWid) * p.gearPlateT / 1000;
  const upper = (p.gear === '30' ? UPPER_30 : UPPER_25) + (newUpperCm3 - oldPlatCm3) * rho + extCm3 * rho;
  const totalMass = towerMass + upper;

  const Rmm = p.blade + HUB_R;
  const Rm = Rmm / 1000;
  const area = Math.PI * Rm * Rm;
  const thrust = (v, ct = CT) => 0.5 * RHO_AIR * area * v * v * ct;
  const Hm = p.hubZ / 1000;
  const bm = (p.base / 2) / 1000;
  const bm45 = ((p.base / 2 - BASE_CORNER_R) * Math.SQRT2 + BASE_CORNER_R) / 1000;
  const sfAt = (v, ballast = 0, ct = CT) => (totalMass / 1000 + ballast) * 9.81 * bm / (thrust(v, ct) * Hm);
  const sfAt45 = (v, ballast = 0, ct = CT) => (totalMass / 1000 + ballast) * 9.81 * bm45 / (thrust(v, ct) * Hm);
  const sf = {};
  for (const v of [1, 2, 3, 4, 5]) sf[v] = {T: thrust(v), SF0: sfAt(v, 0), SF1: sfAt(v, 1), SF45_0: sfAt45(v, 0), SF45_1: sfAt45(v, 1)};

  const I = (OUT ** 4 - INN ** 4) / 12;
  const EI = E_MPA * I;                         // N·mm²
  const Lcant = legacy ? zT - T : st.zL2Top - st.zBaseTop;
  const F4 = thrust(4);
  const arm = p.hubZ - (legacy ? zT : st.zL2Top);
  const M4 = F4 * arm;
  const deflTop = F4 * Lcant ** 3 / (3 * EI) + M4 * Lcant ** 2 / (2 * EI);
  const theta = F4 * Lcant ** 2 / (2 * EI) + M4 * Lcant / EI;
  const deflHub = deflTop + theta * arm;

  const te = TE_AT_380 * (p.blade / REF_BLADE);
  const rootGap = ROTOR_AHEAD - FRAME_AHEAD - te; // 葉根後緣到齒輪組前框
  const rootGapAfter = rootGap - BEND_ROOT;

  // 包絡
  const tipR = Math.hypot(Rmm, OVERHANG);
  const tailR = p.tailArm + p.tailLen / 2;
  // 底座對角仍用直角方板計算。外框圓角後實際最遠點較近，這個值比較保守。
  const baseR = (p.base / 2) * Math.SQRT2;
  const topZ = Math.max(p.hubZ + Rmm, tailTop, gearTop);
  const env = {
    tipR, tailR, baseR, topZ,
    tipOver: tipR - CYL_R,
    tailOver: tailR - CYL_R,
    baseOver: baseR - CYL_R,
    topOver: topZ - CYL_H,
    ground50: topZ + 50,
    ground100: topZ + 100,
    ground50Over: topZ + 50 - CYL_H,
    ground100Over: topZ + 100 - CYL_H,
  };
  env.radiusOk = env.tipOver <= 0 && env.tailOver <= 0 && env.baseOver <= 0;
  env.topOk = env.topOver <= 0;

  // 間隙：轉動面整圈取樣，結構用包絡半徑（補強片沿徑向線形外伸）
  function reach(z) {
    // v1.2.14：齒輪上板以上的齒輪架與發電機也算。寬度未知，暫用齒輪板寬，高到 80 齒齒頂。
    if (!legacy && z > zGearTop && z <= gearTop) return Math.hypot(GEAR_FRONT_X + Math.max(0, FRAME_AHEAD), p.gearWid / 2);
    if (z < 0 || z > (legacy ? zT : zGearTop)) return 0;
    if (z <= baseTop) return squareReach(p.base / 2, Math.PI / 4); // 底板對角，取最大
    if (!legacy && z >= st.zL2Bot) return Math.hypot(GEAR_FRONT_X, p.gearWid / 2);
    if (legacy && z >= zT - 2 * T) return squareReach(topSize / 2, Math.PI / 4);
    const col = squareReach(OUT / 2, Math.PI / 4);
    const h = z - baseTop;
    if (h >= GUSSET_H) return col;
    let ext = 0;
    if (h <= GUSSET_FOOT_H) ext = GUSSET_LEG + (71 - GUSSET_LEG) * (h / GUSSET_FOOT_H);
    else if (h <= 50) ext = 30 + (GUSSET_POST_W - 30) * ((h - GUSSET_FOOT_H) / 10);
    else if (h <= 94) ext = GUSSET_POST_W;
    else ext = GUSSET_POST_W * ((GUSSET_H - h) / (GUSSET_H - 94));
    return Math.max(col, OUT / 2 + ext);
  }
  let hMin = Infinity, hAt = null, vMin = Infinity;
  const tipZ = p.hubZ - Rmm;
  const tipZBend = tipZ - BEND_TIP;
  for (let s = 0; s <= 1.0001; s += 0.05) {
    const rad = HUB_R + s * p.blade;
    const bend = BEND_ROOT + (BEND_TIP - BEND_ROOT) * s;
    const delta = te * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(s, 1))) + bend; // 後緣＋迎風彎向塔
    for (let a = 0; a < 360; a += 15) {
      const ar = a * Math.PI / 180;
      const z = p.hubZ + rad * Math.cos(ar);
      const y = rad * Math.sin(ar);
      const xEff = ROTOR_X - delta;
      const horiz = Math.hypot(xEff, y);
      const rch = reach(z);
      const gap = horiz - rch;
      if (gap < hMin) { hMin = gap; hAt = {z, s, a, horiz, rch}; }
      const zEff = z - bend * Math.max(0, -Math.cos(ar)); // 下半圈下垂
      if (horiz < p.base / 2 && zEff > baseTop) vMin = Math.min(vMin, zEff - baseTop);
    }
  }
  const clearance = {
    tipZ, tipZBend,
    abovePlate: tipZ - baseTop,
    abovePlateAfter: tipZBend - baseTop,
    horizontal: hMin,
    horizontalAt: hAt,
    verticalMin: vMin,
    rootGap, rootGapAfter, te,
  };

  const fit25 = autoFit(T);
  const fit30 = autoFit(T); // 葉長與輪轂高不隨倍率變；塔頂高會變
  const tower30 = legacy ? round1(480 - shaftH('30', true) - 5 - TURN.thick) : stackOf({...p, gear: '30'}).zL1Top;
  const tower25 = legacy ? round1(480 - shaftH('25', true) - 5 - TURN.thick) : stackOf({...p, gear: '25'}).zL1Top;
  const gap = nutGap(2);
  const l2wood = l2Clearance(p.tube, SOCKET_CHAMFER);
  const turnNote = legacy ? '' : `上框孔在十字、下框孔在對角，兩框錯 45°。C3 六角孔平邊朝向方柱，對邊 ${NUT_AF.toFixed(1)} mm，方孔四角倒 ${SOCKET_CHAMFER} mm，螺帽孔旁邊的木料最薄約 ${l2wood.gapFlat.toFixed(2)} mm。`;

  return {
    params: p, warnings, T, baseT: baseTop, OUT, INN, sH, zT, colTop, Lcol, wallLen, body0, body1, bodyLen,
    nSeg, pitch, topSize, holeR, diaZ, wireBot, wireTop, wire, platTop, gearTop, tailTop, tailBot,
    gussetOuter, wood, towerMass, upper, totalMass, area, thrust, sfAt, sf, I, EI, Lcant,
    deflTop, deflHub, F4, env, clearance, fit25, fit30, tower25, tower30,
    finger: {nSeg, pitch, depth: T},
    legacy, zGearTop, zUpperTop, zUpperBot, zLowerTop: zT, zLowerBot: legacy ? colTop : st.zL2Bot,
    topTenon, stack: st, nutGap: gap, l2Clearance: l2wood,
    deck: {len: DECK, wid: DECK, thick: legacy ? T : p.deckT, yawFromFront: GEAR_FRONT_X, holes: 4, opening: {w: 8, h: 20}, turnDeg: TURN_DEG},
    turnNote, overhang: OVERHANG, tailSlot: slot, pending: [
      `齒輪組前框離 D1 前緣暫抓 ${FRAME_FROM_FRONT} mm，待實量。葉片往前 ${ROTOR_SHIFT} mm：主軸改 ${100 + ROTOR_SHIFT} mm，或一體輪轂加長量改 ${HUB_EXT + ROTOR_SHIFT}`,
      '齒輪上板真實孔位還沒量。D1 綠孔暫用 (15/175, ±40)、Ø5，待實量確認',
      'KFL08 孔距 37 或 36、兩顆相距 90、軸承盒 70×70（只在軸承轉軸版）',
      '上框鋼板厚度與上下框空隙是估計值，拿到轉盤後請量測確認',
    ],
  };
}

/** 與 calcD.json 完全相同的假設，用來鎖定計算方法。 */
export function referenceCalcD() {
  return compute({
    thickness: 5, slotFit: 5.2, tube: 50, diaphragms: 4, base: 600,
    blade: 380, gear: '25', tailLen: 220, tailH: 125, tailArm: 360,
    density: 0.65, hubZ: 480, shaftD: 6,
  }, {topSize: 80, legacy: true});
}
