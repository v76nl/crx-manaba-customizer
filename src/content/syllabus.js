(() => {
    // manabaのシラバス検索リンクに付けた目印。自分で検索したときは動かさない
    const LINK_MARKER = "#manaba-customizer";
    const RESULTS_PATH = "/syllabus/conditions-result/";
    const DETAIL_PATH = "/syllabus/detail/";
    // 自動で開いた詳細ページで通知を出すための記録 (シラバスのタブ内だけで使う)
    const AUTO_OPENED_KEY = "manabaCustomizer:autoOpenedSyllabus";

    const FILE_ICON = [
        "M14 3v4a1 1 0 0 0 1 1h4",
        "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z",
        "M9 13h6",
        "M9 17h4"
    ];
    const BACK_ICON = ["M9 14l-4 -4l4 -4", "M5 10h11a4 4 0 1 1 0 8h-1"];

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

        const resultsUrl = new URL(location.href);
        resultsUrl.hash = "";
        sessionStorage.setItem(
            AUTO_OPENED_KEY,
            JSON.stringify({ detailUrl: detailUrl.href, resultsUrl: resultsUrl.href })
        );
        // 検索結果を履歴に残さず、「戻る」でmanabaに戻れるようにする
        location.replace(detailUrl.href);
    }

    function notifyAutoOpened() {
        const saved = sessionStorage.getItem(AUTO_OPENED_KEY);
        if (!saved) return;
        sessionStorage.removeItem(AUTO_OPENED_KEY);

        let record = null;
        try {
            record = JSON.parse(saved);
        } catch {
            return;
        }
        const resultsUrl = new URL(record?.resultsUrl ?? "", location.origin);
        if (
            record?.detailUrl !== location.href ||
            resultsUrl.origin !== location.origin ||
            resultsUrl.pathname !== RESULTS_PATH ||
            typeof window.showToast !== "function"
        ) {
            return;
        }

        window.showToast("1件だけだったので詳細を開きました", "info", 6000, {
            iconPaths: FILE_ICON,
            action: { label: "検索結果", href: resultsUrl.href, iconPaths: BACK_ICON }
        });
    }

    if (location.pathname === DETAIL_PATH) {
        notifyAutoOpened();
        return;
    }
    if (location.hash !== LINK_MARKER) return;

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
