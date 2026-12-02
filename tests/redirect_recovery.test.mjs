import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import {
    EVIL,
    IDP,
    ROOM,
    closePage,
    launchBrowser,
    redirect,
    sendHtml,
    startServer,
    until,
    wait
} from "./helpers/harness.mjs";

const TARGET = `https://${ROOM}/ct/course_123?tab=news`;
const FALLBACK = `https://${ROOM}/ct/home_library_query`;

// healthy: 正常 / stale-sso: IdPの古いCookieでループ / stale-shib: manaba側の古いCookieでループ / forever: 常にループ
let mode = "healthy";
let logoutCalls = 0;
let server;
let browser;

function handle(req, res, { host, url, cookies }) {
    if (host === IDP && url.pathname === "/sso/timeout.cgi") {
        logoutCalls++;
        return sendHtml(res, "logged out", {
            "Set-Cookie":
                "samsessid=; domain=c.chuo-u.ac.jp; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT"
        });
    }
    if (host === EVIL && url.pathname.startsWith("/r/")) {
        const left = Number(url.pathname.split("/")[2]);
        return redirect(
            res,
            left > 0 ? `https://${EVIL}/r/${left - 1}` : `https://${ROOM}/bounce-once`
        );
    }
    if (host === ROOM && url.pathname === "/bounce-once") {
        return redirect(res, `https://${ROOM}/ct/landing`);
    }
    if (mode === "forever") {
        return redirect(
            res,
            host === ROOM ? `https://${IDP}/saml/loop` : `https://${ROOM}/ct/bounce`
        );
    }
    if (mode !== "healthy") {
        const ret = url.searchParams.get("ret");
        const toIdp = (target) =>
            `https://${IDP}/saml/sso?ret=${encodeURIComponent(target)}`;
        if (host === IDP) {
            const stale = cookies.samsessid === "stale";
            if (url.pathname === "/saml/sso") {
                return redirect(
                    res,
                    stale ? ret : `https://${ROOM}/ct/acs?ret=${encodeURIComponent(ret)}`
                );
            }
            if (stale) return redirect(res, `https://${ROOM}/ct/bounce`);
        } else {
            if (url.pathname === "/ct/acs") {
                if (cookies._shibsession_abc === "stale") return redirect(res, toIdp(ret));
                return redirect(res, ret, { "Set-Cookie": "room_session=1; path=/; secure" });
            }
            if (!cookies.room_session) {
                return redirect(res, toIdp(`https://${ROOM}${url.pathname}${url.search}`));
            }
        }
    }
    sendHtml(res, "<title>ok</title>ok");
}

const seedCookies = (list) =>
    browser.context.addCookies(
        list.map(([name, domain, httpOnly = true]) => ({
            name,
            value: "stale",
            domain,
            path: "/",
            secure: true,
            httpOnly,
            sameSite: "Lax"
        }))
    );
const cookieNames = async () =>
    (await browser.context.cookies()).map((c) => `${c.name}@${c.domain}`);
const isOkPage = async (page, url) =>
    page.url() === url && (await page.title().catch(() => "")) === "ok";
