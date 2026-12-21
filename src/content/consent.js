// 認証サーバーの「サービスに送信する情報」の画面で、前に自分で同意した内容と同じなら「同意する」を押す
// 覚えるのは、送り先の見出しと、送ることを選んだ属性の種類だけ。属性の値 (ユーザーIDなど) は読み取らない。
// 画面の作りが想定と違うときは、何もしない (手動で同意すれば先へ進める)。
(() => {
    const APPROVAL_KEY = "consentApproval";
    const LAST_CLICK_KEY = "manabaCustomizer:autoConsentClickedAt";
    // 押しても同じ画面に戻るときに、押し続けないための待機時間
    const RETRY_GUARD_MS = 60 * 1000;
    const SERVICE_PATTERN = /manaba/i;

    const byId = (id) => document.getElementById(id);

    // 送り先と、送る属性の種類を1つの文字列にする。読み取れなければ null
    function readRequest() {
        const service = document.querySelector("h1.title")?.textContent.trim();
        if (!service || !SERVICE_PATTERN.test(service)) return null;

        // 必須の属性は hidden、選べる属性はチェックボックスで並んでいる。value は属性の種類で、本人の情報ではない
        const attributes = [
            ...document.querySelectorAll(
                'form[name="consent"] input[name="selected_attrs[]"]'
            )
        ].map((input) => [
            input.value,
            input.type === "hidden" || input.checked
        ]);
        return attributes.length ? JSON.stringify([service, attributes]) : null;
    }

    // 利用者が自分で押したボタンに合わせて、同意を覚えるか消す
    function handleClick(event) {
        if (!event.isTrusted) return;
        if (byId("agree_button")?.contains(event.target)) {
            const request = readRequest();
            if (request && byId("saveconsent")?.checked) {
                chrome.storage.local.set({ [APPROVAL_KEY]: request });
            } else {
                chrome.storage.local.remove(APPROVAL_KEY);
            }
        } else if (byId("deny_button")?.contains(event.target)) {
            chrome.storage.local.remove(APPROVAL_KEY);
        }
    }

    function clickedRecently() {
        const clickedAt = Number(sessionStorage.getItem(LAST_CLICK_KEY));
        return Date.now() - clickedAt < RETRY_GUARD_MS;
    }

    async function start() {
        const agreeButton = byId("agree_button");
        if (!agreeButton) return;
        document.addEventListener("click", handleClick, true);

        const { [APPROVAL_KEY]: approved } =
            await chrome.storage.local.get(APPROVAL_KEY);
        if (!approved || approved !== readRequest() || clickedRecently()) {
            return;
        }
        sessionStorage.setItem(LAST_CLICK_KEY, String(Date.now()));
        agreeButton.click();
    }

    const defaults = { enabled: true, autoLogin: true };
    chrome.storage.sync.get(defaults, (items) => {
        const useSettings = (settings) => {
            if (settings.enabled && settings.autoLogin) start();
        };
        if (chrome.runtime.lastError) {
            chrome.storage.local.get(defaults, useSettings);
        } else {
            useSettings(items);
        }
    });
})();
