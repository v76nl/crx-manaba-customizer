import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import {
    IDP,
    closePage,
    copyExtension,
    launchBrowser,
    readBody,
    sendHtml,
    startServer,
    until,
    wait
} from "./helpers/harness.mjs";

const posts = [];
const postsFor = (scenario) => posts.filter((p) => p.scenario === scenario);

const FILL = "username_input.value='student';password_input.value='dummy-pass';";
const SCENARIO_SCRIPTS = {
    instant: FILL,
    repeat: FILL,
    otp: FILL,
    error: FILL,
    off: FILL,
    late: `setTimeout(()=>{${FILL}},2500);`,
    gesture: `addEventListener('pointerdown',()=>{${FILL}},{once:true,capture:true});`,
    hidden: `${FILL}document.body.style.display='none';setTimeout(()=>{document.body.style.display='';},2000);`,
    // ブラウザの保存済みパスワードは、操作されるまで値が空のまま自動入力状態になる
    gated: `addEventListener('pointerdown',()=>{${FILL}},{once:true,capture:true});`,
    modifier: `addEventListener('keydown',(e)=>{if(e.key==='Shift'){${FILL}}},{capture:true});`,
    letter: `addEventListener('keydown',()=>{${FILL}password_input.value+='x';},{once:true,capture:true});`,
    plainLate: `setTimeout(()=>{${FILL}},4000);`,
    // 資格情報APIが返す保存済みパスワードを、テスト用にページの属性で渡す
    credFill: `document.documentElement.dataset.testCredential='{"id":"student","password":"saved-pass"}';`,
    credNone: "",
    credOtherUser: `username_input.value='someone-else';document.documentElement.dataset.testCredential='{"id":"student","password":"saved-pass"}';`,
    credSameUser: `username_input.value='student';document.documentElement.dataset.testCredential='{"id":"student","password":"saved-pass"}';`,
    credOff: `document.documentElement.dataset.testCredential='{"id":"student","password":"saved-pass"}';`,
    // アカウント選択画面で選ぶアカウントを、テスト用にページの属性で渡す
    credChooser: `addEventListener('pointerdown',()=>{${FILL}},{once:true,capture:true});document.documentElement.dataset.testCredentialOptional='{"id":"student","password":"chooser-password"}';`,
    credChooserCancel: `addEventListener('pointerdown',()=>{${FILL}},{once:true,capture:true});`,
    credChooserNoReveal: `document.documentElement.dataset.testCredentialOptional='{"id":"student","password":"chooser-password"}';`
};
const AUTOFILLED = new Set([
    "gated",
    "modifier",
    "letter",
    "credFill",
    "credNone",
    "credOff",
    "credChooser",
    "credChooserCancel",
    "credChooserNoReveal"
]);

function loginPage(scenario, error = "") {
    const otp = scenario === "otp";
    const message = error || (scenario === "error" ? "Invalid password" : "&nbsp;");
    return `<!doctype html><title>login</title><body>
<form method="post" action="login.cgi?s=${scenario}">
<input id="username_input" name="username">
<input type="password" id="password_input" name="password" ${AUTOFILLED.has(scenario) ? "data-test-autofill" : ""} autofocus>
<button type="submit" id="login_button" ${otp ? 'style="display:none"' : ""}>Login</button>
<button type="button" id="otp_send_button" ${otp ? "" : 'style="display:none"'}>OTP</button>
</form>
<div id="comment"><p>${message}</p></div>
<script>${SCENARIO_SCRIPTS[scenario] || ""}</script>`;
}

async function handle(req, res, { host, url }) {
    if (host !== IDP || url.pathname !== "/pub/login.cgi") {
        return sendHtml(res, "<title>ok</title>ok");
    }
    const scenario = url.searchParams.get("s");
    if (req.method === "POST") {
        const form = await readBody(req);
        posts.push({
            scenario,
            username: form.get("username"),
            passwordLength: (form.get("password") || "").length
        });
        if (scenario === "repeat") return sendHtml(res, loginPage(scenario));
        return sendHtml(res, "<title>signed-in</title>signed in");
    }
    sendHtml(res, loginPage(scenario));
}

