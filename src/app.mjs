import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import Module from 'manifold-3d';
import {
  VERSION, DEFAULTS, LIMITS, LABELS, compute, autoFit, referenceCalcD, round1, round2, round3,
  HUB_R, ROTOR_X, ROTOR_SHIFT, SHAFT_OUT, HUB_EXT, FRAME_FROM_FRONT, CYL_R, CYL_H, TURN, GEAR_FRONT_X, GEAR_PLATE, GEAR_OD_80, BOOM, SHAFT_25, SHAFT_30,
  screwList, FRAME_STEEL, BOLT_LOCK, BOLT_LOWER, BOLT_UPPER, BOLT_D1, BOLT_GEAR, LOCK_DIA, LOCK_C,
  BASE_FRAME, BASE_CROSS, BASE_WINDOW_R, BASE_RIB, BASE_TRUSS_R, baseWinLabel, baseWindowSize,
} from './calc.mjs';
import {laserSvgs, buildPrinted, buildLaserSolids, placePrinted, STOCKS, SHEET_MARGIN, SHEET_GAP} from './make.mjs';
import {meshArrays, binarySTL, makeZip, edgeCheck} from './mesh.mjs';
import {frontView, sideView, topView, sfChart, explodeView, STEPS} from './draw.mjs';

const $ = s => document.querySelector(s);
const app = $('#app');
app.innerHTML = `
<header>
  <h1>風力發電底座支架設計器 <small>v${VERSION}</small></h1>
  <p>KidWind 2026 亞洲聯賽（台灣版 AESEA v2.4）方案 D：5 mm 夾板雷切 50×50 指接方柱、7 mm 的 A1 底板、偏航轉盤，葉片用葉片壓模設計器的一體輪轂。</p>
</header>
<main>
  <section class="panel" id="form"></section>
  <div class="stack">
    <section class="panel card" id="summary"></section>
    <section class="panel card" id="view-3d">
      <h2>3D 整機</h2>
      <div class="toolbar">
        <label>偏航 <input id="yaw" type="range" min="-180" max="180" value="0" step="1"> <b id="yawv">0°</b></label>
        <button id="yawplay" type="button">播放掃掠</button>
        <label>爆炸 <input id="explode" type="range" min="0" max="100" value="0" step="1"></label>
        <label><input id="lockbolts" type="checkbox"> 顯示定位螺栓</label>
        <button id="fit" type="button">重設視角</button>
      </div>
      <div id="canvas"></div>
      <p class="note">半透明圓柱是 Ø100 cm × 高 100 cm。木色是雷切件，綠色是加長的 D1 齒輪底板・加長，灰藍是不加長的上板（示意，較透明，方便從上面看孔）。葉片是示意。灰色圓柱是螺絲：上框 M4×12 由下往上、紅孔 M4×18 由上往下、綠孔 M4×16 由上往下。勾選後，四角改畫 M5×40，不再畫紅孔的 M4×18。原齒輪組設計不改。</p>
    </section>
    <section class="panel card" id="view-ortho">
      <h2>正視、側視、俯視</h2>
      <div class="views">
        <div class="fig" id="fig-front"></div>
        <div class="fig tall" id="fig-side"></div>
        <div class="fig wide" id="fig-top"></div>
      </div>
    </section>
    <section class="panel card" id="view-chart">
      <h2>防傾倒安全係數</h2>
      <div id="sfpills" class="sf"></div>
      <div id="chart"></div>
      <p class="note">推力係數 Ct=0.8、空氣密度 1.2 kg/m³。正前方的支撐距離取 A1 底板半邊，斜 45° 取外框 R10 之後的對角。大於 1.5 以綠色表示。方法與 calcD.py 相同。</p>
    </section>
    <section class="panel card" id="view-explode">
      <h2>組裝順序</h2>
      <div class="views">
        <div class="fig tall" id="fig-explode"></div>
        <ol class="steps" id="steps"></ol>
      </div>
    </section>
    <section class="panel card" id="view-laser">
      <h2 id="laser-title">雷切排版（7 mm ${STOCKS[0].w}×${STOCKS[0].h}、5 mm ${STOCKS[1].w}×${STOCKS[1].h}，實際尺寸）</h2>
      <div id="laser"></div>
      <div class="btns" id="laser-btns"></div>
      <p class="note" id="laser-note">紅線切割、藍線與藍字雕刻。檔案以 mm 為單位，請照實際尺寸匯入，不要另外縮放。預覽為了塞進畫面才縮小，下載檔不會縮。</p>
    </section>
    <section class="panel card" id="view-parts">
      <h2>零件與下載</h2>
      <div id="bom"></div>
      <h3 style="margin:14px 0 6px">螺絲清單</h3>
      <div id="screws"></div>
      <p class="note">v1.2.14 起不再輸出舊的 75 mm 加長輪轂。輪轂請用葉片壓模設計器的一體輪轂（hub-onepiece-N.stl）。葉片要比舊設定再往前 ${ROTOR_SHIFT} mm：主軸六角棒改 ${100 + ROTOR_SHIFT} mm（伸出前框 ${SHAFT_OUT + ROTOR_SHIFT} mm），或主軸不變、一體輪轂加長量改 ${HUB_EXT + ROTOR_SHIFT}。主軸軸承沿用 F687ZZ（7×14×5），六角棒對角 7 mm 剛好放進內孔。</p>
    </section>
  </div>
</main>`;

