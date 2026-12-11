// index.html を1コマずつ撮影し、ffmpeg で MP4 にする
// 使い方: node render.mjs [出力.mp4] [--from 秒] [--to 秒] [--fps 30] [--workers 並列数] [--still 秒,秒,...] [--timemap 対応表.json]
//   --workers を付けると、区間を分けて複数のブラウザで同時に撮り、最後につなぐ (撮影はブラウザ1つでは1コマずつしか進まないため)
//   --still を付けると、動画は作らず、その時点の静止画を frames/ に保存する (確認用)
//   --timemap を付けると、対応表に従って場面ごとに再生の速さを変える (読み上げ版。build_narrated.py が作る)
// ブラウザは、Windows では入っている Edge、それ以外では playwright の Chromium (npx playwright install chromium) を使う
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const output = resolve(args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) ?? join(here, 'out', 'demo_silent.mp4'));
const fps = Number(option('--fps', 30));
const from = Number(option('--from', 0));
const to = Number(option('--to', 110));
const workers = Number(option('--workers', 1));
const stills = option('--still', null)?.split(',').map(Number);
// 対応表: 出力の [n0, n1] 秒に、index.html の [o0, o1] 秒を引き伸ばして当てる
const timemap = option('--timemap', null) && JSON.parse(readFileSync(option('--timemap'), 'utf8'));
const toOriginal = n => {
  if (!timemap) return n;
  const seg = timemap.segments.find(s => n < s.n1) ?? timemap.segments.at(-1);
  return seg.o0 + (Math.min(n, seg.n1) - seg.n0) * (seg.o1 - seg.o0) / (seg.n1 - seg.n0);
};
const end = timemap ? timemap.total : to;

const run = (command, commandArgs, input) => new Promise((ok, fail) => {
  const child = spawn(command, commandArgs, { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'inherit'] });
  child.on('close', code => (code === 0 ? ok() : fail(new Error(`${command} が終了コード ${code} で止まりました`))));
  if (input) input(child.stdin);
});

async function openPage() {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(pathToFileURL(join(here, 'index.html')).href);
  await page.evaluate(() => document.fonts.ready);
  // アイコンフォントは使われてから読み込まれるため、全場面を一度表示してから待つ
  for (let t = 0; t < to; t += 2) await page.evaluate(s => window.seek(s), t);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return { browser, page };
}

// [first, last) 番目のコマを撮り、file に書き出す
async function renderFrames(first, last, file, log) {
  const { browser, page } = await openPage();
  await run('ffmpeg', [
    '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow', '-movflags', '+faststart', file,
  ], async stdin => {
    for (let i = first; i < last; i++) {
      await page.evaluate(s => window.seek(s), toOriginal(from + i / fps));
      const png = await page.screenshot({ type: 'png' });
      if (!stdin.write(png)) await new Promise(r => stdin.once('drain', r));
      if (log && (i - first) % (fps * 5) === 0) console.log(`${((i - first) / (last - first) * 100).toFixed(0)}%`);
    }
    stdin.end();
  });
  await browser.close();
}

if (stills) {
  const { browser, page } = await openPage();
  mkdirSync(join(here, 'frames'), { recursive: true });
  for (const t of stills) {
    await page.evaluate(s => window.seek(s), t);
    await page.screenshot({ path: join(here, 'frames', `t${String(t).padStart(6, '0')}.png`) });
  }
  console.log(`静止画 ${stills.length} 枚を frames/ に保存しました`);
  await browser.close();
  process.exit(0);
}

mkdirSync(dirname(output), { recursive: true });
const total = Math.round((end - from) * fps);
if (workers <= 1) {
  await renderFrames(0, total, output, true);
} else {
  // 区間ごとに別のファイルへ撮り、同じ設定で圧縮しているので再圧縮せずにつなぐ
  const parts = join(dirname(output), `.parts_${basename(output, '.mp4')}`);
  mkdirSync(parts, { recursive: true });
  const size = Math.ceil(total / workers);
  const files = [];
  const jobs = [];
  for (let w = 0; w < workers && w * size < total; w++) {
    const file = join(parts, `part${String(w).padStart(2, '0')}.mp4`);
    files.push(file);
    jobs.push(renderFrames(w * size, Math.min(total, (w + 1) * size), file, w === 0));
  }
  await Promise.all(jobs);
  const list = join(parts, 'list.txt');
  writeFileSync(list, files.map(f => `file '${f.replaceAll('\\', '/')}'`).join('\n'));
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', output]);
  rmSync(parts, { recursive: true, force: true });
}
console.log(`書き出しました: ${output}`);
