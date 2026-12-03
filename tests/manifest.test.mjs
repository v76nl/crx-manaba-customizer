import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { ROOT } from "./helpers/harness.mjs";

const manifest = JSON.parse(
    await readFile(new URL("manifest.json", `file:///${ROOT.replace(/\\/g, "/")}/`), "utf8")
);

test("権限は使っているものだけを要求する", () => {
    assert.deepEqual([...manifest.permissions].sort(), [
        "cookies",
        "storage",
        "webNavigation"
    ]);
});

test("サイトへのアクセスは、manabaと認証に使うホストだけに限る", () => {
    assert.deepEqual([...manifest.host_permissions].sort(), [
        "https://c.chuo-u.ac.jp/*",
        "https://gakunin-idp.c.chuo-u.ac.jp/*",
        "https://room.chuo-u.ac.jp/*"
    ]);
    const patterns = manifest.content_scripts.flatMap((script) => script.matches);
    for (const pattern of [...manifest.host_permissions, ...patterns]) {
        assert.ok(!pattern.includes("*."), `サブドメインをまとめて許可しない: ${pattern}`);
    }
});

test("名前と説明は、ストアの文字数の上限に収まり、非公式であることを示す", () => {
    assert.ok(manifest.name.length <= 75, manifest.name);
    assert.ok(manifest.description.length <= 132, manifest.description);
    assert.ok(manifest.description.includes("非公式"));
});