const FIELDS = [
  ['板材', [
    ['sheet7W', '7 mm 板寬', 'mm', 1],
    ['sheet7H', '7 mm 板高', 'mm', 1],
    ['sheet5W', '5 mm 板寬', 'mm', 1],
    ['sheet5H', '5 mm 板高', 'mm', 1],
  ]],
  ['材料', [
    ['thickness', '板厚', 'mm', 0.1],
    ['slotFit', '榫孔寬（厚度方向）', 'mm', 0.1],
    ['density', '夾板密度', 'g/cm³', 0.01],
    ['tube', '方管邊長', 'mm', 1],
    ['diaphragms', 'B4 隔板片數', '片', 1],
    ['base', 'A1 底板邊長', 'mm', 1],
    ['baseWin', '底板版本', '', 0],
    ['baseT', 'A1 底板厚度', 'mm', 0.5],
  ]],
  ['風輪與齒輪', [
    ['gear', '齒輪組', '', 0],
    ['blade', '葉片長度', 'mm', 1],
    ['shaftAbove', '主軸離底板頂面（25 倍）', 'mm', 1],
    ['shaftD', '主軸六角對角', 'mm', 0.1],
    ['yawType', '支架版本', '', 0],
    ['gearPlateT', '齒輪底板每片厚（已量測）', 'mm', 0.5],
  ]],
  ['待確認（齒輪底板寬、孔位、內框）', [
    ['gearWid', '底板寬', 'mm', 1],
    ['gearEdge', '孔距長邊', 'mm', 1],
    ['gearHoleD', '孔徑', 'mm', 0.1],
    ['deckT', '轉盤木板厚', 'mm', 0.5],
  ]],
  ['尾翼', [
    ['tailLen', '尾翼長度', 'mm', 1],
    ['tailH', '尾翼高度', 'mm', 1],
    ['tailThick', '尾翼板厚', 'mm', 0.5],
    ['tailArm', '尾翼中心距偏航軸', 'mm', 1],
  ]],
];

const state = {...DEFAULTS};
let autoOn = true;
const form = $('#form');
form.innerHTML = `<h2 style="margin:0 0 8px;font-size:16px;color:#7a1f2b">參數</h2>`;
for (const [title, list] of FIELDS) {
  const fs = document.createElement('fieldset');
  fs.innerHTML = `<legend>${title}</legend>`;
  for (const [key, label, unit, step] of list) {
    const row = document.createElement('label');
    row.className = 'row';
    if (key === 'gear') {
      row.innerHTML = `<span>${label}</span><select data-k="gear"><option value="25">25 倍（主軸在齒輪上板頂面往上 ${SHAFT_25} mm）</option><option value="30">30 倍（${SHAFT_30} mm，再高 5）</option></select><em></em>`;
    } else if (key === 'yawType') {
      row.innerHTML = `<span>${label}</span><select data-k="yawType"><option value="turntable">3 寸轉盤版（預設，完整）</option><option value="bearing">軸承轉軸版（概念，待確認）</option></select><em></em>`;
    } else if (key === 'baseWin') {
      row.innerHTML = `<span>${label}</span><select data-k="baseWin"><option value="square">方窗（現行）</option><option value="round">圓窗</option><option value="truss">三角桁架窗</option></select><em>挖窗</em>`;
    } else {
      const [lo, hi] = LIMITS[key];
      row.innerHTML = `<span>${label}</span><input type="number" data-k="${key}" min="${lo}" max="${hi}" step="${step}" value="${state[key]}"><em>${unit}</em>`;
    }
    fs.appendChild(row);
  }
  form.appendChild(fs);
}
const actions = document.createElement('div');
actions.innerHTML = `
  <button class="go" id="auto" type="button">自動取最大葉長（目前齒輪組）</button>
  <div class="btns">
    <button type="button" id="base600">A1 600</button>
    <button type="button" id="base590">A1 590（留邊）</button>
    <button type="button" id="refbtn">套用 calcD 對照</button>
    <button type="button" id="reset">恢復預設</button>
  </div>
  <p class="note" id="autonote"></p>`;
form.appendChild(actions);

function syncForm() {
  for (const el of form.querySelectorAll('[data-k]')) el.value = state[el.dataset.k];
}
form.addEventListener('input', e => {
  const k = e.target.dataset.k;
  if (!k) return;
  if (k === 'gear' || k === 'yawType' || k === 'baseWin') state[k] = e.target.value;
  else {
    if (e.target.value === '' || !Number.isFinite(+e.target.value)) return;
    state[k] = +e.target.value;
  }
  if (k === 'blade') autoOn = false;
  if (k === 'gear' && autoOn) applyAuto();
  schedule();
});
$('#auto').onclick = () => { autoOn = true; applyAuto(); schedule(); };
$('#base600').onclick = () => { state.base = 600; syncForm(); schedule(); };
$('#base590').onclick = () => { state.base = 590; syncForm(); schedule(); };
$('#reset').onclick = () => { Object.assign(state, DEFAULTS); autoOn = true; applyAuto(); syncForm(); schedule(); };
$('#refbtn').onclick = () => {
  autoOn = false;
  Object.assign(state, {thickness: 5, slotFit: 5.2, tube: 50, diaphragms: 4, base: 600, blade: 380, gear: '25', tailLen: 220, tailH: 125, tailArm: 360, density: 0.65, hubZ: 480, shaftD: 6, baseWin: 'square'});
  syncForm(); schedule();
};
function applyAuto() {
  const fit = autoFit(state);
  state.blade = fit.blade;
  state.hubZ = fit.hubZ;
  syncForm();
}

