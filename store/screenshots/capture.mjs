// Chrome ウェブストアに載せるスクリーンショット (1280×800) を作る
// 実際のmanabaには接続せず、模擬ページに拡張機能を読み込ませて撮影する。
// 使い方: node store/screenshots/capture.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    ROOM,
    SYLLABUS,
    launchBrowser,
    sendHtml,
    startServer,
    until,
    wait
} from "../../tests/helpers/harness.mjs";

const OUT_DIR = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = fs.mkdtempSync(path.join(OUT_DIR, ".raw-"));

const CANVAS = { width: 1280, height: 800 };
// 画像の右側に置く画面の大きさ (枠線の内側)
const SHOT = { width: 790, height: 654 };

const FONT = `"BIZ UDPGothic", "Yu Gothic UI", "Meiryo", sans-serif`;

// 模擬ページの共通部分。実在の画面を再現せず、学習管理システムの一般的な体裁にする
const layout = (title, body) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${title}</title>
<style>
  body { margin: 0; font-family: ${FONT}; color: #1f2937; background: #ffffff; font-size: 15px; }
  .bar { height: 44px; background: #f3f4f6; border-bottom: 1px solid #e5e7eb; display: flex; align-items: center; padding: 0 24px; gap: 24px; font-size: 13px; color: #6b7280; }
  .bar b { color: #111827; font-size: 14px; }
  main { padding: 24px 32px; }
  h2 { font-size: 18px; margin: 0 0 16px; }
  .q { border-top: 1px solid #e5e7eb; padding: 18px 0; }
  .q p { margin: 0 0 12px; line-height: 1.7; }
  .q label { display: block; padding: 4px 0; }
  .form textarea { height: 84px; border: 1px solid #d1d5db; }
  .pageheader-course-coursename { font-size: 22px; font-weight: 700; }
  .pageheader-course-coursename a { color: #111827; text-decoration: none; }
  .coursecode { font-size: 13px; font-weight: 400; color: #6b7280; margin-left: 12px; }
  .pageheader-course-courseteacher { margin-top: 6px; color: #4b5563; font-size: 14px; }
  table.tt { border-collapse: collapse; width: 100%; table-layout: fixed; }
  table.tt th, table.tt td { border: 1px solid #e5e7eb; padding: 8px; height: 64px; vertical-align: top; font-size: 13px; }
  table.tt th { height: auto; background: #f9fafb; font-weight: 700; }
  table.tt td:first-child, table.tt th:first-child { width: 44px; text-align: center; color: #6b7280; }
  table.tt a { color: #1d4ed8; text-decoration: none; }
  dl { display: grid; grid-template-columns: 140px 1fr; margin: 0; }
  dt, dd { border-bottom: 1px solid #e5e7eb; padding: 12px 0; margin: 0; }
  dt { color: #6b7280; }
</style></head><body>${body}</body></html>`;

const bar = (current) =>
    `<div class="bar"><b>LMS</b><span>マイページ</span><span>${current}</span></div>`;

const QUIZ = layout(
    "小テスト",
    `${bar("小テスト")}<main><h2>第5回 小テスト</h2>
<div class="q"><p>問1. 基本的人権に関する次の記述のうち、誤っているものを1つ選びなさい。</p>
<label><input type="radio" name="a"> 表現の自由は、公共の福祉による制約を受けることがある。</label>
<label><input type="radio" name="a"> 生存権は、日本国憲法第25条に定められている。</label>
<label><input type="radio" name="a"> 外国人には、いかなる人権も保障されない。</label></div>
<div class="q"><p>問2. 三権分立について、ふさわしくない説明を選びなさい。</p>
<label><input type="radio" name="b"> 国会は、国の唯一の立法機関である。</label>
<label><input type="radio" name="b"> 内閣は、最高裁判所の長官を任命する。</label></div>
<div class="q form"><p>問3. 違憲審査制の意義を説明しなさい。</p><textarea></textarea></div>
</main>`
);

const COURSE = layout(
    "コース",
    `${bar("コース")}<main>
<div class="pageheader-course-coursename"><a id="coursename" href="/ct/course_101">憲法</a><span class="coursecode">0101</span></div>
<div class="pageheader-course-courseteacher"><span class="courseteacher-name"><span>山田 花子</span></span></div>
</main>`
);

const SYLLABUS_DETAIL = layout(
    "シラバス",
    `${bar("シラバス")}<main><h2>憲法</h2><dl>
<dt>担当教員</dt><dd>山田 花子</dd><dt>学期</dt><dd>前期</dd><dt>単位</dt><dd>2単位</dd>
<dt>授業の概要</dt><dd>日本国憲法の基本原理と人権規定を、判例を読みながら学ぶ。</dd>
<dt>到達目標</dt><dd>憲法の基本的な考え方を理解し、具体的な事例に当てはめて説明できる。</dd>
<dt>成績評価</dt><dd>期末試験 60%、小テスト 40%</dd></dl></main>`
);

const RESULTS = layout(
    "検索結果",
    `<p class="kensuu"><strong>1</strong>件中1～1件を表示</p>
<table><tr><td>憲法</td><td><a href="/syllabus/detail/?id=101">詳細</a></td></tr></table>`
);

const cell = (id, name) => `<td><a href="/ct/course_${id}">${name}</a></td>`;
const TIMETABLE = layout(
    "マイページ",
    `${bar("時間割")}<main><h2>時間割</h2><div id="courselistweekly"><table class="tt"><tbody>
<tr><th></th><th>月</th><th>火</th><th>水</th><th>木</th><th>金</th><th>土</th></tr>
<tr><td>1</td>${cell(101, "憲法")}<td></td>${cell(102, "ミクロ経済学")}<td></td>${cell(103, "英語 IA")}<td></td></tr>
<tr><td>2</td><td></td>${cell(104, "統計学")}<td></td>${cell(105, "民法総則")}<td></td><td></td></tr>
<tr><td>3</td>${cell(106, "基礎演習")}<td></td>${cell(107, "情報処理")}<td></td><td></td><td></td></tr>
<tr><td>4</td><td></td>${cell(108, "社会学概論")}<td></td><td></td>${cell(109, "体育")}<td></td></tr>
<tr><td>5</td><td></td><td></td><td></td>${cell(110, "ゼミナール")}<td></td><td></td></tr>
</tbody></table></div></main>`
);

function handle(req, res, { host, url }) {
    if (host === ROOM && url.pathname === "/ct/quiz") return sendHtml(res, QUIZ);
    if (host === ROOM && url.pathname === "/ct/course_101") return sendHtml(res, COURSE);
    if (host === ROOM && url.pathname === "/ct/home") return sendHtml(res, TIMETABLE);
    if (host === SYLLABUS && url.pathname === "/syllabus/conditions-result/") {
        return sendHtml(res, RESULTS);
    }
    if (host === SYLLABUS && url.pathname === "/syllabus/detail/") {
        return sendHtml(res, SYLLABUS_DETAIL);
    }
    sendHtml(res, layout("", ""));
}

const SCENES = [
    {
        file: "01-highlight",
        title: "誤りを選ぶ設問を見落とさない",
        text: "「誤っている」「ふさわしくない」などの語句を強調します。強調する語句は自分で追加できます。",
        async shoot(page) {
            await page.goto(`https://${ROOM}/ct/quiz`);
            await page.locator(".manaba-customizer-highlight").first().waitFor();
        }
    },
    {
        file: "02-syllabus",
        title: "シラバスをすぐ開く",
        text: "コースの画面からシラバスを開きます。検索結果が1件なら、そのまま詳細を表示します。",
        async shoot(page) {
            await page.goto(`https://${ROOM}/ct/course_101`);
            await page.locator(".manaba-syllabus-link").click();
            await until(() => page.url().includes("/syllabus/detail/"), 8000);
            await page.locator(".manaba-customizer-toast").waitFor();
            await wait(500);
        }
    },
    {
        file: "03-timetable",
        title: "時間割を平日だけに",
        text: "土曜日の列を隠して、平日の時間割を広く表示します。科目名も好きな名前に変えられます。",
        async shoot(page) {
            await page.goto(`https://${ROOM}/ct/home`);
            await wait(800);
        }
    },
    {
        file: "04-popup",
        title: "使う機能だけをオンに",
        text: "ツールバーのアイコンから、機能ごとにオン・オフを切り替えられます。",
        popup: true
    }
];

// 説明文と画面を1枚にまとめる
const compose = (scene, image, popup) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: ${CANVAS.width}px; height: ${CANVAS.height}px; background: #ffffff; font-family: ${FONT}; color: #0f172a; overflow: hidden; }
  .copy { position: absolute; left: 64px; top: 0; bottom: 0; width: 336px; display: flex; flex-direction: column; justify-content: center; }
  .rule { width: 40px; height: 4px; background: #5ea832; margin-bottom: 28px; }
  h1 { font-size: 34px; line-height: 1.4; margin: 0 0 20px; font-weight: 700; word-break: auto-phrase; }
  p { font-size: 17px; line-height: 1.8; margin: 0; color: #475569; word-break: auto-phrase; }
  .stage { position: absolute; left: 426px; top: 72px; width: ${SHOT.width + 2}px; height: ${SHOT.height + 2}px; }
  .screen { border: 1px solid #e2e8f0; display: block; }
  .stage.popup { background: #f1f5f9; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .stage.popup img { box-shadow: 0 12px 40px rgba(15, 23, 42, 0.18); max-height: ${SHOT.height - 48}px; }
</style></head><body>
<div class="copy"><div class="rule"></div><h1>${scene.title}</h1><p>${scene.text}</p></div>
<div class="stage${popup ? " popup" : ""}"><img class="${popup ? "" : "screen"}" src="${image}"></div>
</body></html>`;

const server = await startServer(handle);
const browser = await launchBrowser({ port: server.port });
try {
    // 時間割の科目名を1つ変えた状態にする
    await browser.worker.evaluate(() =>
        chrome.storage.sync.set({ subjectTitles: { course_110: "山田ゼミ" } })
    );

    for (const scene of SCENES) {
        const raw = path.join(RAW_DIR, `${scene.file}.png`);
        const page = await browser.context.newPage();
        if (scene.popup) {
            await page.setViewportSize({ width: 320, height: 600 });
            await page.goto(`chrome-extension://${browser.extensionId}/src/popup/popup.html`);
            await wait(800);
            await page.screenshot({ path: raw, fullPage: true });
        } else {
            await page.setViewportSize(SHOT);
            await scene.shoot(page);
            await page.screenshot({ path: raw });
        }
        await page.close();

        const sheet = await browser.context.newPage();
        await sheet.setViewportSize(CANVAS);
        const data = `data:image/png;base64,${fs.readFileSync(raw).toString("base64")}`;
        await sheet.setContent(compose(scene, data, scene.popup));
        await sheet.waitForLoadState("load");
        await wait(300);
        // ストアの要件 (透過なし) に合わせてJPEGで書き出す
        await sheet.screenshot({
            path: path.join(OUT_DIR, `${scene.file}.jpg`),
            type: "jpeg",
            quality: 95
        });
        await sheet.close();
        console.log(`${scene.file}.jpg`);
    }
} finally {
    await browser.close();
    await server.close();
    fs.rmSync(RAW_DIR, { recursive: true, force: true });
}
