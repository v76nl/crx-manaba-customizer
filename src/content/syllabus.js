(() => {
    // manabaのシラバス検索リンクに付けた目印。自分で検索したときは動かさない
    const LINK_MARKER = "#manaba-customizer";
    const DETAIL_PATH = "/syllabus/detail/";

    if (location.hash !== LINK_MARKER) return;

    function openSingleResult() {
        const count = Number(
            document.querySelector(".kensuu strong")?.textContent.trim()
        );
        const detailUrls = [
            ...new Set(
                [...document.querySelectorAll(`a[href*="${DETAIL_PATH}"]`)].map(
                    (link) => link.href
                )
            )
        ];
        if (count !== 1 || detailUrls.length !== 1) return;

        const detailUrl = new URL(detailUrls[0]);
        if (
            detailUrl.origin !== location.origin ||
            detailUrl.pathname !== DETAIL_PATH
        ) {
            return;
        }
        // 検索結果を履歴に残さず、「戻る」でmanabaに戻れるようにする
        location.replace(detailUrl.href);
    }

    const defaults = { enabled: true, openSingleSyllabus: true };
    chrome.storage.sync.get(defaults, (items) => {
        const useSettings = (settings) => {
            if (settings.enabled && settings.openSingleSyllabus) {
                openSingleResult();
            }
        };
        if (chrome.runtime.lastError) {
            chrome.storage.local.get(defaults, useSettings);
        } else {
            useSettings(items);
        }
    });
})();
