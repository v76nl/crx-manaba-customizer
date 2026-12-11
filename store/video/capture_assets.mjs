// 動画に使うポップアップの画像を、実際の拡張機能から撮る
// 使い方: node store/video/capture_assets.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launchBrowser, wait } from "../../tests/helpers/harness.mjs";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "assets");
fs.mkdirSync(OUT, { recursive: true });

const browser = await launchBrowser();
try {
    for (const [name, settings] of [
        ["popup_on.png", { removeSaturday: true }],
        ["popup_off.png", { removeSaturday: false }]
    ]) {
        await browser.worker.evaluate((v) => chrome.storage.sync.set(v), settings);
        const page = await browser.context.newPage();
        // 動画で拡大しても文字がぼやけないよう、ページを2倍に拡大して 640×1200 で撮る
        await page.setViewportSize({ width: 640, height: 1200 });
        await page.goto(`chrome-extension://${browser.extensionId}/src/popup/popup.html`);
        await page.evaluate(() => (document.documentElement.style.zoom = "2"));
        await wait(800);
        await page.screenshot({ path: path.join(OUT, name) });
        await page.close();
        console.log(name);
    }
} finally {
    await browser.close();
}