let server;

before(async () => {
    server = await startServer(handle);
});

after(async () => {
    await server?.close();
});

describe("ログインの自動クリック", () => {
    let browser;
    const openLogin = async (scenario) => {
        const page = await browser.context.newPage();
        await page.goto(`https://${IDP}/pub/login.cgi?s=${scenario}`, { timeout: 15000 });
        return page;
    };

    before(async () => {
        browser = await launchBrowser({ port: server.port });
    });

    after(async () => {
        await browser?.close();
    });

    test("入力済みならクリックする", async () => {
        const page = await openLogin("instant");
        assert.ok(await until(() => postsFor("instant").length > 0, 5000));
        assert.equal(postsFor("instant").length, 1);
        assert.ok(postsFor("instant")[0].passwordLength > 0);
        await closePage(page);
    });

    test("自動入力が遅れても、入力後にクリックする", async () => {
        const page = await openLogin("late");
        await wait(2000);
        assert.equal(postsFor("late").length, 0);
        assert.ok(await until(() => postsFor("late").length > 0, 6000));
        assert.equal(postsFor("late").length, 1);
        await closePage(page);
    });

    test("空欄のままならクリックしない", async () => {
        const page = await openLogin("empty");
        await wait(2500);
        assert.equal(postsFor("empty").length, 0);
        await closePage(page);
    });

    test("操作で入力値が確定した後にクリックする", async () => {
        const page = await openLogin("gesture");
        await wait(1200);
        assert.equal(postsFor("gesture").length, 0);
        await page.mouse.click(5, 300);
        assert.ok(await until(() => postsFor("gesture").length > 0, 5000));
        await closePage(page);
    });

    test("手入力の途中で送信しない", async () => {
        const page = await openLogin("typing");
        await page.click("#username_input");
        await page.keyboard.type("student", { delay: 40 });
        await page.click("#password_input");
        await page.keyboard.type("abc", { delay: 40 });
        await wait(2500);
        assert.equal(postsFor("typing").length, 0);
        await closePage(page);
    });

    test("ログインエラーの表示中はクリックしない", async () => {
        const page = await openLogin("error");
        await wait(2000);
        assert.equal(postsFor("error").length, 0);
        await closePage(page);
    });

    test("失敗して同じ画面に戻っても再送信しない", async () => {
        const page = await openLogin("repeat");
        await until(() => postsFor("repeat").length > 0, 5000);
        await wait(3000);
        assert.equal(postsFor("repeat").length, 1);
        await closePage(page);
    });

    test("ワンタイムパスワードの画面ではクリックしない", async () => {
        const page = await openLogin("otp");
        await wait(2000);
        assert.equal(postsFor("otp").length, 0);
        await closePage(page);
    });

    test("画面が表示されるのを待ってからクリックする", async () => {
        const page = await openLogin("hidden");
        await wait(1500);
        assert.equal(postsFor("hidden").length, 0);
        assert.ok(await until(() => postsFor("hidden").length > 0, 5000));
        await closePage(page);
    });

    test("設定がオフならクリックしない", async () => {
        await browser.worker.evaluate(() => chrome.storage.sync.set({ autoLogin: false }));
        const page = await openLogin("off");
        await wait(2000);
        assert.equal(postsFor("off").length, 0);
        await closePage(page);
        await browser.worker.evaluate(() => chrome.storage.sync.set({ autoLogin: true }));
    });

    test("ポップアップと詳細設定から自動クリックの設定を切り替えられる", async () => {
        const errors = [];
        for (const [file, id] of [
            ["src/popup/popup.html", "autoLogin"],
            ["src/options/options.html", "optAutoLogin"]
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
                async () => (await chrome.storage.sync.get("autoLogin")).autoLogin
            );
            assert.equal(saved, false, file);
            await browser.worker.evaluate(() => chrome.storage.sync.set({ autoLogin: true }));
            await closePage(page);
        }
        assert.deepEqual(errors, []);
    });
});

