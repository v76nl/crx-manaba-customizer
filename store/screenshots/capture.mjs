// Chrome ウェブストアに載せるスクリーンショット (1280×800) を作る
// 実際のmanabaとシラバスには接続せず、配色と構成をまねた模擬ページに拡張機能を読み込ませて撮影する。
// ロゴや実在の教員名は入れない。
// 使い方: node store/screenshots/capture.mjs [撮る画像の名前 (例: 05-recovery)]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    IDP,
    ROOM,
    SYLLABUS,
    launchBrowser,
    redirect,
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

// 説明文の書体
const FONT = `"BIZ UDPGothic", "Yu Gothic UI", "Meiryo", sans-serif`;
// 模擬ページの書体 (manabaとシラバスに近いもの)
const PAGE_FONT = `"Meiryo", "Yu Gothic UI", sans-serif`;

const page = (title, css, body) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${title}</title>
<style>body { margin: 0; font-family: ${PAGE_FONT}; } ${css}</style></head><body>${body}</body></html>`;

// manaba風の配色
const MANABA_CSS = `
  body { background: #ffffff; color: #333333; font-size: 14px; }
  .titlebar { margin: 16px 16px 12px; padding: 8px 12px; background: #e3f6c8; border: 1px solid #a9d877; font-weight: 700; font-size: 15px; color: #222; }
  a { color: #1d4fa3; text-decoration: none; }
`;

const QUIZ = page(
    "小テスト",
    `${MANABA_CSS}
  .sheet { margin: 0 16px; border: 1px solid #a9d877; }
  .sheet-title { text-align: center; padding: 10px; border-bottom: 3px solid #a9d877; color: #555; }
  .meta { background: #f2f2f2; border-bottom: 1px solid #a9d877; padding: 8px 16px; text-align: right; color: #3a7d1c; }
  .meta b { background: #fff; color: #1d4fa3; padding: 2px 8px; margin: 0 16px 0 6px; }
  .field { background: #ddf7c1; padding: 20px 28px; }
  .paper { background: #fff; padding: 16px 16px 4px; }
  .q { margin-bottom: 18px; line-height: 1.7; }
  .q .req { color: #e00000; font-weight: 700; }
  .q ol { margin: 4px 0 0; padding-left: 30px; }
  .q li { padding: 1px 0; }
  .q li input { margin: 0 10px 0 2px; }
  .q textarea { width: 100%; height: 64px; margin-top: 6px; border: 1px solid #bbb; }`,
    `<div class="titlebar">小テスト</div>
<div class="sheet"><div class="sheet-title">小課題5</div>
<div class="meta">設問数<b>3</b>経過時間<b>00:00:12</b></div>
<div class="field"><div class="paper">
<div class="q">Q1: 日本国憲法に関する説明として適切でないものを選択せよ。<span class="req">(選択必須)</span>
<ol><li><input type="radio" name="a">国民主権を基本原理の一つとしている</li>
<li><input type="radio" name="a">天皇は国政に関する権能を有しない</li>
<li><input type="radio" name="a">憲法改正には国民投票を必要としない</li></ol></div>
<div class="q">Q2: 三権分立の説明として正しいものを選択せよ。<span class="req">(選択必須)</span>
<ol><li><input type="radio" name="b">国会は国の唯一の立法機関である</li>
<li><input type="radio" name="b">内閣は最高裁判所の長官を任命する</li></ol></div>
<div class="q">Q3: 基本的人権について、誤っているものを選択せよ。<span class="req">(選択必須)</span>
<ol><li><input type="radio" name="c">表現の自由は公共の福祉による制約を受けることがある</li>
<li><input type="radio" name="c">外国人にはいかなる人権も保障されない</li></ol></div>
</div></div></div>`
);

const COURSE = page(
    "コース",
    `${MANABA_CSS}
  .pageheader-course-coursename { margin: 16px; font-size: 20px; font-weight: 700; }
  .pageheader-course-coursename a { color: #222; }
  .coursecode { font-size: 13px; font-weight: 400; color: #777; margin-left: 12px; }
  .pageheader-course-courseteacher { margin: 0 16px; color: #555; }`,
    `<div class="pageheader-course-coursename"><a id="coursename" href="/ct/course_101">憲法</a><span class="coursecode">0101</span></div>
<div class="pageheader-course-courseteacher"><span class="courseteacher-name"><span>山田 花子</span></span></div>`
);

const cell = (id, name) =>
    `<td class="course"><a href="/ct/course_${id}">${name}</a><i class="star">★</i><div class="icons"><i></i><i></i><i></i><i></i><i></i></div></td>`;
const empty = "<td></td>";
const TIMETABLE = page(
    "マイページ",
    `${MANABA_CSS}
  .tabs { margin: 0 16px; display: flex; gap: 6px; border-bottom: 1px solid #a9d877; }
  .tabs span { padding: 6px 18px; border: 1px solid #ccc; border-bottom: 0; color: #555; background: #fafafa; }
  .tabs span.on { background: #e3f6c8; border-color: #a9d877; color: #3a7d1c; font-weight: 700; }
  #courselistweekly { margin: 10px 16px; }
  table { border-collapse: collapse; width: 100%; table-layout: fixed; }
  th, td { border: 1px solid #c9d9b4; height: 74px; vertical-align: top; padding: 6px 8px; position: relative; font-size: 13px; }
  th { height: auto; background: #e3f6c8; color: #3a7d1c; padding: 6px; }
  tr > :first-child { width: 36px; background: #f5f5f5; color: #555; vertical-align: middle; font-weight: 400; }
  td.course { background: #f1fbe4; box-shadow: inset 0 0 0 1px #a9d877; }
  .star { position: absolute; top: 6px; right: 8px; color: #d6d6d6; font-style: normal; }
  .icons { margin-top: 8px; display: flex; gap: 5px; }
  .icons i { width: 13px; height: 11px; background: #d4d4d4; display: block; }
  .icons i:nth-child(2) { background: #e25555; }`,
    `<div class="titlebar">コース一覧</div>
<div class="tabs"><span>サムネイル</span><span>リスト</span><span class="on">曜日</span></div>
<div id="courselistweekly"><table><tbody>
<tr><th></th><th>月</th><th>火</th><th>水</th><th>木</th><th>金</th><th>土</th></tr>
<tr><td>1</td>${cell(101, "憲法")}${empty}${cell(102, "ミクロ経済学")}${empty}${cell(103, "英語 IA")}${empty}</tr>
<tr><td>2</td>${empty}${cell(104, "統計学")}${empty}${cell(105, "民法総則")}${empty}${cell(111, "集中講義")}</tr>
<tr><td>3</td>${cell(106, "基礎演習")}${empty}${cell(107, "データベース論")}${empty}${empty}${empty}</tr>
<tr><td>4</td>${empty}${cell(108, "社会学概論")}${empty}${empty}${cell(109, "健康・スポーツ")}${empty}</tr>
<tr><td>5</td>${empty}${empty}${empty}${cell(110, "演習 II")}${empty}${empty}</tr>
</tbody></table></div>`
);

// シラバス風の配色 (ロゴは入れず、見出しの文字だけにする)
const SYLLABUS_CSS = `
  body { background: #fff; color: #646464; font-size: 13px; }
  .header { display: flex; align-items: center; gap: 14px; padding: 14px 20px; border-bottom: 2px solid #666; }
  .header::before, .header::after { content: ""; width: 6px; height: 34px; background: #be0d00; }
  .header::after { margin-left: auto; }
  .header b { font-size: 17px; color: #333; }
  .main { display: flex; }
  .left { width: 150px; background: #e6e6e6; padding: 14px 10px; min-height: 560px; }
  .left div { background: #fff; border: 1px solid #999; padding: 7px 8px; margin-bottom: 8px; font-weight: 700; color: #333; font-size: 12px; }
  .right { flex: 1; padding: 12px 18px; }
  .crumb { font-size: 12px; margin: 0 0 12px; }
  h3 { border-left: 5px double #be0d00; padding: 4px 10px; font-size: 16px; font-weight: 400; margin: 0 0 12px; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 14px; }
  th { background: #be0d00; color: #fff; font-weight: 400; padding: 6px 8px; border: 1px solid #ccc; text-align: left; }
  td { border: 1px solid #ccc; padding: 6px 8px; }
  h4 { border-bottom: 2px solid #be0d00; padding: 0 0 5px 5px; margin: 16px 0 8px; font-size: 14px; font-weight: 400; color: #333; }
  .item { padding: 0 6px; line-height: 1.8; }`;

const SYLLABUS_DETAIL = page(
    "シラバス",
    SYLLABUS_CSS,
    `<div class="header"><b>シラバスデータベース</b></div>
<div class="main"><div class="left"><div>フリーワード検索</div><div>条件指定検索</div></div>
<div class="right"><p class="crumb">ホーム ＞ 講義詳細：憲法</p><h3>シラバス</h3>
<table><tr><th>授業科目名</th><th>年度</th><th>学期</th><th>開講曜日・時限</th><th>担当教員</th><th>配当年次</th><th>単位数</th></tr>
<tr><td>憲法</td><td>2026</td><td>前期</td><td>月1</td><td>山田 花子</td><td>1年次配当</td><td>2</td></tr></table>
<h4>授業の概要</h4><div class="item">日本国憲法の基本原理と人権規定について、代表的な判例を読みながら学びます。</div>
<h4>到達目標</h4><div class="item">憲法の基本的な考え方を理解し、具体的な事例に当てはめて説明できる。</div>
<h4>成績評価の方法・基準</h4><div class="item">期末試験 60%、小テスト 40%</div>
</div></div>`
);

const RESULTS = page(
    "検索結果",
    SYLLABUS_CSS,
    `<p class="kensuu"><strong>1</strong>件中1～1件を表示</p>
<table><tr><td>憲法</td><td><a href="/syllabus/detail/?id=101">詳細</a></td></tr></table>`
);

// ログインが行き止まりになる画面 (文言だけをまねたもの)
const LOGIN_ERROR = page("エラー", "", "<h1>認証リクエストが見つかりませんでした。</h1>");
let loginFails = false;

// 復旧後に開くコースのページ
const COURSE_NEWS = COURSE.replace(
    "</body>",
    `<div class="titlebar">コースニュース</div>
<style>.news { margin: 0 16px; border: 1px solid #ddd; } .news div { padding: 11px 12px; border-bottom: 1px solid #eee; }</style>
<div class="news"><div>第6回の講義資料を公開しました</div><div>小課題5の締め切りは今週金曜日です</div><div>期末試験の範囲について</div><div>第5回の講義資料を公開しました</div></div></body>`
);

function handle(req, res, { host, url }) {
    if (host === IDP) return sendHtml(res, LOGIN_ERROR);
    if (host === ROOM && url.pathname === "/ct/course_201") {
        if (loginFails) {
            loginFails = false;
            return redirect(res, `https://${IDP}/saml/saml2/idp/SSOService.php?RequestID=_0`);
        }
        return sendHtml(res, COURSE_NEWS);
    }
    if (host === ROOM && url.pathname === "/ct/quiz") return sendHtml(res, QUIZ);
    if (host === ROOM && url.pathname === "/ct/course_101") return sendHtml(res, COURSE);
    if (host === ROOM && url.pathname === "/ct/home") return sendHtml(res, TIMETABLE);
    if (host === SYLLABUS && url.pathname === "/syllabus/conditions-result/") {
        return sendHtml(res, RESULTS);
    }
    if (host === SYLLABUS && url.pathname === "/syllabus/detail/") {
        return sendHtml(res, SYLLABUS_DETAIL);
    }
    sendHtml(res, page("", "", ""));
}

const SCENES = [
    {
        file: "01-highlight",
        title: "誤りを選ぶ設問を見落とさない",
        text: "「適切でない」「誤っている」などの語句を強調します。強調する語句は自分で追加できます。",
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
    },
    {
        file: "05-recovery",
        title: "ログインのエラーから自動で復帰",
        text: "ログインの途中で止まっても、開こうとしていたページを自動で開き直します。",
        size: { width: 400, height: 376 },
        async shoot(page) {
            loginFails = true;
            await page.goto(`https://${ROOM}/ct/course_201`);
            // 拡張機能が実際にエラーの画面から戻るのを待つ
            await page.locator("#coursename").waitFor();
            await wait(800);
        },
        stage: (image) => `<div class="recovery">
  <div class="errors">
    <div><b>リダイレクトが多すぎます</b><span>ERR_TOO_MANY_REDIRECTS</span></div>
    <div><b>認証リクエストが見つかりませんでした</b></div>
    <div><b>タイムアウトしました</b></div>
  </div>
  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#5ea832" stroke-width="2.5"><path d="M3 12h17M13 5l7 7-7 7"/></svg>
  <img src="${image}">
</div>`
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
  .recovery { width: 100%; height: 100%; background: #f1f5f9; display: flex; align-items: center; justify-content: space-between; padding: 0 28px; }
  .errors { width: 270px; display: grid; gap: 20px; }
  .errors div { background: #fff; height: 112px; padding: 0 20px; display: flex; flex-direction: column; justify-content: center; gap: 6px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.08); }
  .errors b { font-size: 17px; line-height: 1.5; word-break: auto-phrase; }
  .errors span { font-size: 12px; color: #64748b; }
  .recovery img { box-shadow: 0 12px 40px rgba(15, 23, 42, 0.18); }
  .stage.popup { background: #f1f5f9; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .stage.popup img { box-shadow: 0 12px 40px rgba(15, 23, 42, 0.18); max-height: ${SHOT.height - 48}px; }
</style></head><body>
<div class="copy"><div class="rule"></div><h1>${scene.title}</h1><p>${scene.text}</p></div>
<div class="stage${popup ? " popup" : ""}">${scene.stage ? scene.stage(image) : `<img class="${popup ? "" : "screen"}" src="${image}">`}</div>
</body></html>`;

const server = await startServer(handle);
const browser = await launchBrowser({ port: server.port });
try {
    // 時間割の科目名を1つ変えた状態にする
    await browser.worker.evaluate(() =>
        chrome.storage.sync.set({ subjectTitles: { course_110: "山田ゼミ" } })
    );

    const only = process.argv[2];
    for (const scene of SCENES.filter((s) => !only || s.file === only)) {
        const raw = path.join(RAW_DIR, `${scene.file}.png`);
        const page = await browser.context.newPage();
        if (scene.popup) {
            await page.setViewportSize({ width: 320, height: 600 });
            await page.goto(`chrome-extension://${browser.extensionId}/src/popup/popup.html`);
            await wait(800);
            await page.screenshot({ path: raw, fullPage: true });
        } else {
            await page.setViewportSize(scene.size || SHOT);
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
