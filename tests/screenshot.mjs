import {spawn} from 'node:child_process';
import {mkdir, copyFile} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import {compute} from '../src/calc.mjs';
import {l2ZoneSvg, wireZoneSvg} from '../src/draw.mjs';

const port = 8765;
const root = new URL('../docs/', import.meta.url);
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {cwd: root.pathname, stdio: 'ignore'});
await new Promise(r => setTimeout(r, 400));

const outDir = '/tmp/wsd-shots';
await mkdir(outDir, {recursive: true});
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader'],
});
let fail = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fail++; };
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.setViewport({width: 1440, height: 900, deviceScaleFactor: 1});
  await page.goto(`http://127.0.0.1:${port}/index.html`, {waitUntil: 'networkidle0', timeout: 60000});
  await page.waitForFunction('window.__ready === true', {timeout: 60000});
  await new Promise(r => setTimeout(r, 400));
  ok(errors.length === 0, '頁面沒有例外：' + errors.join(' | '));
  const text = await page.$eval('#summary', el => el.innerText);
  ok(text.includes('2.74'), '畫面上有 calcD 對照 2.74');
  ok(/葉尖最大半徑/.test(text) && /安全係數/.test(text), '摘要有葉尖半徑與安全係數');
  const sf4 = await page.$eval('[data-k="sf4"]', el => el.textContent);
  ok(Number(sf4) < 1.5 && text.includes('未達 1.5'), `預設 4 m/s 係數 ${sf4}，頁面標未達 1.5`);
  const laserTitle = await page.$eval('#laser-title', el => el.textContent);
  const heading = await page.$eval('header h1', el => el.textContent);
  await (await page.$('header')).screenshot({path: `${outDir}/00-header.png`});
  ok(heading.includes('v1.2.12'), '頁首版本 ' + heading);
  ok(text.includes('出線孔') && text.includes('A3') && text.includes('對邊 7.6') && text.includes('10.05'), '摘要寫出出線孔與六角孔');
  ok(!text.includes('執行長') && !laserTitle.includes('執行長'), '頁面沒有不該出現的稱呼');
  ok(laserTitle.includes('7 mm 900×450 mm 共 1 張') && laserTitle.includes('5 mm 600×450 mm 共 1 張'), '排版標題 ' + laserTitle);
  ok(!text.includes('壁板長到'), '預設主軸高度沒有超出提示');
  ok(text.includes('440×440×7'), '摘要寫出底板 440×440×7');
  const total = await page.$eval('[data-k="total"]', el => el.textContent.trim());
  ok(total === '1631', '畫面上的整機重量 ' + total);
  ok(text.includes('2 片') && text.includes('總厚 10'), '摘要寫出兩片各 5 mm');
  const shots = [
    ['01-summary', '#summary'],
    ['02-3d', '#view-3d'],
    ['03-ortho', '#view-ortho'],
    ['04-chart', '#view-chart'],
    ['05-explode', '#view-explode'],
    ['06-laser', '#view-laser'],
  ];
  for (const [name, sel] of shots) {
    const el = await page.$(sel);
    await el.screenshot({path: `${outDir}/${name}.png`});
    ok(true, '截圖 ' + name);
  }
  const blocks = await page.$$('[data-sheet]');
  for (const el of blocks) {
    const id = await el.evaluate(n => n.dataset.sheet);
    await el.screenshot({path: `${outDir}/sheet-${id}.png`});
    ok(true, '截圖 板材 ' + id);
  }
  const previews = await page.evaluate(() => window.__wsd.sheets.groups.flatMap(g => g.sheets.map(s => ({id: s.id, svg: s.svg, w: s.w, h: s.h}))));
  for (const sh of previews) {
    const view = await browser.newPage();
    const pxW = Math.round(sh.w * 1.4);
    const pxH = Math.round(sh.h * 1.4);
    await view.setViewport({width: pxW + 24, height: pxH + 24, deviceScaleFactor: 1});
    const body = sh.svg.replace(/^<\?xml[^>]*>\s*/, '');
    await view.setContent(`<!doctype html><style>body{margin:12px;background:#fff} svg{width:${pxW}px;height:${pxH}px;display:block}</style>${body}`, {waitUntil: 'load'});
    await view.screenshot({path: `${outDir}/preview-${sh.id}.png`});
    await view.close();
    ok(true, '預覽 ' + sh.id);
  }
  const zoneSvg = wireZoneSvg(compute({}));
  const zw = Number(zoneSvg.match(/width="([\d.]+)mm"/)[1]);
  const zh = Number(zoneSvg.match(/height="([\d.]+)mm"/)[1]);
  const zonePage = await browser.newPage();
  const scale = 18;
  await zonePage.setViewport({width: Math.ceil(zw * scale) + 36, height: Math.ceil(zh * scale) + 36, deviceScaleFactor: 2});
  await zonePage.setContent(`<!doctype html><style>body{margin:16px;background:#fff}svg{width:${Math.round(zw * scale)}px;height:${Math.round(zh * scale)}px;display:block}</style>${zoneSvg.replace(/^<\?xml[^>]*>\s*/, '')}`, {waitUntil: 'load'});
  await zonePage.screenshot({path: `${outDir}/wire-zone.png`});
  await zonePage.close();
  ok(zoneSvg.includes('出線孔') && zoneSvg.includes('A2') && zoneSvg.includes('A3'), '出線孔放大圖');
  const l2Svg = l2ZoneSvg(compute({}));
  const lw = Number(l2Svg.match(/width="([\d.]+)mm"/)[1]);
  const lh = Number(l2Svg.match(/height="([\d.]+)mm"/)[1]);
  const l2Page = await browser.newPage();
  const l2Scale = 8;
  await l2Page.setViewport({width: Math.ceil(lw * l2Scale) + 36, height: Math.ceil(lh * l2Scale) + 36, deviceScaleFactor: 2});
  await l2Page.setContent(`<!doctype html><style>body{margin:16px;background:#fff}svg{width:${Math.round(lw * l2Scale)}px;height:${Math.round(lh * l2Scale)}px;display:block}</style>${l2Svg.replace(/^<\?xml[^>]*>\s*/, '')}`, {waitUntil: 'load'});
  await l2Page.screenshot({path: `${outDir}/l2-zone.png`});
  await l2Page.close();
  ok(l2Svg.includes('對邊') && l2Svg.includes('對角') && l2Svg.includes('八角方孔'), 'L2 六角孔放大圖');
  await page.evaluate(() => window.__wsd.pose(60));
  await new Promise(r => setTimeout(r, 200));
  await (await page.$('#fig-top')).screenshot({path: `${outDir}/07-yaw.png`});
  await page.evaluate(() => window.__wsd.set({blade: 450, hubZ: 520}));
  await page.waitForFunction(() => document.querySelector('#summary')?.innerText.includes('超出'), {timeout: 20000});
  const warn = await page.$eval('#summary', el => el.innerText);
  ok(warn.includes('超出') && /超出圓柱半徑\s+\d/.test(warn), '葉長 450 會紅字寫出超出多少');
  await (await page.$('#summary')).screenshot({path: `${outDir}/08-over.png`});
  await page.evaluate(() => window.__wsd.set({base: 500, blade: 415}));
  await page.waitForFunction(() => document.querySelector('#laser')?.innerText.includes('超出'), {timeout: 20000});
  const laserWarn = await page.$eval('#laser', el => el.innerText);
  ok(laserWarn.includes('超出') && laserWarn.includes('底板') && laserWarn.includes('900×450'), '底板 500 會寫出超出 7 mm 板');
  await (await page.$('#view-laser')).screenshot({path: `${outDir}/09-base-over.png`});
  await page.evaluate(() => window.__wsd.set({base: 440, blade: 415, shaftAbove: 600}));
  await page.waitForFunction(() => document.querySelector('#summary')?.innerText.includes('主軸離 A1 底板頂面'), {timeout: 20000});
  const shaftWarn = await page.$eval('#summary', el => el.innerText);
  ok(shaftWarn.includes('主軸離 A1 底板頂面') && shaftWarn.includes('壁板長到'), '主軸過高會提示壁板長度');
  await (await page.$('#summary')).screenshot({path: `${outDir}/10-shaft-over.png`});
  const canvas = await page.$('#canvas canvas');
  const blank = await canvas.evaluate(c => {
    const ctx = c.getContext('webgl2') || c.getContext('webgl');
    if (!ctx) return true;
    const pix = new Uint8Array(4);
    ctx.readPixels(c.width / 2, c.height / 2, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pix);
    return pix[3] === 0 && pix[0] === 0;
  }).catch(() => false);
  ok(!blank, '3D 畫布有畫到東西');
} finally {
  await browser.close();
  server.kill();
}
if (fail) { console.log(fail + ' 項失敗'); process.exit(1); }
console.log('截圖通過，檔案在 ' + outDir);
