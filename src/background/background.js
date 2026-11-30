import {
    DEFAULT_SETTINGS,
    getSettings,
    saveSettings
} from "../utils/storage.js";
import { registerRedirectRecovery } from "./redirect_recovery.js";

registerRedirectRecovery();

const PREVIOUS_DEFAULT_HIGHLIGHT_WORDS = "誤っている\n誤り\n間違っている\n間違い";

// 拡張機能インストール/更新時の初期化処理
chrome.runtime.onInstalled.addListener(async (details) => {
    try {
        const currentSettings = await getSettings();
        // 初期値が設定されていない項目があればマージして保存
        const mergedSettings = { ...DEFAULT_SETTINGS, ...currentSettings };
        // 強調語句を初期値のまま使っている場合は、追加した語句も反映する
        if (mergedSettings.highlightWords === PREVIOUS_DEFAULT_HIGHLIGHT_WORDS) {
            mergedSettings.highlightWords = DEFAULT_SETTINGS.highlightWords;
        }
        await saveSettings(mergedSettings);
    } catch (err) {
        console.error("[manaba-customizer] Initialization failed:", err);
    }
});
