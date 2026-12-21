import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { IDP, closePage, launchBrowser, sendHtml, startServer, until, wait } from "./helpers/harness.mjs";

const CONSENT_PATH = "/saml/module.php/consent/getconsent.php";
const CONSENT_URL = `https://${IDP}${CONSENT_PATH}?StateId=_test`;
const SECRET = "a00000000";

const defaults = { service: "中央大学Manaba", required: ["uid"], optional: ["urn:oid:1"], stuck: false };
let options = { ...defaults };

// 大学の同意画面と同じ構造 (フォームは POST、必須の属性は hidden で送る)
const consentPage = ({ service, required, optional }) => `<!doctype html><title>consent</title><body>
<h1 class="title">${service} サービスに送信する情報</h1>
<form name="consent" action="${CONSENT_PATH}" method="post">
<table><thead><tr><th></th><th>属性名</th><th>属性</th><th>値</th></tr></thead><tbody>
${required.map((id) => `<tr><td><input type="checkbox" checked disabled></td><td>必須</td><td>${id}</td><td>${SECRET}</td><input type="hidden" name="selected_attrs[]" value="${id}"></tr>`).join("")}
${optional.map((id) => `<tr><td><input type="checkbox" class="attr" name="selected_attrs[]" value="${id}" checked></td><td>任意</td><td>${id}</td><td>${SECRET}</td></tr>`).join("")}
<tr><th colspan="4"><label><input type="checkbox" id="saveconsent" name="saveconsent" checked value="1">今後は自動的にこの情報を送信する</label></th></tr>
</tbody></table>
<button type="submit" id="agree_button" name="yes">同意する</button>
<button type="submit" id="deny_button" name="no" onclick="document.forms['consent'].action='/saml/module.php/consent/noconsent.php'">拒否する</button>
<input type="hidden" name="StateId" value="_test"></form>`;

let server;
let browser;

describe("認証サーバーの同意画面", () => {
    before(async () => {
        server = await startServer((req, res, { url }) => {
            if (url.pathname === CONSENT_PATH && (req.method === "GET" || options.stuck)) {
                return sendHtml(res, consentPage(options));
            }
            return sendHtml(res, `<title>${url.pathname === CONSENT_PATH ? "agreed" : "other"}</title>ok`);
        });
        browser = await launchBrowser({ port: server.port });
    });
    after(async () => {
        await browser?.close();
        await server?.close();
    });
    beforeEach(async () => {
        options = { ...defaults };
        await browser.worker.evaluate(async () => {
            await chrome.storage.local.clear();
            await chrome.storage.sync.set({ enabled: true, autoLogin: true });
        });
    });

    const approval = () =>
        browser.worker.evaluate(async () => (await chrome.storage.local.get("consentApproval")).consentApproval);
    async function open() {
        const page = await browser.context.newPage();
        await page.goto(CONSENT_URL);
        await wait(800);
        return page;
    }
    async function choose(selector, prepare = async () => {}) {
        const page = await open();
        assert.equal(await page.title(), "consent", "同意したことがなければ、自動で進まない");
        await prepare(page);
        await page.click(selector);
        await wait(500);
        await closePage(page);
    }
    async function titleAfterOpen() {
        const page = await open();
        const title = await page.title();
        await closePage(page);
        return title;
    }

    test("自分で同意したあとは、同じ画面を自動で進める", async () => {
        await choose("#agree_button");
        const saved = await approval();
        assert.ok(saved.includes("uid"));
        assert.ok(!saved.includes(SECRET), "値は保存しない");
        assert.equal(await titleAfterOpen(), "agreed");
    });

    test("「今後は自動的に」を外して同意したら、覚えない", async () => {
        await choose("#agree_button", (page) => page.uncheck("#saveconsent"));
        assert.equal(await approval(), undefined);
        assert.equal(await titleAfterOpen(), "consent");
    });

    test("送る項目、チェック、送り先のどれかが前と違えば、押さない", async () => {
        await choose("#agree_button");
        options = { ...defaults, optional: [...defaults.optional, "mail"] };
        assert.equal(await titleAfterOpen(), "consent");
        options = { ...defaults, service: "別のManaba" };
        assert.equal(await titleAfterOpen(), "consent");
        options = { ...defaults };
        await browser.worker.evaluate(() => chrome.storage.local.clear());
        await choose("#agree_button", (page) => page.uncheck(".attr"));
        assert.ok(await approval());
        assert.equal(await titleAfterOpen(), "consent");
    });

    test("manaba以外のサービスと、属性を読み取れない画面では、同意を覚えない", async () => {
        options = { ...defaults, service: "別の" };
        await choose("#agree_button");
        assert.equal(await approval(), undefined);
        options = { ...defaults, required: [], optional: [] };
        await choose("#agree_button");
        assert.equal(await approval(), undefined);
    });

    test("拒否したら、覚えた同意を消す", async () => {
        await choose("#agree_button");
        assert.ok(await approval());
        options = { ...defaults, optional: ["mail"] };
        await choose("#deny_button");
        assert.equal(await approval(), undefined);
    });

    test("設定がオフなら、覚えた同意があっても押さない", async () => {
        await choose("#agree_button");
        await browser.worker.evaluate(() => chrome.storage.sync.set({ autoLogin: false }));
        assert.equal(await titleAfterOpen(), "consent");
    });

    test("押しても同じ画面に戻るときは、押し続けない", async () => {
        await choose("#agree_button");
        options = { ...defaults, stuck: true };
        const page = await browser.context.newPage();
        let loads = 0;
        page.on("load", () => loads++);
        await page.goto(CONSENT_URL);
        await until(() => loads >= 2);
        await wait(2000);
        assert.equal(loads, 2);
        await closePage(page);
    });
});
