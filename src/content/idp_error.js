// 「認証リクエストが見つかりませんでした」の画面から、manabaを開き直す
// ログインの途中のURL (SSOService.php?RequestID=...) をブックマークしたり、タブを復元したりすると、
// 認証サーバーにはそのリクエストが残っていないため、この画面で行き止まりになる。
// manabaを開き直せば、新しいリクエストでログインからやり直せる。
(() => {
    const MANABA_URL = "https://room.chuo-u.ac.jp/ct/home";
    // 開き直してもまたこの画面になった場合に、何度も移動し続けないための待機時間
    const RETRY_GUARD_MS = 60 * 1000;
    const LAST_REDIRECT_KEY = "manabaCustomizer:staleRequestRedirectedAt";
    const ERROR_TEXTS = [
        "認証リクエストが見つかりませんでした",
        "Could not find cached version of authentication request"
    ];

    function isStaleRequestError() {
        const text = document.body?.innerText || "";
        return ERROR_TEXTS.some((t) => text.includes(t));
    }

    function redirectedRecently() {
        const last = Number(sessionStorage.getItem(LAST_REDIRECT_KEY));
        return Date.now() - last < RETRY_GUARD_MS;
    }

    function start() {
        if (!isStaleRequestError() || redirectedRecently()) return;
        sessionStorage.setItem(LAST_REDIRECT_KEY, String(Date.now()));
        location.replace(MANABA_URL);
    }

    const defaults = { enabled: true, autoRecoverRedirectLoop: true };
    chrome.storage.sync.get(defaults, (items) => {
        const useSettings = (settings) => {
            if (settings.enabled && settings.autoRecoverRedirectLoop) start();
        };
        if (chrome.runtime.lastError) {
            chrome.storage.local.get(defaults, useSettings);
        } else {
            useSettings(items);
        }
    });
})();
