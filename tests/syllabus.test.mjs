import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
    EVIL,
    ROOM,
    SYLLABUS,
    closePage,
    launchBrowser,
    sendHtml,
    startServer,
    until,
    wait
} from "./helpers/harness.mjs";

const MARKER = "#manaba-customizer";
const RESULTS_PATH = "/syllabus/conditions-result/";

// 実際のシラバス検索結果と同じ構造の行を返す
const row = (id, host = "") =>
    `<tr><td>文学部</td><td>憲法</td><td class="nowrap">前期</td><td>佐藤　修一郎</td>
<td class="nowrap">1年次配当</td><td class="nowrap">2単位</td>
<td class="nowrap"><a href="${host}/syllabus/detail/?id=${id}&ju_kamoku=x">詳細</a></td><td></td></tr>`;

const RESULTS = {
    one: { count: 1, rows: [row(100)] },
    two: { count: 2, rows: [row(200), row(201)] },
    none: { count: 0, rows: [] },
    external: { count: 1, rows: [row(300, `https://${EVIL}`)] }
};

function handle(req, res, { host, url }) {
    if (host === SYLLABUS && url.pathname === RESULTS_PATH) {
        const { count, rows } = RESULTS[url.searchParams.get("ju_kamoku")] || RESULTS.none;
        const body = count
            ? `<p class="kensuu"><strong>${count}</strong>件中1～${count}件を表示</p><table>${rows.join("")}</table>
<p class="kensuu"><strong>${count}</strong>件中1～${count}件を表示</p>`
            : "<p>あなたが指定した検索条件にあてはまるものがありませんでした。</p>";
        return sendHtml(res, `<!doctype html><title>results</title><body>${body}`);
    }
    if (host === SYLLABUS && url.pathname === "/syllabus/detail/") {
        return sendHtml(res, `<!doctype html><title>detail ${url.searchParams.get("id")}</title>detail`);
    }
    if (host === ROOM && url.pathname === "/ct/course_42") {
        return sendHtml(
            res,
            `<!doctype html><title>course</title><body>
<div class="pageheader-course-coursename"><a id="coursename" href="/ct/course_42">憲法</a><span class="coursecode">0042</span></div>
<div class="pageheader-course-courseteacher"><span class="courseteacher-name"><span>佐藤 修一郎</span></span></div>`
        );
    }
    sendHtml(res, `<!doctype html><title>other</title>other`);
}

let server;
let browser;

const resultsUrl = (keyword, marker = MARKER) =>
    `https://${SYLLABUS}${RESULTS_PATH}?search=search&ju_kamoku=${keyword}${marker}`;
const open = async (url) => {
    const page = await browser.context.newPage();
    await page.goto(url, { timeout: 15000 });
    return page;
};
const setSettings = (values) =>
    browser.worker.evaluate((v) => chrome.storage.sync.set(v), values);

before(async () => {
    server = await startServer(handle);
    browser = await launchBrowser({ port: server.port });
});

after(async () => {
    await browser?.close();
    await server?.close();
});

test("拡張機能のリンクから開き、結果が1件なら詳細を開く", async () => {
    const page = await open(resultsUrl("one"));
    assert.ok(await until(() => page.url().includes("/syllabus/detail/?id=100"), 5000), page.url());
    await closePage(page);
});

test("自動で詳細を開いたら通知を出し、通知から検索結果に戻れる", async () => {
    const page = await open(resultsUrl("one"));
    await until(() => page.url().includes("/syllabus/detail/?id=100"), 5000);
    const toast = page.locator("#manaba-customizer-toast-container .manaba-customizer-toast");
    await toast.waitFor({ timeout: 5000 });
    assert.ok((await toast.textContent()).includes("1件だけだったので詳細を開きました"));
    assert.equal(await toast.locator("svg").count(), 2, "先頭と操作のアイコン");

    await toast.locator("a", { hasText: "検索結果" }).click();
    assert.ok(await until(() => page.url().includes(RESULTS_PATH), 5000), page.url());
    await wait(1500);
    assert.ok(page.url().includes(RESULTS_PATH), "検索結果から再び自動で移動しない");
    assert.ok(!page.url().includes(MARKER));
    await closePage(page);
});

