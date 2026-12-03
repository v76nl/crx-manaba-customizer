// ページ上トースト通知ユーティリティ
(() => {
    const SVG_NS = "http://www.w3.org/2000/svg";

    // 線画アイコン (Tabler Icons と同じ 24px グリッド)
    function createIcon(paths, size) {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("width", String(size));
        svg.setAttribute("height", String(size));
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");
        svg.style.flexShrink = "0";
        for (const d of paths) {
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", d);
            svg.append(path);
        }
        return svg;
    }

    function createAction({ label, href, iconPaths }) {
        const link = document.createElement("a");
        link.href = href;
        link.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 4px;
            margin-left: 2px;
            padding-left: 10px;
            border-left: 1px solid rgba(255, 255, 255, 0.3);
            color: #ffffff;
            font-weight: 700;
            text-decoration: none;
            white-space: nowrap;
        `;
        if (iconPaths) link.append(createIcon(iconPaths, 14));
        link.append(label);
        return link;
    }

    // options.iconPaths: 先頭のアイコン / options.action: { label, href, iconPaths } の操作リンク
    function showToast(message, type = "info", duration = 3000, options = {}) {
        let toastContainer = document.getElementById(
            "manaba-customizer-toast-container"
        );
        if (!toastContainer) {
            toastContainer = document.createElement("div");
            toastContainer.id = "manaba-customizer-toast-container";
            toastContainer.style.cssText = `
                position: fixed;
                bottom: 24px;
                right: 24px;
                z-index: 999999;
                display: flex;
                flex-direction: column;
                gap: 8px;
                pointer-events: none;
                font-family: "BIZ UDPGothic", "Hiragino Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            `;
            document.body.appendChild(toastContainer);
        }

        const toast = document.createElement("div");
        toast.className = `manaba-customizer-toast ${type}`;

        const bgColors = {
            info: "#1e293b",
            success: "#2e7d32",
            warning: "#d97706",
            error: "#dc2626"
        };

        toast.style.cssText = `
            background-color: ${bgColors[type] || bgColors.info};
            color: #ffffff;
            padding: 10px 16px;
            font-size: 13px;
            font-weight: 500;
            border: 1px solid rgba(255, 255, 255, 0.15);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
            opacity: 0;
            transform: translateY(10px);
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
            pointer-events: auto;
            max-width: 380px;
            line-height: 1.5;
            display: flex;
            align-items: center;
            gap: 10px;
        `;
        if (options.iconPaths) toast.append(createIcon(options.iconPaths, 16));
        toast.append(message);
        if (options.action) toast.append(createAction(options.action));

        toastContainer.appendChild(toast);

        // フェードイン
        requestAnimationFrame(() => {
            toast.style.opacity = "1";
            toast.style.transform = "translateY(0)";
        });

        // フェードアウトと破棄
        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(10px)";
            setTimeout(() => {
                toast.remove();
                if (toastContainer.childNodes.length === 0) {
                    toastContainer.remove();
                }
            }, 200);
        }, duration);
    }

    window.showToast = showToast;
})();
