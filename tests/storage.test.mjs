import assert from "node:assert/strict";
import { test } from "node:test";
import {
    DEFAULT_SETTINGS,
    sanitizeImportedSettings
} from "../src/utils/storage.js";

test("型が違う値は初期値のままにし、正しい値は取り込む", () => {
    const settings = sanitizeImportedSettings({
        enabled: "yes",
        customCss: 123,
        autoLogin: false,
        highlightWords: "誤り"
    });
    assert.equal(settings.enabled, DEFAULT_SETTINGS.enabled);
    assert.equal(settings.customCss, "");
    assert.equal(settings.autoLogin, false);
    assert.equal(settings.highlightWords, "誤り");
});

test("置換ルールは文字列どうしの組だけを取り込む", () => {
    const settings = sanitizeImportedSettings({
        replacements: { a: "b", c: 1, d: { x: 1 } }
    });
    assert.deepEqual(settings.replacements, { a: "b" });
});

test("科目名はコースのIDをキーにしたものだけを取り込む", () => {
    const settings = sanitizeImportedSettings({
        subjectTitles: { course_1: "ゼミ", 'x"><img>': "bad", course_2: 5 }
    });
    assert.deepEqual(settings.subjectTitles, { course_1: "ゼミ" });
});

test("未知の項目は捨て、項目の種類は初期値と一致する", () => {
    const settings = sanitizeImportedSettings({
        unknownKey: "x",
        redirectRecoveryLog: [1]
    });
    assert.deepEqual(Object.keys(settings).sort(), Object.keys(DEFAULT_SETTINGS).sort());
});

test("__proto__ を含むファイルでもプロトタイプを汚染しない", () => {
    sanitizeImportedSettings(
        JSON.parse('{"subjectTitles": {"__proto__": {"polluted": true}}, "__proto__": {"polluted": true}}')
    );
    assert.equal({}.polluted, undefined);
});

test("オブジェクト以外のファイル内容は拒否する", () => {
    for (const value of [null, [], "x", 1]) {
        assert.throws(() => sanitizeImportedSettings(value), JSON.stringify(value));
    }
});
