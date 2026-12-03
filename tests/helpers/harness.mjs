import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import selfsigned from "selfsigned";

export const ROOT = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../.."
);
export const ROOM = "room.chuo-u.ac.jp";
export const IDP = "gakunin-idp.c.chuo-u.ac.jp";
export const EVIL = "evil.example";
export const SYLLABUS = "syllabus.chuo-u.ac.jp";

// ブランド版のChromeは --load-extension を無視するため、Edgeを優先する
const BROWSER_CANDIDATES = {
    win32: [
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "C:/Program Files/Microsoft/Edge/Application/msedge.exe"
    ],
    darwin: [
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
    ],
    linux: ["/usr/bin/microsoft-edge", "/usr/bin/chromium"]
};

export function findBrowser() {
    const candidates = [
        process.env.BROWSER_PATH,
        ...(BROWSER_CANDIDATES[process.platform] || [])
    ].filter(Boolean);
    const found = candidates.find((candidate) => fs.existsSync(candidate));
    if (!found) {
        throw new Error(
            "拡張機能を読み込めるブラウザが見つかりません。BROWSER_PATH にEdgeかChromiumのパスを指定してください"
        );
    }
    return found;
}

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function until(condition, timeoutMs = 12000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
        if (await condition()) return true;
        await wait(150);
    }
    return false;
}

export const closePage = (page) =>
    Promise.race([page.close().catch(() => {}), wait(3000)]);

export const tempDir = (prefix) =>
    fs.mkdtempSync(path.join(os.tmpdir(), `manaba-customizer-${prefix}-`));

// テスト用に一部を書き換えた拡張機能のコピーを作る
export function copyExtension(transform = () => {}) {
    const dir = tempDir("ext");
    const skipped = new Set([".git", "node_modules", "dist", "tests"]);
    for (const entry of fs.readdirSync(ROOT)) {
        if (skipped.has(entry)) continue;
        fs.cpSync(path.join(ROOT, entry), path.join(dir, entry), {
            recursive: true
        });
    }
    transform(dir);
    return dir;
}

// 大学のホストを装う模擬HTTPSサーバー (実際の大学には接続しない)
export async function startServer(handler) {
    const pems = selfsigned.generate([{ name: "commonName", value: ROOM }], {
        days: 2,
        keySize: 2048
    });
    const server = https.createServer(
        { key: pems.private, cert: pems.cert },
        (req, res) => {
            const host = (req.headers.host || "").split(":")[0];
            handler(req, res, {
                host,
                url: new URL(req.url, `https://${host}`),
                cookies: parseCookies(req.headers.cookie)
            });
        }
    );
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    return {
        port: server.address().port,
        close: () => new Promise((resolve) => server.close(resolve))
    };
}

function parseCookies(header = "") {
    return Object.fromEntries(
        header
            .split("; ")
            .filter(Boolean)
            .map((cookie) => {
                const index = cookie.indexOf("=");
                return [cookie.slice(0, index), cookie.slice(index + 1)];
            })
    );
}

export function readBody(req) {
    return new Promise((resolve) => {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => resolve(new URLSearchParams(body)));
    });
}

export function sendHtml(res, html, headers = {}) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...headers });
    res.end(html);
}

export function redirect(res, location, headers = {}) {
    res.writeHead(302, { Location: location, ...headers });
    res.end();
}

const isExtensionWorker = (worker) =>
    worker.url().endsWith("/src/background/background.js");

// 拡張機能を読み込んだブラウザを起動する
export async function launchBrowser({
    port,
    extensionPath = ROOT,
    profileDir = tempDir("profile")
} = {}) {
    const hostRules = port
        ? [ROOM, IDP, EVIL, SYLLABUS].map(
              (host) => `MAP ${host} 127.0.0.1:${port}`
          )
        : [];
    const context = await chromium.launchPersistentContext(profileDir, {
        executablePath: findBrowser(),
        headless: true,
        ignoreHTTPSErrors: true,
        acceptDownloads: true,
        ignoreDefaultArgs: [
            "--disable-extensions",
            "--disable-component-extensions-with-background-pages"
        ],
        args: [
            `--disable-extensions-except=${extensionPath}`,
            `--load-extension=${extensionPath}`,
            `--host-resolver-rules=${[...hostRules, "MAP * ~NOTFOUND", "EXCLUDE 127.0.0.1"].join(", ")}`,
            "--ignore-certificate-errors"
        ]
    });
    const worker =
        context.serviceWorkers().find(isExtensionWorker) ||
        (await context.waitForEvent("serviceworker", {
            predicate: isExtensionWorker,
            timeout: 20000
        }));
    await wait(800);

    return {
        context,
        worker,
        extensionId: worker.url().split("/")[2],
        close: () =>
            Promise.race([context.close().catch(() => {}), wait(5000)])
    };
}
