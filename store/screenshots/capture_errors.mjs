// ログインのエラー画面を、本物の画面から撮る (store/screenshots/errors/)
// ログインしていない新しいブラウザで開くため、個人の情報は写らない。
// 大学のロゴが入る上の帯は切り取り、エラーの部分だけを残す。
// 使い方: node store/screenshots/capture_errors.mjs
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { IDP, ROOM, findBrowser } from "../../tests/helpers/harness.mjs";

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "errors");
fs.mkdirSync(OUT_DIR, { recursive: true });
// wide は紹介動画、narrow はスクリーンショット (小さく載せても読めるように狭い幅で撮る)
const WIDE = { width: 830, y: 0, height: 553 };
// 小さく載せるため、文言のある所だけを撮る。y は (ロゴの帯を除いた) 上端からの位置
const NARROW = {
    redirect: { width: 470, y: 115, height: 215 },
    request: { width: 470, y: 55, height: 208 },
    timeout: { width: 470, y: 55, height: 144 }
};

// リダイレクトのループは本物のサーバーでは再現できないため、手元のサーバーで起こし、
// ブラウザが出す本物のエラー画面を撮る
const loop = http.createServer((req, res) => {
    res.writeHead(302, { Location: `http://${ROOM}/ct/home` });
    res.end();
});
await new Promise((resolve) => loop.listen(0, "127.0.0.1", resolve));

async function capture(name, url, launchOptions) {
    const browser = await chromium.launch(launchOptions);
    await shoot(browser, name, url, "wide", WIDE);
    await shoot(browser, name, url, "narrow", NARROW[name]);
    await browser.close();
}

async function shoot(browser, name, url, size, view) {
    const page = await browser.newPage({
        locale: "ja-JP",
        viewport: { width: view.width, height: 800 },
        deviceScaleFactor: 2
    });
    await page.goto(url).catch(() => {});
    await page.waitForTimeout(1500);
    // サーバーの記録と照合できる番号は、載せる必要がないので消す
    await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            node.textContent = node.textContent.replace(/Error ID:\s*\w+/, "");
        }
        if (/Error ID/.test(document.body.innerText)) throw new Error("Error ID が残っています");
    });
    // ロゴのある帯より下だけを撮る
    const top = await page.evaluate(() => {
        const header = document.querySelector("header");
        return header ? Math.ceil(header.getBoundingClientRect().bottom) : 0;
    });
    const file = `${name}-${size}.png`;
    await page.screenshot({
        path: path.join(OUT_DIR, file),
        clip: { x: 0, y: top + view.y, width: view.width, height: view.height }
    });
    await page.close();
    console.log(file);
}

const edge = { executablePath: findBrowser(), args: ["--lang=ja"] };
try {
    await capture("redirect", `http://${ROOM}/ct/home`, {
        channel: "chrome",
        args: ["--lang=ja", `--host-resolver-rules=MAP ${ROOM} 127.0.0.1:${loop.address().port}`]
    });
    await capture("request", `https://${IDP}/saml/saml2/idp/SSOService.php?RequestID=_0&RelayState=ss%3Amem%3A0`, edge);
    await capture("timeout", `https://${IDP}/sso/timeout.cgi`, edge);
} finally {
    loop.close();
}