describe("保存済みパスワードの自動入力待ち", () => {
    let browser;
    const hintCount = (page) =>
        page.locator("#manaba-customizer-login-hint").count().catch(() => 0);
    const openLogin = async (scenario) => {
        const page = await browser.context.newPage();
        await page.goto(`https://${IDP}/pub/login.cgi?s=${scenario}`, { timeout: 15000 });
        return page;
    };

    before(async () => {
        // ブラウザの自動入力状態は再現できないため、判定と待ち時間だけ差し替えたコピーを使う
        const extensionPath = copyExtension((dir) => {
            const file = path.join(dir, "src/content/login.js");
            const source = fs.readFileSync(file, "utf8");
            const patched = source
                .replace(
                    'password.matches(":-webkit-autofill")',
                    'password.hasAttribute("data-test-autofill")'
                )
                .replace("const WAIT_TIMEOUT_MS = 30 * 1000;", "const WAIT_TIMEOUT_MS = 2000;");
            assert.ok(patched.includes("data-test-autofill"), "自動入力の判定を差し替えられない");
            assert.ok(patched.includes("WAIT_TIMEOUT_MS = 2000"), "待ち時間を差し替えられない");
            fs.writeFileSync(file, patched);
        });
        browser = await launchBrowser({ port: server.port, extensionPath });
    });

    after(async () => {
        await browser?.close();
    });

    test("クリックを案内し、時間切れにならず、クリック後に1回だけ送信する", async () => {
        const page = await openLogin("gated");
        await wait(1000);
        assert.equal(await hintCount(page), 1);
        assert.equal(postsFor("gated").length, 0);
        await wait(3500);
        assert.equal(await hintCount(page), 1, "待機中は案内が残る");
        await page.mouse.click(5, 300);
        await wait(2000);
        assert.equal(postsFor("gated").length, 1);
        assert.equal(postsFor("gated")[0].passwordLength, 10);
        await closePage(page);
    });

    test("Shiftキーで値が確定した場合も送信する", async () => {
        const page = await openLogin("modifier");
        await wait(800);
        await page.keyboard.press("Shift");
        await wait(2000);
        assert.equal(postsFor("modifier").length, 1);
        await closePage(page);
    });

    test("文字キーを押した場合は、誤ったパスワードを送信しない", async () => {
        const page = await openLogin("letter");
        await wait(800);
        await page.keyboard.press("a");
        await wait(2500);
        assert.equal(postsFor("letter").length, 0);
        assert.equal(await hintCount(page), 0);
        await closePage(page);
    });

    test("自動入力がなければ、時間切れで止まる", async () => {
        const page = await openLogin("plainLate");
        await wait(6000);
        assert.equal(postsFor("plainLate").length, 0);
        assert.equal(await hintCount(page), 0);
        await closePage(page);
    });
});