// ── 3D ──
const holder = $('#canvas');
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
holder.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3efe7);
THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
const camera = new THREE.PerspectiveCamera(32, 1, 1, 20000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight(0xfff8ee, 0x8899aa, 1.35));
const sun = new THREE.DirectionalLight(0xffffff, 1.35);
sun.position.set(-400, -700, 900);
scene.add(sun);
const world = new THREE.Group();
scene.add(world);
const fixedG = new THREE.Group();
const yawG = new THREE.Group();
world.add(fixedG, yawG);

function solidMesh(solid, color, opacity = 1) {
  const {positions, indices} = meshArrays(solid);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({color, roughness: 0.72, metalness: 0.04, transparent: opacity < 1, opacity});
  return new THREE.Mesh(ng, mat);
}
function put(mesh, group, explode) {
  mesh.userData.home = mesh.position.clone();
  mesh.userData.explode = explode || new THREE.Vector3();
  group.add(mesh);
  return mesh;
}

let M = null, spec = null, printed = null, lasers = [], copies = [], timer = 0, sheets = null;
function schedule() { clearTimeout(timer); timer = setTimeout(rebuild, 60); }

function paint2d() {
  spec = compute(state);
  const fit = autoFit(state);
  $('#autonote').textContent = (autoOn ? '目前依自動葉長。' : '葉長或輪轂高已手動改過。') + fit.notes.join('');
  const env = spec.env, cl = spec.clearance;
  const tipCls = env.tipOver > 0 ? 'bad' : 'ok';
  const topCls = env.topOver > 0 ? 'bad' : 'ok';
  const sf4 = spec.sf[4].SF0;
  const ref = referenceCalcD();
  const rows = [2, 3, 4].map(v => {
    const s = spec.sf[v].SF0;
    return `<span class="pill ${s >= 1.5 ? 'ok' : 'bad'}">${v} m/s　${s.toFixed(2)}${s >= 1.5 ? '　穩' : '　未達 1.5'}</span>`;
  }).join('');
  const warns = [];
  if (env.tipOver > 0) warns.push(`葉尖離偏航軸 ${env.tipR.toFixed(1)} mm，超出圓柱半徑 ${env.tipOver.toFixed(1)} mm。`);
  if (env.tailOver > 0) warns.push(`尾翼最遠 ${env.tailR.toFixed(1)} mm，超出 ${env.tailOver.toFixed(1)} mm。`);
  if (env.baseOver > 0) warns.push(`底座對角 ${env.baseR.toFixed(1)} mm，超出 ${env.baseOver.toFixed(1)} mm。`);
  if (env.topOver > 0) warns.push(`最高點 ${env.topZ.toFixed(1)} mm，超出 1000 mm 達 ${env.topOver.toFixed(1)} mm。`);
  if (cl.abovePlateAfter < 0) warns.push(`扣掉葉尖彎曲預留 40 mm 後，葉尖低於 A1 底板 ${(-cl.abovePlateAfter).toFixed(1)} mm。`);
  if (cl.horizontal < 0) warns.push(`葉片與塔／A2 的水平間隙為 ${cl.horizontal.toFixed(1)} mm（已扣後緣與彎曲）。`);
  if (cl.rootGapAfter < 0) warns.push(`葉根後緣距 D1 前緣，扣預留後為 ${cl.rootGapAfter.toFixed(1)} mm。`);
  const ground = env.ground100Over > 0
    ? `<div class="warn">若高度從風洞地面起算、再加 10 cm 大會轉盤：最高 ${env.ground100.toFixed(0)} mm，超出 ${env.ground100Over.toFixed(0)} mm。條文沒寫從哪裡起算。以轉盤頂面為準目前${env.topOver <= 0 ? '合格' : '不合格'}。加 5 cm 時為 ${env.ground50.toFixed(0)} mm${env.ground50Over > 0 ? '，超出 ' + env.ground50Over.toFixed(0) + ' mm' : ''}。</div>`
    : `<div class="oknote">從地面起算（轉盤 10 cm）最高 ${env.ground100.toFixed(0)} mm，仍在 1000 mm 內。</div>`;
  $('#summary').innerHTML = `
    <h2>一眼看懂</h2>
    <div class="metrics">
      <div class="metric ${tipCls}"><b data-k="tipR">${env.tipR.toFixed(1)}</b><span>葉尖最大半徑 mm／500</span></div>
      <div class="metric ${env.tailOver > 0 ? 'bad' : 'ok'}"><b data-k="tailR">${env.tailR.toFixed(0)}</b><span>尾翼最遠 mm／500</span></div>
      <div class="metric ${topCls}"><b data-k="topZ">${env.topZ.toFixed(0)}</b><span>最高點 mm（轉盤頂面）／1000</span></div>
      <div class="metric ${sf4 >= 1.5 ? 'ok' : 'bad'}"><b data-k="sf4">${sf4.toFixed(2)}</b><span>4 m/s 安全係數（不加重）</span></div>
    </div>
    <div class="sf" style="margin-top:8px">${rows}</div>
    ${warns.map(w => `<div class="warn">${w}</div>`).join('') || '<div class="oknote">以轉盤頂面為準，葉尖、尾翼、底座角與最高點都在 Ø100 cm × 高 100 cm 圓柱內。</div>'}
    ${ground}
    <p class="note">主軸中心 <b data-k="shaft">${spec.params.hubZ.toFixed(1)}</b> mm，離 A1 底板頂面 ${(spec.params.hubZ - spec.baseT).toFixed(0)} mm，也在齒輪上板頂面往上 ${spec.sH.toFixed(0)} mm。離地高度是參數，不跟著這 70 mm 改。葉尖到 A1 底板頂面 <b data-k="tipBase">${spec.clearance.abovePlate.toFixed(1)}</b> mm（扣 40 mm 彎曲預留後 ${spec.clearance.abovePlateAfter.toFixed(1)} mm）。塔身（A1 底板頂面到 C3 頂）<b>${spec.stack.towerAbove.toFixed(1)}</b> mm。若不算齒輪底板厚，約 ${spec.stack.approx397.toFixed(1)} mm。</p>
    <p class="note">A1 底板 ${state.base}×${state.base}×${state.baseT}，外框四角 R10，目前是${baseWinLabel(state.baseWin)}。外框寬 ${BASE_FRAME} mm、十字寬 ${BASE_CROSS} mm，邊長一改，窗跟著這兩個尺寸縮放。${state.baseWin === 'round' ? `圓窗直徑 ${baseWindowSize(state.base).size.toFixed(0)} mm，圓心在象限方格中心。` : state.baseWin === 'truss' ? `對角肋寬 ${BASE_RIB} mm，三角窗角 R${BASE_TRUSS_R}。四條肋合起來是一個大 X。` : `方窗 ${baseWindowSize(state.base).size.toFixed(0)}×${baseWindowSize(state.base).size.toFixed(0)}，窗角 R${BASE_WINDOW_R}。`}B1–B3 壁板與 A2 補強片仍是 ${state.thickness} mm，插進 A1 的榫長 ${state.baseT} mm，槽寬 ${state.slotFit} mm。A2 底腳從柱面外伸 110 mm 收到高 40 mm 處的 71 mm，腳頂留到 x=30，再以 10×10 斜切接到寬 20 mm 的立柱；立柱頂從高 94 mm 斜切到柱面高 115 mm。</p>
    <p class="note">出線孔在標了「B2 上·出線」的壁板上，開在中線右側 ${spec.wire.x0}–${spec.wire.x1} mm（寬 ${spec.wire.w} mm、高 ${spec.wire.h} mm）。靠插槽留 3 mm 木料，靠 A2 也至少留 3 mm。離 A1 底板頂面 ${(spec.wire.y0 - spec.baseT).toFixed(0)}–${(spec.wire.y1 - spec.baseT).toFixed(0)} mm，下緣高過 A3 柱腳框。上緣沒有再抬高，離下方 B4 底緣只剩 3 mm。</p>
    <p class="note">齒輪底板 ${spec.stack.gearLayers} 片，每片 ${spec.stack.gearEach} mm，總厚 ${spec.stack.gearTotal} mm（厚度已量測）。D1 齒輪底板・加長才往尾端加長 80 mm，全長 270、後段寬 50；上板長 190，不加長。D2 尾桿厚 ${BOOM.thick} mm，底面貼在 D1 頂面（z ${spec.stack.zLowerTop.toFixed(1)}），頂面與上板齊平（z ${spec.stack.zGearTop.toFixed(1)}）。</p>
    <p class="note">${spec.turnNote} C1 正面朝上疊在轉盤上框，轉盤墊高，盤頭 M4×${BOLT_UPPER} 從上框底下往上穿，螺帽在 C1 上面。C2 疊在 C3 上，螺帽放進 C3 六角槽，再用盤頭 M4×${BOLT_LOWER} 鎖下框。然後放 D1，紅孔用盤頭 M4×${BOLT_D1} 由上往下鎖，螺帽在 C1 底下。齒輪上板用綠孔盤頭 M4×${BOLT_GEAR} 鎖在 D1 上，螺帽在 D1 底下；綠孔位置待實量確認。C2 與 C3 的十字方向各有四個 Ø12，起子從這裡伸上來頂住上框螺絲頭。C3 方孔套住壁板頂端四個榫（寬 20 mm、長 ${state.deckT} mm），不用另外開槽，C2 壓在榫頂上面。偏航可以轉滿一圈。不需轉動時，用 4 顆盤頭 M5×${BOLT_LOCK} 從 C3 底下往上穿過四角 Ø${LOCK_DIA}，一路穿過 D1，小螺帽在 D1 上面，不加大墊片。上下框鋼板都按 ${FRAME_STEEL} mm 估計，拿到轉盤後請量測確認。螺絲規格見下方清單。</p>
    <p class="note">${state.yawType === 'bearing' ? '目前是軸承轉軸版，只是概念：兩顆 KFL08 相距約 90，夾 Ø8 鋼軸，裝在 70×70 盒裡。孔距 37 或 36 都待確認，沒有正式雷切檔。' : '目前是 3 寸轉盤版。'} 待確認：${spec.pending.join('；')}。</p>
    <p class="note">塔重 <b data-k="tower">${Math.round(spec.towerMass)}</b> g，整機 <b data-k="total">${Math.round(spec.totalMass)}</b> g（密度 ${state.density} g/cm³，上半部沿用 ${Math.round(spec.upper)} g）。A1 底板 ${Math.round(spec.wood['A1 底板'])} g。4 m/s 正前方 ${spec.sf[4].SF0.toFixed(2)}（加 1 kg ${spec.sf[4].SF1.toFixed(2)}），斜 45° ${spec.sf[4].SF45_0.toFixed(2)}（加 1 kg ${spec.sf[4].SF45_1.toFixed(2)}）。4 m/s 塔頂撓度 <b data-k="defl">${spec.deflTop.toFixed(3)}</b> mm。葉尖離底板 ${cl.abovePlate.toFixed(0)} mm，扣彎曲預留後 ${cl.abovePlateAfter.toFixed(0)} mm。葉根後緣距齒輪前緣 ${cl.rootGap.toFixed(1)} mm。</p>
    <table class="compare"><thead><tr><th></th><th>目前</th><th>calcD.json 原假設（隔板 4、葉長 380、輪轂 480、塔頂 80）</th></tr></thead><tbody>
      <tr><td>塔重 g</td><td>${Math.round(spec.towerMass)}</td><td>${Math.round(ref.towerMass)}</td></tr>
      <tr><td>整機 g</td><td>${Math.round(spec.totalMass)}</td><td>${Math.round(ref.totalMass)}</td></tr>
      <tr><td>2 / 3 / 4 m/s 安全係數</td><td>${spec.sf[2].SF0.toFixed(2)} / ${spec.sf[3].SF0.toFixed(2)} / ${spec.sf[4].SF0.toFixed(2)}</td><td>${ref.sf[2].SF0.toFixed(2)} / ${ref.sf[3].SF0.toFixed(2)} / ${ref.sf[4].SF0.toFixed(2)}</td></tr>
      <tr><td>4 m/s 塔頂撓度 mm</td><td>${spec.deflTop.toFixed(3)}</td><td>${ref.deflTop.toFixed(3)}</td></tr>
    </tbody></table>`;
  if (spec.warnings.length) $('#summary').insertAdjacentHTML('beforeend', spec.warnings.map(w => `<div class="warn">${w}</div>`).join(''));

  const yaw = +$('#yaw').value;
  $('#fig-front').innerHTML = frontView(spec);
  $('#fig-side').innerHTML = sideView(spec, yaw);
  $('#fig-top').innerHTML = topView(spec, yaw);
  $('#chart').innerHTML = sfChart(spec);
  $('#sfpills').innerHTML = [1, 2, 3, 4, 5].map(v => {
    const s = spec.sf[v].SF0;
    return `<span class="pill ${s >= 1.5 ? 'ok' : 'bad'}">${v} m/s ${s.toFixed(2)}</span>`;
  }).join('');
  $('#fig-explode').innerHTML = explodeView(spec);
  $('#steps').innerHTML = STEPS.map(s => `<li>${s}</li>`).join('');

  sheets = laserSvgs(spec);
  if (sheets.fitWarnings?.length) $('#summary').insertAdjacentHTML('beforeend', sheets.fitWarnings.map(w => `<div class="warn">${w}</div>`).join(''));
  const byThick = Object.fromEntries(sheets.groups.map(g => [g.thick, g]));
  $('#laser-title').textContent = `雷切排版（7 mm ${byThick[7].w}×${byThick[7].h} mm 共 ${byThick[7].count} 張、5 mm ${byThick[5].w}×${byThick[5].h} mm 共 ${byThick[5].count} 張）`;
  const role = {
    7: 'A1 底板、C1 轉盤上板、C2 轉盤下板、C3 柱頂板',
    5: 'B1 壁板・有槽、B2 壁板・出線、B3 壁板・平、B4 隔板與備品、A2 補強片、A3 柱腳框、D2 尾桿、D1 齒輪底板・加長、D3 尾桿導條',
  };
  const s7 = byThick[7], s5 = byThick[5];
  $('#laser-note').textContent = `紅線切割、藍線與藍字雕刻。檔案以 mm 為單位，請照實際尺寸匯入，不要另外縮放。預覽為了塞進畫面才縮小，下載檔不會縮。7 mm 零件（A1 底板、C1 轉盤上板、C2 轉盤下板、C3 柱頂板）用 ${s7.w}×${s7.h} 板；5 mm 零件（B1–B3 壁板、B4 隔板與備品、A2 補強片、A3 柱腳框、D2 尾桿、D1 齒輪底板・加長、D3 尾桿導條）用 ${s5.w}×${s5.h} 板。板邊留 ${SHEET_MARGIN} mm，零件間距 ${SHEET_GAP} mm。正方形 A1 最大 ${Math.min(s7.w, s7.h) - 2 * SHEET_MARGIN} mm。壁板比短邊長時要沿著長邊排，比長邊還長就排不進去。零件太大、A1 邊長或主軸高度超過時，上面和這裡都會出現提示。`;
  const fitHtml = (sheets.fitWarnings || []).map(w => `<div class="warn">${w}</div>`).join('');
  $('#laser').innerHTML = fitHtml + sheets.groups.map(g => {
    const bad = g.overflow.length || g.count > 1;
    const extra = g.overflow.length ? `，另有 ${g.overflow.length} 件超出板材` : '';
    const blocks = g.sheets.map(sh => `<article class="sheet-block" data-sheet="${sh.id}"><h3 style="margin:8px 0 4px;font-size:14px">${sh.title}</h3><p class="note">${sh.partNames.join('、')}</p><div class="laser">${sh.svg.replace(/^<\?xml[^>]*>\s*/, '')}</div></article>`).join('');
    return `<section data-stock="${g.thick}">
      <h3 style="margin:10px 0 4px;font-size:15px">${g.thick} mm 板材 ${g.w}×${g.h} mm，共 ${g.count} 張${extra}</h3>
      <p class="note">這一板：${role[g.thick]}。板邊留 ${SHEET_MARGIN} mm，零件間距 ${SHEET_GAP} mm。</p>
      <div class="${bad ? 'warn' : 'oknote'}">${g.notice}</div>
      ${blocks}
    </section>`;
  }).join('') + (sheets.unassigned.length ? `<div class="warn">沒有對應板材：${sheets.unassigned.join('、')}。</div>` : '');
  $('#laser-btns').innerHTML = sheets.groups.flatMap(g => g.sheets.map(sh => {
    const n = sh.id.split('-')[1];
    return `<button type="button" data-svg="${sh.id}">下載 ${g.thick} mm 第 ${n} 張（${sh.w}×${sh.h}）</button>`;
  })).join('');

  const woodRows = Object.entries(spec.wood).map(([k, v]) => `<tr><td>${k}</td><td>${Math.round(v)}</td><td>夾板估算</td></tr>`).join('');
  $('#bom').innerHTML = `<table><thead><tr><th>項目</th><th>估重 g</th><th>說明</th></tr></thead><tbody>${woodRows}
    <tr><td>上半部（齒輪、葉片、尾、C2）</td><td>${spec.upper}</td><td>沿用方案 D，不隨葉長增減</td></tr>
    <tr><td>合計</td><td>${Math.round(spec.totalMass)}</td><td>4 m/s 安全係數 ${sf4.toFixed(2)}</td></tr>
    <tr><td>D4 尾翼</td><td>—</td><td>手切，不進雷切。${state.tailLen}×${state.tailH}×${state.tailThick} mm，可用塑膠瓦楞板或其他薄板。</td></tr>
    </tbody></table>
    <p class="note">雷切 7 mm（${s7.w}×${s7.h}，板邊 ${SHEET_MARGIN} mm、間距 ${SHEET_GAP} mm）：A1 底板 ${state.base}×${state.base}×${state.baseT}、C1、C2、C3，木板各 130×130×${state.deckT}。雷切 5 mm（${s5.w}×${s5.h}）：B1–B3 壁板 4、B4 隔板 ${state.diaphragms}＋備品、A2 四片、A3、D2 尾桿 30×5×${BOOM.len}、D1（5 mm，加長到 270）、D3 兩條。D1 與 D3 就排在這張 5 mm 板上。上板不加長。D4 尾翼不在板上。壁板頂端的榫插進 C3 方孔。列印：一體輪轂請用葉片壓模設計器輸出。</p>`;
  const screws = screwList(spec.params);
  const screwRows = screws.rows.map(r => `<tr><td>${r.where}</td><td>${r.spec}</td><td>${r.qty}</td><td>${r.dir}</td><td>${r.nut}</td><td>${r.note}</td></tr>`).join('');
  const screwTotals = screws.totals.map(t => `<tr><td>${t.spec}</td><td>${t.qty} 顆</td><td>${t.nuts ? t.nuts + ' 顆' : '無'}</td></tr>`).join('');
  $('#screws').innerHTML = `<table id="screw-table"><thead><tr><th>用在哪裡</th><th>規格與頭型</th><th>數量</th><th>方向</th><th>螺帽／墊片</th><th>備註</th></tr></thead><tbody>${screwRows}</tbody></table>
    <table><thead><tr><th>規格合計</th><th>螺絲</th><th>螺帽</th></tr></thead><tbody>${screwTotals}<tr><td>M4 螺帽合計</td><td></td><td>${screws.rows.filter(r => r.nut.includes('M4')).reduce((s, r) => s + r.nuts, 0)} 顆</td></tr><tr><td>M5 螺帽合計</td><td></td><td>${screws.rows.filter(r => r.nut.includes('M5')).reduce((s, r) => s + r.nuts, 0)} 顆</td></tr></tbody></table>
    <p class="note">沒有另配墊片。上框的盤頭 M4×${BOLT_UPPER} 頭在上框底下，要放得進上下框空隙。鋼板厚 ${FRAME_STEEL} mm 和這段空隙都是估計值，拿到轉盤後請量測確認。綠孔 (15/175, ±40) 待實量確認。</p>`;
}

