// インストール手順の画像 (1280×640) を作る
// GitHubのReleasesページと、Chromeの拡張機能の画面は本物を撮る。どちらも新しいブラウザで開くため、個人の情報は写らない。
// 画像には版の番号が入るので、新しい版を公開したら撮り直す。
// 使い方: node store/install/capture.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const OUT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(OUT_DIR, "../..");
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
const FOLDER = `manaba-customizer-v${version}`;
const RELEASE = `https://github.com/v76nl/crx-manaba-customizer/releases/tag/v${version}`;

const CANVAS = { width: 1280, height: 640 };
const SCREEN = { width: 780, height: 440 };
const BAR = 44;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "manaba-install-"));

// 配布するZIPと同じファイルだけを、展開後と同じ名前のフォルダに置く
const extension = path.join(temp, FOLDER);
fs.mkdirSync(extension);
for (const name of ["manifest.json", "icons", "src"]) {
    fs.cpSync(path.join(ROOT, name), path.join(extension, name), { recursive: true });
}

const context = await chromium.launchPersistentContext(path.join(temp, "profile"), {
    channel: "chrome",
    headless: false,
    locale: "ja-JP",
    colorScheme: "light",
    viewport: SCREEN,
    deviceScaleFactor: 2,
    args: ["--headless=new", "--lang=ja", "--enable-unsafe-extension-debugging"],
    ignoreDefaultArgs: ["--disable-extensions"]
});

const data = (buffer) => `data:image/png;base64,${buffer.toString("base64")}`;
// 囲む場所を、画面の中の位置で返す
async function boxOf(locator, pad = 6) {
    const b = await locator.boundingBox();
    return { x: b.x - pad, y: b.y - pad, width: b.width + pad * 2, height: b.height + pad * 2 };
}

const browserFrame = (url, image, marks = [], urlMark = 0) => `<div class="browser">
  <div class="bar"><i></i><i></i><i></i><span>${url}${urlMark ? `<b class="n">${urlMark}</b>` : ""}</span></div>
  <div class="view"><img src="${image}">${marks
      .map(
          ({ box, n }) =>
              `<div class="mark" style="left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px">${n ? `<b class="n">${n}</b>` : ""}</div>`
      )
      .join("")}</div></div>`;

const FOLDER_ICON = `<svg width="132" height="108" viewBox="0 0 132 108"><path d="M4 14h44l12 14h68v72H4z" fill="#e9b949"/><path d="M4 38h124v62H4z" fill="#f7d070"/></svg>`;
const ZIP_ICON = `<svg width="96" height="120" viewBox="0 0 96 120"><path d="M4 4h60l28 28v84H4z" fill="#fff" stroke="#94a3b8" stroke-width="3"/><path d="M64 4v28h28" fill="none" stroke="#94a3b8" stroke-width="3"/><path d="M30 6v62" stroke="#64748b" stroke-width="10" stroke-dasharray="7 6"/><rect x="22" y="72" width="16" height="24" fill="#64748b"/></svg>`;
const ARROW = `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#5ea832" stroke-width="2.5"><path d="M3 12h17M13 5l7 7-7 7"/></svg>`;

