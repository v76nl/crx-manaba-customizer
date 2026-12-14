import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
    IDP,
    ROOM,
    closePage,
    launchBrowser,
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

const visits = [];
const visitsTo = (host) => visits.filter((v) => v.host === host);

function handle(req, res, { host, url }) {
    visits.push({ host, path: url.pathname });
    if (host === IDP && url.pathname === "/saml/saml2/idp/SSOService.php") {
        return sendHtml(res, STALE_PAGE);
    }
    if (host === IDP && url.pathname === "/saml/other") {
        return sendHtml(res, "<title>other</title>別の画面");
    }
    if (host === ROOM && url.pathname === "/ct/home") {
        // loopBack のときは、manabaを開き直しても同じ画面に戻ってくる状況を作る
        if (loopBack) {
            res.writeHead(302, {
                Location: `https://${IDP}/saml/saml2/idp/SSOService.php?RequestID=_again`
            });
            return res.end();
        }
        return sendHtml(res, "<title>manaba</title>home");
    }
    return sendHtml(res, "<title>ok</title>ok");
}

let loopBack = false;
let server;
let browser;

const STALE_URL = () =>
    `https://${IDP}/saml/saml2/idp/SSOService.php?RequestID=_old&RelayState=ss%3Amem%3Aabc`;

describe("認証リクエストが見つからない画面からの復帰", () => {
    before(async () => {
        server = await startServer(handle);
        browser = await launchBrowser({ port: server.port });
    });
    after(async () => {
        await browser?.close();
        await server?.close();
    });

    test("manabaのホームを開き直す", async () => {
        loopBack = false;
        visits.length = 0;
        const page = await browser.context.newPage();
        await page.goto(STALE_URL());
        await until(() => page.url() === `https://${ROOM}/ct/home`);
        assert.equal(await page.title(), "manaba");
        await closePage(page);
    });

    test("開き直しても同じ画面に戻るときは、繰り返さない", async () => {
        loopBack = true;
        visits.length = 0;
        const page = await browser.context.newPage();
        await page.goto(STALE_URL());
        await until(() => visitsTo(ROOM).length >= 1);
        await wait(2500);
        assert.equal(visitsTo(ROOM).length, 1);
        assert.match(page.url(), /SSOService\.php\?RequestID=_again/);
        await closePage(page);
        loopBack = false;
    });

    test("ほかの画面では何もしない", async () => {
        visits.length = 0;
        const page = await browser.context.newPage();
        await page.goto(`https://${IDP}/saml/other`);
        await wait(1500);
        assert.equal(visitsTo(ROOM).length, 0);
        assert.equal(await page.title(), "other");
        await closePage(page);
    });

    test("ログインループの自動復旧をオフにすると何もしない", async () => {
        await browser.worker.evaluate(() =>
            chrome.storage.sync.set({ autoRecoverRedirectLoop: false })
        );
        visits.length = 0;
        const page = await browser.context.newPage();
        await page.goto(STALE_URL());
        await wait(1500);
        assert.equal(visitsTo(ROOM).length, 0);
        await closePage(page);
        await browser.worker.evaluate(() =>
            chrome.storage.sync.set({ autoRecoverRedirectLoop: true })
        );
    });
});
