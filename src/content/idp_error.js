// manabaへのログインが行き止まりになった認証サーバーの画面を見つけて、バックグラウンドに知らせる
// 対象は「認証リクエストが見つかりませんでした」と「タイムアウトしました」の2つ。
// バックグラウンド (redirect_recovery.js) が、元のmanabaのページを開き直してログインをやり直す。
(() => {
    const STALE_REQUEST_MESSAGE = "staleAuthRequest"; // redirect_recovery.js と合わせる
    const MANABA_HOST = "room.chuo-u.ac.jp";
    const TIMEOUT_PATH = "/sso/timeout.cgi";
    const MAX_SAML_REQUEST_LENGTH = 10000;
    const ERROR_TEXTS = [
        "認証リクエストが見つかりませんでした",
        "Could not find cached version of authentication request"
    ];

    // SAMLRequest (deflateで圧縮したXMLをBase64にしたもの) から、ログイン先のホストを読む
    async function readServiceHost(samlRequest) {
        const bytes = Uint8Array.from(atob(samlRequest), (c) => c.charCodeAt(0));
        const stream = new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("deflate-raw"));
        const xml = await new Response(stream).text();
        const request = new DOMParser().parseFromString(xml, "text/xml");
        const url = request.documentElement.getAttribute(
            "AssertionConsumerServiceURL"
        );
        return new URL(url).hostname;
    }

    // 文言は表示言語で変わるため、URLで見分ける。
    // 自分でログアウトした場合や、manaba以外のサービスへのログインは対象にしない
    async function isManabaLoginTimeout() {
        const back = new URLSearchParams(location.search).get("back");
        if (!back) return false;
        try {
            const samlRequest = new URL(back, location.origin).searchParams.get(
                "SAMLRequest"
            );
            if (!samlRequest || samlRequest.length > MAX_SAML_REQUEST_LENGTH) {
                return false;
            }
            return (await readServiceHost(samlRequest)) === MANABA_HOST;
        } catch {
            return false;
        }
    }

    function isStaleRequestError() {
        const text = document.body?.innerText || "";
        return ERROR_TEXTS.some((t) => text.includes(t));
    }

    async function main() {
        const isDeadEnd =
            location.pathname === TIMEOUT_PATH
                ? await isManabaLoginTimeout()
                : isStaleRequestError();
        if (!isDeadEnd) return;
        await chrome.runtime.sendMessage({ type: STALE_REQUEST_MESSAGE });
    }

    main().catch(() => {});
})();
