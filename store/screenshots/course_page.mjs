// manabaのコースのトップページをまねた模擬ページ (スクリーンショットと紹介動画で使う)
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
  .contents i { width: 60px; height: 44px; border: 3px solid #ccc; background: linear-gradient(90deg, #ccc 40%, #fff 40%) 8px 8px / 36px 22px no-repeat; }
`;

// id: コースの番号。zoom: 小さく載せるときの倍率
export const coursePage = (id, { zoom = 1, width = 0 } = {}) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>コース</title>
<style>${CSS} html { zoom: ${zoom}; overflow: hidden; } ${width ? `body { width: ${width}px; }` : ""}</style></head><body>
<div class="nav"><span class="my">${PERSON}マイページ</span><span class="on">${BOARD}コース</span><span>${LAYERS}ポートフォリオ</span><span class="tool">検索</span><span class="tool">メモ一覧</span></div>
<div class="pageheader-course">
  <svg class="thumb" viewBox="0 0 60 60"><path fill="#d8d8d8" d="M0 0h30v30H0z"/><path fill="#b5b5b5" d="M30 30h30v30H30z"/><circle cx="30" cy="30" r="15" fill="#999" fill-opacity=".55"/></svg>
  <div class="pageheader-course-coursename"><span class="coursecode">0101</span><a id="coursename" href="/ct/course_${id}">憲法</a></div>
  <div class="pageheader-course-courseteacher">担当教員: <span class="courseteacher-name"><span>山田 花子</span></span><br>2026 春 月 1時限</div>
  <div class="menu"><span>小テスト</span><span>アンケート</span><span>レポート</span><span>成績</span><span class="gap">${CHAT}掲示板</span><span>${BOOK}コンテンツ</span></div>
</div>
<div class="cols">
  <div class="box"><h2>${NEWS}コースニュース</h2><ul class="news">${news.map(([t, d]) => `<li><a href="#">${t}</a><time>${d}</time></li>`).join("")}</ul><a class="more" href="#">コースニュース一覧</a></div>
  <div class="box"><h2>${CHAT}スレッド（更新順）</h2><p>スレッドはありません。</p><a class="more" href="#">スレッド一覧</a></div>
</div>
<div class="box wide"><h2>${BOOK}コンテンツ（更新順）</h2><div class="contents"><div><i></i><a href="#">講義資料</a></div></div></div>
</body></html>`;