function clearGroup(g) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.traverse(n => { if (n.geometry) n.geometry.dispose(); });
  }
}
function disposeSolids(list) {
  for (const s of list) if (s?.solid?.delete) s.solid.delete();
}

function rebuild() {
  paint2d();
  if (!M) return;
  disposeSolids(lasers);
  disposeSolids(copies);
  copies = [];
  if (printed) for (const part of Object.values(printed)) if (part && part.solid && part.solid.delete) part.solid.delete();
  clearGroup(fixedG); clearGroup(yawG);
  printed = buildPrinted(M, spec);
  lasers = buildLaserSolids(M, spec);
  const placed = placePrinted(M, spec, printed);
  const colorOf = id => id.startsWith('hub') ? 0x2f6f9f : id.startsWith('gear-lower') ? 0x6f8b78 : id.startsWith('dia') ? 0x8d6a3f : id.startsWith('gus') ? 0xb08968 : 0xc4a574;
  for (const s of lasers) {
    const mesh = solidMesh(s.solid, colorOf(s.id));
    put(mesh, s.yaw ? yawG : fixedG, explodeOf(s.id));
  }
  for (const s of placed) {
    const mesh = solidMesh(s.solid, s.id === 'hub' ? 0x2f6f9f : 0x3d6b4f);
    put(mesh, s.yaw ? yawG : fixedG, new THREE.Vector3(s.id === 'hub' ? 0.4 : 0, 0, 0.2));
    copies.push(s);
  }
  addSchematic();
  applyPose();
  if (!rebuild.framed) { fit(); rebuild.framed = true; }
  window.__wsd.spec = spec;
  window.__wsd.printed = printed;
  window.__wsd.sheets = sheets;
}