const open = async (url) => {
    const page = await browser.context.newPage();
    await page.goto(url, { timeout: 15000 }).catch(() => {});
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

beforeEach(async () => {
    mode = "healthy";
    logoutCalls = 0;
    await browser.context.clearCookies();
    await browser.worker.evaluate(async () => {
        await chrome.storage.session.clear();
        await chrome.storage.local.remove("redirectRecoveryLog");
        await chrome.storage.sync.set({ enabled: true, autoRecoverRedirectLoop: true });
    });
});

test("IdPの古いCookieによるループは1段階目で復旧し、元のURLへ戻る", async () => {
    mode = "stale-sso";
    await seedCookies([
        ["samsessid", ".c.chuo-u.ac.jp"],
        ["keep_me", ".c.chuo-u.ac.jp", false],
        ["unrelated", ROOM, false]
    ]);
    const page = await open(TARGET);
    assert.ok(await until(() => isOkPage(page, TARGET)), page.url());
    assert.equal(logoutCalls, 1);
    const names = await cookieNames();
    assert.ok(!names.some((c) => c.startsWith("samsessid")));
    assert.ok(names.includes("keep_me@.c.chuo-u.ac.jp"));
    assert.ok(names.includes(`unrelated@${ROOM}`));
    await closePage(page);
});

test("manaba側の古いCookieによるループは2段階目で復旧する", async () => {
    mode = "stale-shib";
    await seedCookies([
        ["_shibsession_abc", ROOM],
        ["_opensaml_req_x", ROOM],
        ["SimpleSAMLSessionID", IDP],
        ["keep_room", ROOM, false]
    ]);
    const page = await open(TARGET);
    assert.ok(await until(() => isOkPage(page, TARGET)), page.url());
    assert.equal(logoutCalls, 2);
    const names = await cookieNames();
    assert.ok(!names.some((c) => /_shibsession_|_opensaml_req_|SimpleSAML/.test(c)));
    assert.ok(names.includes(`keep_room@${ROOM}`));

    const log = await browser.worker.evaluate(
        async () => (await chrome.storage.local.get("redirectRecoveryLog")).redirectRecoveryLog
    );
    const serialized = JSON.stringify(log);
    assert.ok(!serialized.includes("stale"), "Cookieの値を記録しない");
    assert.ok(!serialized.includes("tab=news"), "URLのクエリを記録しない");
    await closePage(page);
});

test("直らないループは2回で諦め、アイコンに失敗を表示する", async () => {
    mode = "forever";
    const page = await open(TARGET);
    await until(() => logoutCalls >= 2);
    await wait(4000);
    assert.equal(logoutCalls, 2);
    const badges = await browser.worker.evaluate(async () => {
        const tabs = await chrome.tabs.query({});
        return Promise.all(tabs.map((t) => chrome.action.getBadgeText({ tabId: t.id })));
    });
    assert.ok(badges.includes("!"), JSON.stringify(badges));
    await closePage(page);
});

test("設定がオフなら復旧しない", async () => {
    mode = "forever";
    await setSettings({ autoRecoverRedirectLoop: false });
    const page = await open(TARGET);
    await wait(2500);
    assert.equal(logoutCalls, 0);
    await closePage(page);
});

test("拡張機能全体がオフなら復旧しない", async () => {
    mode = "forever";
    await setSettings({ enabled: false });
    const page = await open(TARGET);
    await wait(2500);
    assert.equal(logoutCalls, 0);
    await closePage(page);
});

test("戻り先が分からないときはhome_library_queryへ戻る", async () => {
    mode = "stale-sso";
    await seedCookies([["samsessid", ".c.chuo-u.ac.jp"]]);
    const page = await open(`https://${IDP}/sso/timeout-entry`);
    assert.ok(await until(() => page.url() === FALLBACK), page.url());
    await closePage(page);
});

test("外部サイトから誘導したリダイレクトではログアウトさせない", async () => {
    // リダイレクト上限の直前で大学のURLに着地させ、エラーのURLを大学側にする
    for (let hops = 15; hops <= 22; hops++) {
        const page = await open(`https://${EVIL}/r/${hops}`);
        await wait(1200);
        await closePage(page);
    }
    assert.equal(logoutCalls, 0);
});

test("ポップアップと詳細設定から自動復旧の設定を切り替えられる", async () => {
    const errors = [];
    for (const [file, id] of [
        ["src/popup/popup.html", "autoRecoverRedirectLoop"],
        ["src/options/options.html", "optAutoRecoverRedirectLoop"]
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
            async () => (await chrome.storage.sync.get("autoRecoverRedirectLoop")).autoRecoverRedirectLoop
        );
        assert.equal(saved, false, file);
        await setSettings({ autoRecoverRedirectLoop: true });
        await closePage(page);
    }
    assert.deepEqual(errors, []);
});
