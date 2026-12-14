// 「認証リクエストが見つかりませんでした」の画面を見つけて、バックグラウンドに知らせる
// ログインの途中で認証サーバーがリクエストの情報を失うと、この画面で行き止まりになる。
// バックグラウンド (redirect_recovery.js) が、元のmanabaのページを開き直してログインをやり直す。
(() => {
    const STALE_REQUEST_MESSAGE = "staleAuthRequest"; // redirect_recovery.js と合わせる
    const ERROR_TEXTS = [
        "認証リクエストが見つかりませんでした",
        "Could not find cached version of authentication request"
    ];

    const text = document.body?.innerText || "";
    if (ERROR_TEXTS.some((t) => text.includes(t))) {
        chrome.runtime.sendMessage({ type: STALE_REQUEST_MESSAGE }).catch(() => {});
    }
})();