function explodeOf(id) {
  if (id.startsWith('top')) return new THREE.Vector3(0, 0, 1.2);
  if (id.startsWith('dia')) return new THREE.Vector3(0, 0, 0.36);
  if (id === 'l2') return new THREE.Vector3(0, 0, 0.55);
  if (id === 'l1') return new THREE.Vector3(0, 0, 1.15);
  if (id === 'upper') return new THREE.Vector3(0, 0, 2.4);
  if (id === 'gear-lower' || id === 'boom') return new THREE.Vector3(0, 0, 3.05);
  return new THREE.Vector3();
}

function addSchematic() {
  const p = spec.params;
  const envBad = spec.env.tipOver > 0 || spec.env.topOver > 0 || spec.env.tailOver > 0 || spec.env.baseOver > 0;
  const cylColor = envBad ? 0xb42318 : 0x1b7f4a;
  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(CYL_R, CYL_R, CYL_H, 48, 1, true),
    new THREE.MeshStandardMaterial({color: cylColor, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false}),
  );
  cyl.rotation.x = Math.PI / 2;
  cyl.position.z = CYL_H / 2;
  put(cyl, fixedG);
  const ringAt = z => {
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const a = i / 72 * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * CYL_R, Math.sin(a) * CYL_R, z));
    }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: cylColor}));
  };
  fixedG.add(ringAt(2), ringAt(CYL_H));
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    const x = Math.cos(a) * CYL_R, y = Math.sin(a) * CYL_R;
    fixedG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, 2), new THREE.Vector3(x, y, CYL_H)]), new THREE.LineBasicMaterial({color: cylColor})));
  }

  const tt = new THREE.Mesh(new THREE.BoxGeometry(TURN.size, TURN.size, TURN.thick), new THREE.MeshStandardMaterial({color: 0xc5ccd3, metalness: 0.2, roughness: 0.35, transparent: true, opacity: 0.25, depthWrite: false}));
  tt.rotation.z = Math.PI / 4;
  tt.position.z = spec.zT + TURN.thick / 2;
  put(tt, fixedG, new THREE.Vector3(0, 0, 1.75));

  // 齒輪組只畫示意位置，不改原設計檔
  const gear = new THREE.Group();
  const plateT = p.gearPlateT;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(GEAR_PLATE.len, p.gearWid, plateT), new THREE.MeshStandardMaterial({color: 0x8aa0b2, transparent: true, opacity: 0.25, depthWrite: false}));
  plate.position.set(GEAR_FRONT_X - GEAR_PLATE.len / 2, 0, spec.stack.zLowerTop + plateT / 2);
  put(plate, yawG, new THREE.Vector3(0, 0, 3.7));
  const shaftLen = 100 + ROTOR_SHIFT, shaftTip = GEAR_FRONT_X - FRAME_FROM_FRONT + SHAFT_OUT + ROTOR_SHIFT;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(p.shaftD / 2, p.shaftD / 2, shaftLen, 16), new THREE.MeshStandardMaterial({color: 0x667, metalness: 0.6, roughness: 0.3}));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(shaftTip - shaftLen / 2, 0, p.hubZ);
  gear.add(shaft);
  const tooth = new THREE.Mesh(new THREE.CylinderGeometry(GEAR_OD_80 / 2, GEAR_OD_80 / 2, 8, 32), new THREE.MeshStandardMaterial({color: 0x98a8b8}));
  tooth.rotation.z = Math.PI / 2;
  tooth.position.set(GEAR_FRONT_X - 30, 0, p.hubZ);
  gear.add(tooth);
  yawG.add(gear);

  const len = p.blade;
  const radial = new THREE.Vector3();
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3;
    radial.set(0, Math.sin(a), Math.cos(a));
    const blade = new THREE.Mesh(new THREE.BoxGeometry(3, 16, len), new THREE.MeshStandardMaterial({color: 0x1f7a4d, roughness: 0.55}));
    blade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), radial);
    blade.position.set(ROTOR_X, radial.y * (HUB_R + len / 2), p.hubZ + radial.z * (HUB_R + len / 2));
    yawG.add(blade);
  }
  const fin = new THREE.Mesh(new THREE.BoxGeometry(p.tailLen, p.tailThick, p.tailH), new THREE.MeshStandardMaterial({color: 0xe09a3e, transparent: true, opacity: 0.92}));
  fin.position.set(-p.tailArm, 0, (spec.tailTop + spec.tailBot) / 2);
  yawG.add(fin);
  addScrews();
}

