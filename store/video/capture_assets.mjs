// 動画に使うポップアップとコースの画面を、実際の拡張機能から撮る
// 使い方: node store/video/capture_assets.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOM, launchBrowser, sendHtml, startServer, wait } from "../../tests/helpers/harness.mjs";
import { coursePage } from "../screenshots/course_page.mjs";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "assets");
fs.mkdirSync(OUT, { recursive: true });

const server = await startServer((req, res) => sendHtml(res, coursePage(101, { zoom: 2 })));
const browser = await launchBrowser({ port: server.port });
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

    // コースの画面。シラバスのリンクが現れる前と後を、動画の表示の2倍の大きさで撮る
    const page = await browser.context.newPage();
    await page.setViewportSize({ width: 1079 * 2, height: 719 * 2 });
    await page.goto(`https://${ROOM}/ct/course_101`);
    const link = page.locator(".manaba-syllabus-link");
    await link.waitFor();
    await page.screenshot({ path: path.join(OUT, "course_link.png") });
    const box = await link.boundingBox();
    console.log("リンクの中心", (box.x + box.width / 2) / 2, (box.y + box.height / 2) / 2);
    await link.evaluate((el) => (el.style.visibility = "hidden"));
    await page.screenshot({ path: path.join(OUT, "course.png") });
    await page.close();
} finally {
    await browser.close();
    await server.close();
}
