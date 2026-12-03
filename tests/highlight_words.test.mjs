import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import {
    ROOM,
    closePage,
    copyExtension,
    launchBrowser,
    sendHtml,
    startServer,
    tempDir,
    wait
} from "./helpers/harness.mjs";

const V110_DEFAULT = "誤っている\n誤り\n間違っている\n間違い";
const V111_DEFAULT = `${V110_DEFAULT}\n正しくない\nふさわしくない`;
const CURRENT_DEFAULT = `${V111_DEFAULT}\n適切でない\n適切ではない`;

let server;

before(async () => {
    server = await startServer((req, res) =>
        sendHtml(
            res,
            `<!doctype html><title>q</title><body>
<p id="a">次のうち正しくないものを選べ</p>
<p id="b">最もふさわしくない語を選べ</p>
<p id="c">次のうち誤りを選べ</p>
<p id="d">正しいものを選べ</p>
<p id="e">説明として適切でないものを選択せよ</p>
<p id="f">利点として適切ではないものを選択せよ</p>`
        )
    );
});

after(async () => {
    await server?.close();
});

test("初期の語句で、否定形の設問を強調する", async () => {
    const browser = await launchBrowser({ port: server.port });
    const page = await browser.context.newPage();
    await page.goto(`https://${ROOM}/ct/question`, { timeout: 15000 });
    await wait(1500);
    const marks = await page.evaluate(() =>
        Object.fromEntries(
            ["a", "b", "c", "d", "e", "f"].map((id) => [
                id,
                [...document.querySelectorAll(`#${id} .manaba-customizer-highlight`)].map(
                    (m) => m.textContent
                )
            ])
        )
    );
    assert.deepEqual(marks, {
        a: ["正しくない"],
        b: ["ふさわしくない"],
        c: ["誤り"],
        d: [],
        e: ["適切でない"],
        f: ["適切ではない"]
    });
    await closePage(page);
    await browser.close();
});

test("更新時、初期値のままの語句には新しい語句を追加し、編集済みの語句は変えない", async () => {
    // 同じ場所の拡張機能をバージョンだけ上げて読み込み直し、更新を再現する
    const extensionPath = copyExtension();
    const manifestFile = path.join(extensionPath, "manifest.json");
    const manifest = fs.readFileSync(manifestFile, "utf8");
    const setVersion = (version) =>
        fs.writeFileSync(
            manifestFile,
            manifest.replace(/"version": "[\d.]+"/, `"version": "${version}"`)
        );
    const profileDir = tempDir("profile-update");
    const withBrowser = async (fn) => {
        const browser = await launchBrowser({ extensionPath, profileDir });
        await wait(700);
        try {
            return await fn(browser);
        } finally {
            await browser.close();
        }
    };
    const readWords = (browser) =>
        browser.worker.evaluate(
            async () => (await chrome.storage.sync.get("highlightWords")).highlightWords
        );

    setVersion("1.1.0");
    const firstId = await withBrowser(async (browser) => {
        await browser.worker.evaluate(
            (words) => chrome.storage.sync.set({ highlightWords: words }),
            V110_DEFAULT
        );
        return browser.extensionId;
    });

    // 1.1.0 と 1.1.1 の初期値のどちらからでも、今の初期値になる
    setVersion("1.1.1");
    const [secondId, fromV110] = await withBrowser(async (browser) => {
        const words = await readWords(browser);
        await browser.worker.evaluate(
            (words) => chrome.storage.sync.set({ highlightWords: words }),
            V111_DEFAULT
        );
        return [browser.extensionId, words];
    });
    assert.equal(secondId, firstId, "同じ拡張機能として更新されている");
    assert.equal(fromV110, CURRENT_DEFAULT);

    setVersion("1.2.0");
    const fromV111 = await withBrowser(async (browser) => {
        const words = await readWords(browser);
        await browser.worker.evaluate(() =>
            chrome.storage.sync.set({ highlightWords: "自分の語句" })
        );
        return words;
    });
    assert.equal(fromV111, CURRENT_DEFAULT);

    setVersion("1.2.1");
    assert.equal(await withBrowser(readWords), "自分の語句");
});