function screwGroup(shankR, shankLen, headR, headH, up) {
  const metal = new THREE.MeshStandardMaterial({color: 0x9aa3ad, metalness: 0.55, roughness: 0.35});
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(shankR, shankR, shankLen, 20), metal);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(headR, headR, headH, 20), metal);
  shank.rotation.x = Math.PI / 2;
  head.rotation.x = Math.PI / 2;
  const dir = up ? 1 : -1;
  shank.position.z = dir * (shankLen / 2);
  head.position.z = -dir * (headH / 2);
  const g = new THREE.Group();
  g.add(shank, head);
  return g;
}

function addScrews() {
  const st = spec.stack;
  const showLock = $('#lockbolts').checked;
  const r = TURN.boltR / Math.SQRT2;
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const bolt = screwGroup(2, BOLT_LOWER, 4, 2.4, false);
    bolt.position.set(sx * r, sy * r, st.zTurnBot + FRAME_STEEL);
    put(bolt, fixedG, new THREE.Vector3(0, 0, 1.75));
  }
  for (const [x, y] of [[TURN.boltR, 0], [-TURN.boltR, 0], [0, TURN.boltR], [0, -TURN.boltR]]) {
    const bolt = screwGroup(2, BOLT_UPPER, 4, 2.4, true);
    bolt.position.set(x, y, st.zUpperBot - FRAME_STEEL);
    put(bolt, yawG, new THREE.Vector3(0, 0, 2.4));
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const bolt = screwGroup(2, BOLT_D1, 4, 2.4, false);
    bolt.position.set(sx * LOCK_C, sy * LOCK_C, st.zLowerTop);
    bolt.visible = !showLock;
    bolt.userData.redBolt = true;
    put(bolt, yawG, new THREE.Vector3(0, 0, 3.05));
  }
  for (const lx of [15, 175]) for (const sy of [1, -1]) {
    const bolt = screwGroup(2, BOLT_GEAR, 4, 2.4, false);
    bolt.position.set(GEAR_FRONT_X - lx, sy * 40, st.zGearTop);
    put(bolt, yawG, new THREE.Vector3(0, 0, 3.7));
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const bolt = screwGroup(2.5, BOLT_LOCK, 5, 3.2, true);
    bolt.position.set(sx * LOCK_C, sy * LOCK_C, st.zL2Bot);
    bolt.visible = showLock;
    bolt.userData.lockBolt = true;
    put(bolt, fixedG, new THREE.Vector3(0, 0, 0.55));
  }
}

