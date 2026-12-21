import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ROOM, closePage, launchBrowser, sendHtml, startServer, wait } from "./helpers/harness.mjs";

const cell = (id, name) => `<td><a href="/ct/course_${id}">${name}</a></td>`;
const empty = "<td></td>";
const timetable = (saturday) => `<!doctype html><title>t</title><body>
<div id="courselistweekly"><table><tbody>
<tr><th></th><th>月</th><th>火</th><th>水</th><th>木</th><th>金</th><th>土</th></tr>
<tr><td>1</td>${cell(1, "憲法")}${empty}${empty}${empty}${empty}${saturday}</tr>
<tr><td>2</td>${empty}${empty}${empty}${empty}${empty}${empty}</tr>
</tbody></table></div>`;

let server;
let browser;

before(async () => {
    server = await startServer((req, res) =>
        sendHtml(res, timetable(req.url.includes("sat") ? cell(2, "集中講義") : empty))
    );
    browser = await launchBrowser({ port: server.port });
});

after(async () => {
    await browser?.close();
    await server?.close();
});

async function saturdayVisible(url) {
    const page = await browser.context.newPage();
    await page.goto(`https://${ROOM}${url}`, { timeout: 15000 });
    await wait(1200);
    const visible = await page.evaluate(() => {
        const th = document.querySelector("#courselistweekly tr > :nth-child(7)");
        return getComputedStyle(th).display !== "none";
    });
    await closePage(page);
    return visible;
}

test("土曜日に授業がなければ、土曜日の列を隠す", async () => {
    assert.equal(await saturdayVisible("/ct/home"), false);
});

test("土曜日に授業があれば、設定がオンでも土曜日の列を隠さない", async () => {
    assert.equal(await saturdayVisible("/ct/home?sat"), true);
});