const compose = ({ step, title, body, stage }) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: ${CANVAS.width}px; height: ${CANVAS.height}px; background: #fff; color: #0f172a; font-family: "BIZ UDPGothic", "Yu Gothic UI", "Meiryo", sans-serif; overflow: hidden; }
  .copy { position: absolute; left: 56px; top: 0; bottom: 0; width: 344px; display: flex; flex-direction: column; justify-content: center; }
  .step { font-size: 26px; font-weight: 700; color: #3f7a1f; }
  .rule { width: 40px; height: 4px; background: #5ea832; margin: 12px 0 24px; }
  h1 { font-size: 32px; line-height: 1.4; margin: 0 0 20px; word-break: auto-phrase; }
  p { font-size: 17px; line-height: 1.8; margin: 0 0 8px; color: #475569; word-break: auto-phrase; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
  li { display: flex; gap: 12px; font-size: 17px; line-height: 28px; color: #334155; word-break: auto-phrase; }
  .n { flex: none; width: 28px; height: 28px; border-radius: 50%; background: #3f7a1f; color: #fff; font: 700 16px/28px Arial, sans-serif; text-align: center; }
  .stage { position: absolute; left: 440px; top: 0; width: 840px; bottom: 0; background: #f1f5f9; display: flex; align-items: center; justify-content: center; }
  .browser { width: ${SCREEN.width}px; background: #fff; box-shadow: 0 12px 40px rgba(15, 23, 42, 0.18); }
  .bar { height: ${BAR}px; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: #e2e8f0; }
  .bar i { width: 10px; height: 10px; border-radius: 50%; background: #94a3b8; }
  .bar span { position: relative; flex: 1; height: 28px; margin-left: 10px; padding: 0 14px; background: #fff; font: 15px/28px "Segoe UI", sans-serif; color: #334155; display: flex; align-items: center; gap: 12px; white-space: nowrap; overflow: hidden; }
  .view { position: relative; height: ${SCREEN.height}px; }
  .view img { display: block; width: 100%; height: 100%; }
  .mark { position: absolute; border: 3px solid #5ea832; }
  .mark .n { position: absolute; top: 100%; left: 50%; margin: 6px 0 0 -14px; }
  .files { display: flex; align-items: center; gap: 44px; }
  .file { width: 270px; display: grid; justify-items: center; gap: 20px; font: 17px/1.5 "Segoe UI", "Yu Gothic UI", sans-serif; color: #334155; }
  .place { background: #fff; box-shadow: 0 12px 40px rgba(15, 23, 42, 0.14); width: 340px; }
  .place header { padding: 14px 20px; border-bottom: 1px solid #e2e8f0; font: 700 17px/1.5 "Yu Gothic UI", sans-serif; }
  .place .file { width: 100%; padding: 44px 0 36px; }
  .pick { position: absolute; right: 54px; bottom: 36px; display: flex; align-items: center; gap: 14px; padding: 14px 20px 14px 14px; background: #fff; border: 3px solid #5ea832; font: 17px/1 "Segoe UI", sans-serif; color: #334155; }
  .pick svg { width: 44px; height: 36px; }
</style></head><body>
<div class="copy"><div class="step">${step} / 4</div><div class="rule"></div><h1>${title}</h1>${body}</div>
<div class="stage">${stage}</div></body></html>`;

const list = (...items) => `<ol>${items.map((t, i) => `<li><b class="n">${i + 1}</b><span>${t}</span></li>`).join("")}</ol>`;

try {
    const page = await context.newPage();

    // 1. ダウンロード
    await page.goto(RELEASE);
    const zip = page.locator(`a[href$="/${FOLDER}.zip"]`).first();
    // Assetsの一覧は、近くまでスクロールすると読み込まれる
    await page.locator('include-fragment[src*="expanded_assets"]').scrollIntoViewIfNeeded();
    await zip.waitFor();
    await zip.evaluate((el) => scrollTo(0, scrollY + el.getBoundingClientRect().top - 190));
    await page.addStyleTag({ content: "::-webkit-scrollbar { display: none; }" });
    await page.waitForTimeout(800);
    const download = { image: data(await page.screenshot()), box: await boxOf(zip) };

    // 3. 読み込む
    await page.goto("chrome://extensions/");
    const devMode = page.locator("#devMode");
    await devMode.click();
    await page.mouse.move(400, 400);
    await page.waitForTimeout(800);
    const load = {
        image: data(await page.screenshot()),
        toggle: await boxOf(devMode),
        button: await boxOf(page.locator("#loadUnpacked"))
    };

    // 4. 完了
    const cdp = await context.browser().newBrowserCDPSession();
    await cdp.send("Extensions.loadUnpacked", { path: extension });
    const card = page.locator("extensions-item").first();
    await card.waitFor();
    await page.waitForTimeout(800);
    const done = { image: data(await page.screenshot()), toggle: await boxOf(card.locator("#enableToggle")) };

    const images = {
        "1-download": {
            step: 1,
            title: "ZIPファイルをダウンロード",
            body: `<p>GitHubのReleasesページを開き、Assetsにある、緑の枠のファイルを押します。</p>`,
            stage: browserFrame("github.com/v76nl/crx-manaba-customizer/releases", download.image, [{ box: download.box }])
        },
        "2-extract": {
            step: 2,
            title: "展開して、消さない場所に置く",
            body: `<p>Windowsは右クリックして「すべて展開」、Macはダブルクリックします。</p><p>できたフォルダを、ドキュメントなどに移します。フォルダを消すと動かなくなるためです。</p>`,
            stage: `<div class="files"><div class="file">${ZIP_ICON}${FOLDER}.zip</div>${ARROW}<div class="place"><header>ドキュメント</header><div class="file">${FOLDER_ICON}${FOLDER}</div></div></div>`
        },
        "3-load": {
            step: 3,
            title: "Chromeに読み込む",
            body: list(
                "chrome://extensions/ を開く",
                "デベロッパー モードをオンにする",
                "「パッケージ化されていない拡張機能を読み込む」を押す",
                "展開したフォルダを選ぶ"
            ),
            stage: `${browserFrame("chrome://extensions/", load.image, [
                { box: load.toggle, n: 2 },
                { box: load.button, n: 3 }
            ], 1)}<div class="pick"><b class="n">4</b>${FOLDER_ICON}${FOLDER}</div>`
        },
        "4-done": {
            step: 4,
            title: "オンになっていれば完了",
            body: "<p>一覧に manaba Customizer が表示されます。manabaを開いていたら、再読み込みしてください。</p>",
            stage: browserFrame("chrome://extensions/", done.image, [{ box: done.toggle }])
        }
    };

    const sheet = await context.newPage();
    await sheet.setViewportSize(CANVAS);
    for (const [name, image] of Object.entries(images)) {
        await sheet.setContent(compose(image));
        await sheet.waitForTimeout(300);
        await sheet.screenshot({ path: path.join(OUT_DIR, `${name}.png`) });
        console.log(`${name}.png`);
    }
} finally {
    await context.close();
    fs.rmSync(temp, { recursive: true, force: true });
}