describe("資格情報APIによる保存済みパスワードの入力", () => {
    let browser;
    const openLogin = async (scenario) => {
        const page = await browser.context.newPage();
        await page.goto(`https://${IDP}/pub/login.cgi?s=${scenario}`, { timeout: 15000 });
        return page;
    };
    const hintCount = (page) =>
        page.locator("#manaba-customizer-login-hint").count().catch(() => 0);

    before(async () => {
        // ブラウザに保存したパスワードはテストで用意できないため、APIの呼び出しだけ差し替える
        const extensionPath = copyExtension((dir) => {
            const file = path.join(dir, "src/content/login.js");
            const source = fs.readFileSync(file, "utf8");
            const patched = source
                .replace(
                    "return navigator.credentials.get({ password: true, mediation });",
                    // 選択画面は利用者が選ぶまで時間がかかるため、1.5秒後に結果を返す
                    'const raw = document.documentElement.dataset[mediation === "silent" ? "testCredential" : "testCredentialOptional"]; return new Promise((resolve) => setTimeout(() => resolve(raw ? { type: "password", ...JSON.parse(raw) } : null), mediation === "silent" ? 0 : 1500));'
                )
                .replace(
                    'password.matches(":-webkit-autofill")',
                    'password.hasAttribute("data-test-autofill")'
                );
            assert.ok(patched.includes("testCredential"), "資格情報APIの呼び出しを差し替えられない");
            assert.ok(patched.includes("data-test-autofill"), "自動入力の判定を差し替えられない");
            fs.writeFileSync(file, patched);
        });
        browser = await launchBrowser({ port: server.port, extensionPath });
    });

    after(async () => {
        await browser?.close();
    });

    test("保存済みパスワードを受け取れたら、クリックなしでログインする", async () => {
        const page = await openLogin("credFill");
        assert.ok(await until(() => postsFor("credFill").length > 0, 5000), "送信されない");
        assert.deepEqual(postsFor("credFill"), [
            { scenario: "credFill", username: "student", passwordLength: "saved-pass".length }
        ]);
        await closePage(page);
    });

    test("受け取れなければ、従来どおりクリックを案内して待つ", async () => {
        const page = await openLogin("credNone");
        await wait(2500);
        assert.equal(postsFor("credNone").length, 0);
        assert.equal(await hintCount(page), 1);
        await closePage(page);
    });

    test("別のユーザー名が入力済みなら、パスワードを入れない", async () => {
        const page = await openLogin("credOtherUser");
        await wait(2500);
        assert.equal(postsFor("credOtherUser").length, 0);
        assert.equal(await page.inputValue("#password_input"), "");
        await closePage(page);
    });

    test("同じユーザー名が入力済みなら、パスワードを入れてログインする", async () => {
        const page = await openLogin("credSameUser");
        assert.ok(await until(() => postsFor("credSameUser").length > 0, 5000));
        assert.equal(postsFor("credSameUser")[0].username, "student");
        await closePage(page);
    });

    test("自動クリックの設定がオフなら、パスワードを受け取らない", async () => {
        await browser.worker.evaluate(() => chrome.storage.sync.set({ autoLogin: false }));
        const page = await openLogin("credOff");
        await wait(2500);
        assert.equal(postsFor("credOff").length, 0);
        assert.equal(await page.inputValue("#password_input"), "");
        await closePage(page);
        await browser.worker.evaluate(() => chrome.storage.sync.set({ autoLogin: true }));
    });

    test("案内をクリックするとアカウント選択画面を出し、選び終わるまで送信しない", async () => {
        const page = await openLogin("credChooser");
        await wait(1000);
        assert.equal(await hintCount(page), 1);
        await page.mouse.click(5, 300);
        await wait(1000);
        assert.equal(postsFor("credChooser").length, 0, "選択画面を開いている間に送信した");
        assert.ok(await until(() => postsFor("credChooser").length > 0, 5000));
        await wait(1000);
        assert.equal(postsFor("credChooser").length, 1);
        await closePage(page);
    });

    test("アカウント選択を取り消しても、クリックで確定した値でログインする", async () => {
        const page = await openLogin("credChooserCancel");
        await wait(1000);
        await page.mouse.click(5, 300);
        assert.ok(await until(() => postsFor("credChooserCancel").length > 0, 6000));
        assert.equal(postsFor("credChooserCancel")[0].passwordLength, "dummy-pass".length);
        await closePage(page);
    });

    test("クリックで値が確定しなくても、選んだアカウントの値でログインする", async () => {
        const page = await openLogin("credChooserNoReveal");
        await wait(1000);
        await page.mouse.click(5, 300);
        assert.ok(await until(() => postsFor("credChooserNoReveal").length > 0, 6000));
        assert.deepEqual(postsFor("credChooserNoReveal"), [
            { scenario: "credChooserNoReveal", username: "student", passwordLength: "chooser-password".length }
        ]);
        await closePage(page);
    });
});
