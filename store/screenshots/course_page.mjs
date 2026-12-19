// manabaのコース・レポート提出・マイページをまねた模擬ページ (スクリーンショットと紹介動画で使う)
// 配置と配色は本物に合わせ、科目名・教員名・お知らせは架空のものにする。
// 大学のロゴが入る上の帯は入れず、その下のメニューから始める。

const icon = (body, size = 18) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor">${body}</svg>`;
const PERSON = icon('<circle cx="12" cy="7" r="4.5"/><path d="M3 22c0-6 4-9 9-9s9 3 9 9z"/>', 14);
const BOARD = icon('<path d="M10 3h13v11H12z"/><circle cx="6" cy="9" r="3"/><path d="M1 21c0-5 2-8 5-8s5 3 5 8z"/>');
const LAYERS = icon('<path d="M12 2l11 5-11 5L1 7zM1 12l11 5 11-5v3l-11 5-11-5z"/>');
const CHAT = icon('<path d="M2 3h20v14H11l-5 5v-5H2z"/>');
const BOOK = icon('<path d="M1 4c4-1 8-1 10 1v16c-2-2-6-2-10-1zM23 4c-4-1-8-1-10 1v16c2-2 6-2 10-1z"/>', 20);
const NEWS = icon('<circle cx="12" cy="6" r="3.5"/><circle cx="5" cy="16" r="3"/><circle cx="19" cy="16" r="3"/><path d="M11 9h2v4h6v2h-2v-1H7v1H5v-2h6z"/>');

const news = [
    ["第6回の講義資料を公開しました", "2026-06-12"],
    ["小課題5の締め切りについて", "2026-06-10"],
    ["期末試験の範囲について", "2026-06-05"]
];

const CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; background: #fff; color: #222; font: 15px/1.5 "Meiryo", "Yu Gothic UI", sans-serif; }
  a { color: #24479c; text-decoration: none; }
  svg { flex: none; }
  .nav { display: flex; align-items: flex-end; height: 40px; padding-left: 12px; background: linear-gradient(#fff, #ececec); border-top: 1px solid #ddd; border-bottom: 4px solid #55a512; font-weight: 700; font-size: 14px; }
  .nav span { height: 35px; display: flex; align-items: center; gap: 7px; padding: 0 22px; color: #555; border-right: 1px solid #ccc; }
  .nav .my { height: 31px; padding: 0 16px; margin-right: 10px; background: linear-gradient(#6fbf22, #429400); color: #fff; border: 0; border-radius: 4px 4px 0 0; }
  .nav .on { background: linear-gradient(#f3fce6, #c6ee9b); color: #2d7a00; }
  .nav .tool { height: 25px; margin: 0 0 4px auto; padding: 0 16px; background: #f7f7f7; border: 1px solid #c4c4c4; color: #666; font-size: 13px; }
  .nav .tool + .tool { margin-left: 10px; margin-right: 14px; }
  .pageheader-course { position: relative; height: 131px; background: linear-gradient(#f2f2f2, #fafafa); border-bottom: 2px solid #bbb; }
  .thumb { position: absolute; left: 42px; top: 11px; width: 64px; height: 63px; border: 2px solid #ccc; background: #fff; }
  .pageheader-course-coursename { position: absolute; left: 120px; top: 8px; display: flex; flex-direction: column; }
  .coursecode { color: #888; font-size: 14px; }
  .coursecode .manaba-syllabus-link { margin-left: 12px; }
  #coursename { font-size: 18px; line-height: 1.4; }
  .pageheader-course-courseteacher { position: absolute; right: 0; top: 0; width: 232px; height: 78px; padding: 12px 0 0 14px; border-left: 4px solid #ccc; font-size: 14px; line-height: 1.9; }
  .menu { position: absolute; left: 120px; right: 46px; bottom: 0; display: flex; }
  .menu span { height: 36px; display: flex; align-items: center; gap: 7px; padding: 0 22px; background: linear-gradient(#fff, #e9e9e9); border: 1px solid #ccc; border-bottom: 0; margin-left: -1px; color: #555; font-weight: 700; font-size: 13px; }
  .menu .gap { margin-left: auto; }
  .menu svg { color: #bbb; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; padding: 0 26px; margin-top: 30px; }
  .box { border: 1px solid #9cc56c; height: 226px; position: relative; }
  .box h2 { margin: 0; height: 38px; display: flex; align-items: center; gap: 7px; padding: 0 10px; background: linear-gradient(#dff7bf, #d5f3b2); border-bottom: 2px solid #8cc152; font-size: 15px; }
  .box h2 svg { color: #69ad1e; }
  .news { list-style: none; margin: 8px 18px; padding: 0; }
  .news li { display: flex; align-items: center; height: 37px; border-bottom: 1px dotted #999; white-space: nowrap; }
  .news li::before { content: ""; width: 7px; height: 7px; margin: 0 14px 0 3px; background: #a6d46f; transform: rotate(45deg); }
  .news time { margin-left: auto; padding: 0 6px 0 12px; font-size: 14px; }
  .more { position: absolute; right: 18px; bottom: 8px; }
  .more::before { content: ""; display: inline-block; width: 6px; height: 6px; margin: 0 8px 2px 0; border: solid #4a86d8; border-width: 2px 2px 0 0; transform: rotate(45deg); }
  .box p { margin: 14px; }
  .wide { margin: 26px; height: auto; }
  .contents { background: #eee; padding: 14px 12px; }
  .contents div { width: 274px; height: 90px; padding: 12px 14px; background: #fff; border: 1px solid #ccc; display: flex; gap: 10px; }
  .menu .on { background: linear-gradient(#f6fdec, #cdeea6); border-bottom: 3px solid #6db92a; color: #3c8a10; }
  .report-page { width: 900px; margin: 18px auto 0; }
  .report-page h1 { margin: 0 0 12px; padding: 1px 10px; border-left: 5px solid #7cc22e; font-size: 16px; }
  .steps { display: flex; gap: 14px; margin-bottom: 8px; font-size: 12px; font-weight: 700; color: #888; }
  .steps span { padding: 4px 24px 4px 16px; background: #eee; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%); }
  .steps .on { background: #7fc3ec; color: #fff; }
  .report-page table { width: 100%; border-collapse: collapse; border: 1px solid #9ccf5f; font-size: 13px; }
  .report-page caption { padding: 5px; background: #dcf9b8; border: 1px solid #9ccf5f; border-bottom: 3px solid #8ccb45; color: #2d7a3c; font-weight: 700; }
  .report-page th { width: 270px; padding: 4px; border-right: 1px solid #9ccf5f; }
  .report-page td { padding: 4px 10px; }
  .report-page td b { color: #e60000; font-size: 15px; }
  .form { margin-top: 10px; padding: 12px 0 8px; background: #f6f6f6; border: 1px solid #ccc; border-top: 3px solid #8ccb45; text-align: center; font-size: 13px; }
  .form .report-form { width: 60%; margin: 0 auto; }
  .form textarea { display: block; width: 100%; height: 200px; margin: 0; border: 1px solid #888; background: #ecfbff; font: 14px/1.5 "Meiryo", sans-serif; resize: none; }
  .form em { font-style: normal; font-size: 18px; color: #7cc22e; }
  .form button { padding: 4px 14px; border: 1px solid #999; border-radius: 4px; background: linear-gradient(#fff, #e6e6e6); font: inherit; }
  .mypage { position: relative; height: 92px; background: linear-gradient(#f2f2f2, #fafafa); border-bottom: 2px solid #bbb; }
  .mypage .face { position: absolute; left: 40px; top: 12px; width: 62px; height: 62px; background: #ddd; color: #b5b5b5; }
  .mypage a { position: absolute; left: 118px; top: 12px; font-size: 19px; }
  .mypage div { position: absolute; left: 118px; bottom: 0; display: flex; gap: 14px; }
  .mypage div span { height: 37px; padding: 8px 38px; background: linear-gradient(#fff, #e9e9e9); border: 1px solid #ccc; border-bottom: 0; color: #555; font-size: 13px; font-weight: 700; }
  .mypage div .on { background: linear-gradient(#fff, #d8f3b6); border-bottom: 3px solid #6db92a; color: #4d9c17; }
  .home { display: grid; grid-template-columns: 1fr 270px; gap: 20px; padding: 24px 20px; align-items: start; }
  .home .box { height: auto; margin-bottom: 18px; }
  .notice { list-style: none; margin: 0 16px; padding: 0; }
  .notice li { display: flex; gap: 34px; padding: 9px 6px; border-bottom: 1px dotted #999; white-space: nowrap; }
  .notice li:last-child { border: 0; }
  .search { display: flex; gap: 6px; margin: 16px 14px; }
  .search i { flex: 1; height: 26px; padding: 1px 6px; border: 1px solid #888; background: #ecfbff; color: #777; font-style: normal; font-size: 13px; }
  .search b { width: 46px; height: 26px; border: 1px solid #aaa; border-radius: 4px; background: linear-gradient(#fff, #e6e6e6); color: #666; display: grid; place-items: center; }
  .record { margin: 0; padding: 8px 12px; border-top: 1px solid #a9d877; font-size: 13px; }
  .record b { display: block; margin-bottom: 4px; }
  .record time { display: block; color: #1f7a3c; font-weight: 700; }
  .record a { display: block; margin-left: 16px; }
  .contents i { width: 60px; height: 44px; border: 3px solid #ccc; background: linear-gradient(90deg, #ccc 40%, #fff 40%) 8px 8px / 36px 22px no-repeat; }
`;

// zoom: 小さく載せるときの倍率。width: 本文の横幅 (0 なら画面に合わせる)
const page = (title, body, { zoom = 1, width = 0 } = {}) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${title}</title>
<style>${CSS} html { zoom: ${zoom}; overflow: hidden; } ${width ? `body { width: ${width}px; }` : ""}</style></head><body>${body}</body></html>`;

const nav = (inCourse) => `
<div class="nav"><span class="my">${PERSON}マイページ</span><span class="${inCourse ? "on" : ""}">${BOARD}コース</span><span>${LAYERS}ポートフォリオ</span><span class="tool">検索</span><span class="tool">メモ一覧</span></div>`;

const courseHeader = (id, active = "") => `${nav(true)}
<div class="pageheader-course">
  <svg class="thumb" viewBox="0 0 60 60"><path fill="#d8d8d8" d="M0 0h30v30H0z"/><path fill="#b5b5b5" d="M30 30h30v30H30z"/><circle cx="30" cy="30" r="15" fill="#999" fill-opacity=".55"/></svg>
  <div class="pageheader-course-coursename"><span class="coursecode">0101</span><a id="coursename" href="/ct/course_${id}">憲法</a></div>
  <div class="pageheader-course-courseteacher">担当教員: <span class="courseteacher-name"><span>山田 花子</span></span><br>2026 春 月 1時限</div>
  <div class="menu">${["小テスト", "アンケート", "レポート", "成績"].map((name) => `<span${name === active ? ' class="on"' : ""}>${name}</span>`).join("")}<span class="gap">${CHAT}掲示板</span><span>${BOOK}コンテンツ</span></div>
</div>`;

// コースのトップページ。id: コースの番号
export const coursePage = (id, options) => page("コース", `${courseHeader(id)}
<div class="cols">
  <div class="box"><h2>${NEWS}コースニュース</h2><ul class="news">${news.map(([t, d]) => `<li><a href="#">${t}</a><time>${d}</time></li>`).join("")}</ul><a class="more" href="#">コースニュース一覧</a></div>
  <div class="box"><h2>${CHAT}スレッド（更新順）</h2><p>スレッドはありません。</p><a class="more" href="#">スレッド一覧</a></div>
</div>
<div class="box wide"><h2>${BOOK}コンテンツ（更新順）</h2><div class="contents"><div><i></i><a href="#">講義資料</a></div></div></div>`, options);

// レポートの提出ページ。回答欄のまわりの要素は、拡張機能のCSSが効くよう本物と同じクラス名にする
export const reportPage = (id, options) => page("レポート", `${courseHeader(id, "レポート")}
<div class="report-page">
  <h1>レポート提出窓口</h1>
  <div class="steps"><span class="on">入 力</span><span>確 認</span><span>完 了</span></div>
  <table><caption>第5回 レポート課題</caption>
    <tr><th>問題</th><td>違憲審査制の意義について、具体的な判例を一つ挙げて説明しなさい。</td></tr>
    <tr><th>受付終了日時</th><td>2026-06-19 16:00</td></tr>
    <tr><th>状態</th><td>受付中　<b>まだ提出していません</b></td></tr>
  </table>
  <div class="form"><div class="report-form"><textarea></textarea></div><em>60</em> 文字<br><button>プレビュー（次へ）</button></div>
</div>`, options);

const notices = [
    ["2026-06-12", "manabaのメンテナンスについて"],
    ["2026-06-08", "小テストを受験するときの注意点"],
    ["2026-06-01", "パスワードの管理について"],
    ["2026-05-20", "リマインダメールの設定について"],
    ["2026-05-11", "スマートフォンを買い替えるときの注意点"],
    ["2026-04-06", "履修登録とコースの表示について"]
];
const SEARCH = icon('<path d="M10 2a8 8 0 1 0 5 14l6 6 2-2-6-6a8 8 0 0 0-7-12zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/>', 16);

// マイページ。大学のロゴと、他社のサービスのボタンは入れない
export const myPage = (options) => page("マイページ", `${nav(false)}
<div class="mypage"><svg class="face" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="9" r="6"/><path d="M3 24c0-6 4-9 9-9s9 3 9 9z"/></svg><a href="#">中央 太郎さんのマイページ</a><div><span class="on">トップ</span><span>未提出課題</span></div></div>
<div class="home">
  <div>
    <div class="box"><h2>お知らせ</h2><ul class="notice">${notices.map(([d, t]) => `<li><time>${d}</time><a href="#">${t}</a></li>`).join("")}</ul></div>
    <div class="box"><h2>${BOARD}コース一覧</h2></div>
  </div>
  <div>
    <div class="box"><h2>${SEARCH}シラバス検索</h2><div class="search"><i>キーワードから探す</i><b>${SEARCH}</b></div></div>
    <div class="box"><h2>${BOOK}課題</h2>
      <div class="record"><b>未提出課題</b><a href="#">第5回 レポート課題</a></div>
      <div class="record"><b>提出記録</b><time>06/11 11:21</time><a href="#">小課題5</a><time>06/08 21:02</time><a href="#">第4回 レポート課題</a></div>
    </div>
  </div>
</div>`, options);