test("詳細ページを直接開いたときや再読み込みしたときは、通知を出さない", async () => {
    const page = await open(resultsUrl("one"));
    await until(() => page.url().includes("/syllabus/detail/?id=100"), 5000);
    await page.locator("#manaba-customizer-toast-container").waitFor({ timeout: 5000 });
    await page.reload();
    await wait(1500);
    assert.equal(await page.locator("#manaba-customizer-toast-container").count(), 0);

    await page.goto(`https://${SYLLABUS}/syllabus/detail/?id=555`);
    await wait(1500);
    assert.equal(await page.locator("#manaba-customizer-toast-container").count(), 0);
    await closePage(page);
});

test("結果が複数件なら検索結果のまま表示する", async () => {
    const page = await open(resultsUrl("two"));
    await wait(1500);
    assert.ok(page.url().includes(RESULTS_PATH));
    await closePage(page);
});

test("結果が0件なら何もしない", async () => {
    const page = await open(resultsUrl("none"));
    await wait(1500);
    assert.ok(page.url().includes(RESULTS_PATH));
    await closePage(page);
});

test("自分で検索したとき (目印なし) は詳細を開かない", async () => {
    const page = await open(resultsUrl("one", ""));
    await wait(1500);
    assert.ok(page.url().includes(RESULTS_PATH));
    await closePage(page);
});

test("シラバス以外のサイトへの詳細リンクには移動しない", async () => {
    const page = await open(resultsUrl("external"));
    await wait(1500);
    assert.ok(page.url().includes(SYLLABUS), page.url());
    await closePage(page);
});

test("設定がオフなら詳細を開かない", async () => {
    await setSettings({ openSingleSyllabus: false });
    const page = await open(resultsUrl("one"));
    await wait(1500);
    assert.ok(page.url().includes(RESULTS_PATH));
    await closePage(page);
    await setSettings({ openSingleSyllabus: true });
});

test("manabaのリンクを同じタブで開き、「戻る」でmanabaに戻れる", async () => {
    const page = await open(`https://${ROOM}/ct/course_42`);
    const link = page.locator(".manaba-syllabus-link");
    await link.waitFor({ timeout: 5000 });
    assert.ok((await link.getAttribute("href")).endsWith(MARKER));
    assert.equal(await link.getAttribute("target"), null);

    // 検索結果は1件にならない語で返るため、詳細へ移動させるために結果を差し替える
    await page.route(`https://${SYLLABUS}${RESULTS_PATH}*`, (route) =>
        route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: `<!doctype html><title>results</title><body>
<p class="kensuu"><strong>1</strong>件中1～1件を表示</p><table>${row(100)}</table>`
        })
    );
    await link.click();
    assert.ok(await until(() => page.url().includes("/syllabus/detail/?id=100"), 5000), page.url());
    await page.goBack();
    assert.ok(await until(() => page.url() === `https://${ROOM}/ct/course_42`, 5000), page.url());
    await closePage(page);
});

test("ポップアップと詳細設定から設定を切り替えられる", async () => {
    const errors = [];
    for (const [file, id] of [
        ["src/popup/popup.html", "openSingleSyllabus"],
        ["src/options/options.html", "optOpenSingleSyllabus"]
    ]) {
        const page = await browser.context.newPage();
        page.on("pageerror", (e) => errors.push(`${file}: ${e.message}`));
        await page.goto(`chrome-extension://${browser.extensionId}/${file}`);
        await page.waitForSelector(`#${id}`, { state: "attached" });
        await wait(300);
        assert.equal(await page.$eval(`#${id}`, (e) => e.checked), true);
        await page.$eval(`#${id}`, (e) => e.click());
        await wait(400);
        const saved = await browser.worker.evaluate(
            async () => (await chrome.storage.sync.get("openSingleSyllabus")).openSingleSyllabus
        );
        assert.equal(saved, false, file);
        await setSettings({ openSingleSyllabus: true });
        await closePage(page);
    }
    assert.deepEqual(errors, []);
});