function applyPose() {
  const yaw = (+$('#yaw').value) * Math.PI / 180;
  const ex = (+$('#explode').value) / 100;
  yawG.rotation.z = yaw;
  for (const g of [fixedG, yawG]) for (const o of g.children) {
    if (!o.userData.home) continue;
    o.position.copy(o.userData.home).addScaledVector(o.userData.explode, ex * 160);
  }
  $('#yawv').textContent = `${$('#yaw').value}°`;
  if (spec) {
    $('#fig-side').innerHTML = sideView(spec, +$('#yaw').value);
    $('#fig-top').innerHTML = topView(spec, +$('#yaw').value);
  }
}

function fit() {
  const target = new THREE.Vector3(0, 0, 480);
  camera.position.set(900, -1100, 700);
  controls.target.copy(target);
  controls.update();
}
function resize() {
  const w = holder.clientWidth || 640, h = holder.clientHeight || 460;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(holder);
resize();
renderer.setAnimationLoop(() => renderer.render(scene, camera));
$('#fit').onclick = fit;
$('#yaw').oninput = applyPose;
$('#explode').oninput = applyPose;
$('#lockbolts').onchange = () => {
  const on = $('#lockbolts').checked;
  for (const g of [fixedG, yawG]) for (const o of g.children) {
    if (o.userData.lockBolt) o.visible = on;
    if (o.userData.redBolt) o.visible = !on;
  }
};
let playing = false, playDir = 1;
$('#yawplay').onclick = () => { playing = !playing; $('#yawplay').textContent = playing ? '停止' : '播放掃掠'; };
setInterval(() => {
  if (!playing) return;
  const el = $('#yaw');
  let v = +el.value + playDir * 2;
  if (v > 180) v -= 360;
  if (v < -180) v += 360;
  el.value = v;
  applyPose();
}, 40);

function save(data, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], {type}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
$('#laser-btns').onclick = e => {
  const b = e.target.closest('[data-svg]');
  if (!b || !sheets) return;
  const sh = sheets.groups.flatMap(g => g.sheets).find(s => s.id === b.dataset.svg);
  if (!sh) return;
  const name = `雷切${sh.thick}mm_第${sh.id.split('-')[1]}張_${sh.w}x${sh.h}.svg`;
  save(new TextEncoder().encode(sh.svg), name, 'image/svg+xml');
};
document.querySelectorAll('[data-stl]').forEach(b => b.onclick = () => {
  if (!printed) return;
  const k = b.dataset.stl;
  save(binarySTL(printed[k].solid, 'wind-stand'), `${printed[k].name}.stl`, 'model/stl');
});
applyAuto();
syncForm();
paint2d();
window.__wsd = {
  VERSION, compute, autoFit, referenceCalcD, edgeCheck, state, camera, controls, THREE,
  set(patch) {
    if (patch.blade != null || patch.hubZ != null) autoOn = false;
    Object.assign(state, patch);
    if (patch.auto) { autoOn = true; applyAuto(); }
    syncForm();
    rebuild();
  },
  pose(yaw) { $('#yaw').value = yaw; applyPose(); },
};
window.__ready = false;
Module({locateFile: () => new URL('manifold.wasm', document.baseURI).href}).then(lib => {
  lib.setup();
  M = lib;
  rebuild();
  window.__ready = true;
  window.__wsd.M = M;
}).catch(e => {
  $('#summary').insertAdjacentHTML('beforeend', `<div class="warn">幾何引擎載入失敗：${e.message}</div>`);
});
