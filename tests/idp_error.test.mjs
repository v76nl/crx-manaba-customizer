import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { deflateRawSync } from "node:zlib";
import {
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

// 認証サーバーの「認証リクエストが見つかりませんでした」の画面 (本物の文言をまねたもの)
const STALE_PAGE = `<!doctype html><title>Error</title><body>
<h1>認証リクエストが見つかりませんでした。</h1>
<p>Could not find cached version of authentication request with ID _0123 (saml2)</p>
<p>Error ID: 0000</p>`;
const STALE_PATH = "/saml/saml2/idp/SSOService.php";
const STALE_URL = `https://${IDP}${STALE_PATH}?RequestID=_old&RelayState=ss%3Amem%3Aabc`;
const TIMEOUT_PATH = "/sso/timeout.cgi";
// ログインの途中でタイムアウトしたときのURL。serviceHost はログイン先のサービス
function timeoutUrl(serviceHost) {
    const xml = `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" AssertionConsumerServiceURL="https://${serviceHost}/Shibboleth.sso/SAML2/POST" ID="_0123" Version="2.0"/>`;
    const back = `${STALE_PATH}?${new URLSearchParams({
        SAMLRequest: deflateRawSync(xml).toString("base64"),
        RelayState: "ss:mem:abc"
    })}`;
    return `https://${IDP}${TIMEOUT_PATH}?${new URLSearchParams({ logout: "true", back })}`;
}
const COURSE_URL = `https://${ROOM}/ct/course_101`;

const visits = [];
const visitsTo = (host, pathname) =>
    visits.filter((v) => v.host === host && v.path === pathname);
// コースのページを開いたとき、あと何回、行き止まりの画面へ送るか
let staleRemaining = 0;
let deadEndUrl = STALE_URL;

function handle(req, res, { host, url }) {
    visits.push({ host, path: url.pathname });
    if (host === IDP && url.pathname === STALE_PATH) {
        // 2回目の復旧で削除されるか確かめるため、認証サーバーのセッションCookieを置く
        return sendHtml(res, STALE_PAGE, {
            "Set-Cookie": "SimpleSAMLSessionID=test; Path=/; Secure"
        });
    }
    if (host === IDP && url.pathname === "/saml/other") {
        return sendHtml(res, "<title>other</title>別の画面");
    }
    if (host === IDP && url.pathname === "/sso/timeout.cgi") {
        return sendHtml(res, "<title>logout</title>タイムアウトしました。");
    }
    if (host === ROOM && url.pathname === "/ct/course_101") {
        if (staleRemaining > 0) {
            staleRemaining--;
            return redirect(res, deadEndUrl);
        }
        return sendHtml(res, "<title>course</title>コース");
    }
    return sendHtml(res, "<title>ok</title>ok");
}

let server;
let browser;

const readLog = () =>
    browser.worker.evaluate(async () => {
        const { redirectRecoveryLog = [] } =
            await chrome.storage.local.get("redirectRecoveryLog");
        return redirectRecoveryLog.filter((e) => e.cause);
    });
const clearLog = () =>
    browser.worker.evaluate(() =>
        chrome.storage.local.remove("redirectRecoveryLog")
    );
describe("認証サーバーの行き止まりの画面からの復旧", () => {
    before(async () => {
        server = await startServer(handle);
        browser = await launchBrowser({ port: server.port });
    });
    after(async () => {
        await browser?.close();
        await server?.close();
    });

    test("元のコースのページを開き直す", async () => {
        staleRemaining = 1;
        visits.length = 0;
        await clearLog();
        const page = await browser.context.newPage();
        await page.goto(COURSE_URL);
        await until(async () => (await page.title()) === "course");
        assert.equal(page.url(), COURSE_URL);
        const log = await readLog();
        assert.equal(log.length, 1);
        assert.equal(log[0].result, "retried");
        assert.deepEqual(log[0].removedCookies, []);
        // ログには、URLのクエリ (RequestID など) を残さない
        assert.equal(log[0].pathname, STALE_PATH);
        assert.ok(!JSON.stringify(log).includes("RequestID"));
        await closePage(page);
    });

    test("2回続いたら、セッションのCookieを削除してから開き直す", async () => {
        staleRemaining = 2;
        visits.length = 0;
        await clearLog();
        const page = await browser.context.newPage();
        await page.goto(COURSE_URL);
        await until(async () => (await page.title()) === "course");
        const log = await readLog();
        assert.deepEqual(
            log.map((e) => [e.attempt, e.result]),
            [
                [1, "retried"],
                [2, "retried"]
            ]
        );
        assert.ok(log[1].removedCookies.includes("SimpleSAMLSessionID"));
        await closePage(page);
    });

    test("直らないときは、3回目で諦める", async () => {
        staleRemaining = 99;
        visits.length = 0;
        await clearLog();
        const page = await browser.context.newPage();
        await page.goto(COURSE_URL);
        await until(async () =>
            (await readLog()).some((e) => e.result === "gave-up")
        );
        await wait(1500);
        assert.equal(visitsTo(ROOM, "/ct/course_101").length, 3);
        assert.equal(await page.title(), "Error");
        await closePage(page);
        staleRemaining = 0;
    });

    test("行き止まりの画面を直接開いたときは、manabaを開く", async () => {
        visits.length = 0;
        await clearLog();
        const page = await browser.context.newPage();
        await page.goto(STALE_URL);
        await until(() => page.url().startsWith(`https://${ROOM}/ct/`));
        await closePage(page);
    });

    test("ログイン中にタイムアウトしたら、元のコースのページを開き直す", async () => {
        staleRemaining = 1;
        deadEndUrl = timeoutUrl(ROOM);
        await clearLog();
        const page = await browser.context.newPage();
        await page.goto(COURSE_URL);
        await until(async () => (await page.title()) === "course");
        assert.equal(page.url(), COURSE_URL);
        const log = await readLog();
        assert.deepEqual(
            log.map((e) => [e.cause, e.pathname, e.result]),
            [["sso-timeout", TIMEOUT_PATH, "retried"]]
        );
        assert.ok(!JSON.stringify(log).includes("SAMLRequest"));
        await closePage(page);
        deadEndUrl = STALE_URL;
    });

    for (const [name, url] of [
        ["自分でログアウトしたとき", `https://${IDP}${TIMEOUT_PATH}?logout=true`],
        ["manaba以外へのログイン", timeoutUrl("service.example")],
        ["SAMLRequestが壊れているとき", `https://${IDP}${TIMEOUT_PATH}?logout=true&back=%2Fx%3FSAMLRequest%3D%2521%2521`]
    ]) {
        test(`タイムアウトの画面でも、${name}は何もしない`, async () => {
            visits.length = 0;
            const page = await browser.context.newPage();
            await page.goto(url);
            await wait(1500);
            assert.equal(visits.filter((v) => v.host === ROOM).length, 0);
            assert.equal(await page.title(), "logout");
            await closePage(page);
        });
    }

    test("ほかの画面では何もしない", async () => {
        visits.length = 0;
        const page = await browser.context.newPage();
        await page.goto(`https://${IDP}/saml/other`);
        await wait(1500);
        assert.equal(visits.filter((v) => v.host === ROOM).length, 0);
        assert.equal(await page.title(), "other");
        await closePage(page);
    });

    test("ログインループの自動復旧をオフにすると何もしない", async () => {
        await browser.worker.evaluate(() =>
            chrome.storage.sync.set({ autoRecoverRedirectLoop: false })
        );
        visits.length = 0;
        const page = await browser.context.newPage();
        await page.goto(STALE_URL);
        await wait(1500);
        assert.equal(visits.filter((v) => v.host === ROOM).length, 0);
        await closePage(page);
        await browser.worker.evaluate(() =>
            chrome.storage.sync.set({ autoRecoverRedirectLoop: true })
        );
    });
});
