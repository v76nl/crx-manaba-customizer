# manaba-customizer

中央大学のmanabaにおいて、複数の便利機能を提供する拡張機能です。
ポップアップおよび詳細設定ページから、各種オプションが設定できます。

## 目次

1. [インストール手順](#インストール手順)
2. [機能一覧](#機能一覧)
3. [構造](#構造)
4. [テスト](#テスト)
5. [ライセンス](#ライセンス)

## インストール手順

Google Chrome または Microsoft Edge に拡張機能をインストールする手順です。

> **⚠️ 保存場所についての注意**  
> Chrome拡張機能は、読み込んだフォルダ内のファイルを直接参照し続ける仕組みになっています。  
> 「ダウンロード」フォルダに置いたままにしておくと、ブラウザのキャッシュクリアやフォルダ整理の際に誤って削除・移動してしまい、拡張機能が動かなくなるトラブルが頻発します。  
> そのため、**「ドキュメント」フォルダなど、普段誤って削除しない安全な場所へフォルダを移動して配置すること**を推奨します。

### 1. 配布ファイルをダウンロードする

[Releases ページ](https://github.com/v76nl/crx-manaba-customizer/releases) から、最新バージョンの **`manaba-customizer-v1.1.1.zip`** をダウンロードします。

### 2. ZIPファイルを解凍（展開）して配置する

ZIPファイルは、複数のプログラムファイルを1つにまとめた「圧縮ファイル」です。そのままではブラウザが中身を読み取れないため、中のファイルを取り出す「解凍（展開）」という操作を行います。

* **Windows の場合**:
  1. ダウンロードした `manaba-customizer-v1.1.1.zip` を右クリックし、**「すべて展開」** を選択します。
  2. 展開先を「ドキュメント」フォルダなどに指定して（例: `C:\Users\ユーザー名\Documents\ChromeExtensions\`）、「展開」をクリックします。
* **macOS の場合**:
  1. ダウンロードした `manaba-customizer-v1.1.1.zip` をダブルクリックすると、自動的にフォルダが解凍（展開）されます。
  2. 解凍されたフォルダを「書類（Documents）」フォルダなどへドラッグ＆ドロップして移動します。

### 3. Chrome で拡張機能を読み込む

1. Google Chrome を起動し、アドレスバーに `chrome://extensions/` と入力して Enter キーを押します。
2. 画面右上にある **「デベロッパー モード」** のスイッチを **ON** にします。
3. 画面左上に新しく表示される **「パッケージ化されていない拡張機能を読み込む」** ボタンをクリックします。
4. 先ほど解凍（展開）して配置した `manaba-customizer` フォルダ（中に `manifest.json` が入っているフォルダ）を選択し、「フォルダーの選択」をクリックします。
5. 拡張機能一覧に **manaba Customizer** が表示され、スイッチがオンになっていればインストール完了です！

## 機能一覧

| 機能名 | 対象ページ | 概要 |
| :--- | :--- | :--- |
| **回答フォーム外観調整** | `https://room.chuo-u.ac.jp/ct/*` | 小テスト・レポート等の入力欄 (textarea) やフォームを見やすく拡大・整形 |
| **誤答選択問題の強調表示** | `https://room.chuo-u.ac.jp/ct/*` | 「誤っている」「間違い」などの誤答選択肢・否定設問を黄色で目立たせる |
| **任意文字列の置換** | `https://room.chuo-u.ac.jp/ct/*` | 本名や学籍番号などを指定した文字列に置換して匿名化 |
| **わかりやすいタブタイトル** | `https://room.chuo-u.ac.jp/ct/*` | コース名やシラバスに応じてブラウザタブのタイトルを分かりやすく変更 |
| **時間割の土曜日非表示** | `https://room.chuo-u.ac.jp/ct/*` | マイページの週間時間割から土曜日列を非表示にして平日を拡大 |
| **科目名カスタム表示・編集** | `https://room.chuo-u.ac.jp/ct/*` | 画面上で科目を直接クリックして名前を変更 (ゼミ名辞書内蔵) |
| **シラバス検索リンクの追加** | `https://room.chuo-u.ac.jp/ct/course_*` | コースヘッダーのコースコード右隣に、講義名・教員名で直接検索できるシラバスリンクを追加 (同じタブで開く) |
| **シラバスの詳細を自動で開く** | `https://syllabus.chuo-u.ac.jp/syllabus/conditions-result/*` | シラバス検索リンクから開いた検索結果が1件だけなら、その科目の詳細を開く。複数件なら検索結果のまま表示し、「戻る」でmanabaに戻れる |
| **ログインループの自動復旧** | `https://room.chuo-u.ac.jp/*`, `https://gakunin-idp.c.chuo-u.ac.jp/*` | `ERR_TOO_MANY_REDIRECTS` を検知すると、SSOのセッションを削除して元のページを開き直す (再ログインが必要) |
| **ログインの自動クリック** | `https://gakunin-idp.c.chuo-u.ac.jp/pub/login.cgi*` | ユーザー名とパスワードの入力完了を確認してからログインボタンをクリック。ブラウザの保存済みパスワードは、画面を1回クリックすると送信 (パスワードの保存は行わない) |
| **カスタムCSS注入** | `https://room.chuo-u.ac.jp/ct/*` | 独自のCSSを記述してページへ注入可能 |
| **設定バックアップ/復元** | オプション画面 | 設定内容をJSON形式でエクスポート / インポート可能 (読み込み時に内容を検証し、ページ表示を書き換える設定は確認を表示) |

## 構造

```text
manaba-customizer/
├── LICENSE                  - MITライセンス条文
├── manifest.json            - 拡張機能マニフェスト (Manifest V3)
├── package.json             - パッケージ情報・テスト用の開発依存
├── package-lock.json
├── .gitignore
├── .prettierrc
├── README.md
├── icons/
│   ├── icon.svg             - ブランドベクターアイコン (黄緑)
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── tests/                   - 自動テスト (配布用zipには含めない)
│   ├── helpers/harness.mjs  - 模擬サーバーと拡張機能入りブラウザの起動
│   ├── redirect_recovery.test.mjs - ログインループの自動復旧
│   ├── auto_login.test.mjs  - ログインの自動クリック
│   ├── settings_security.test.mjs - 科目名表示・語句強調・設定インポートの安全性
│   ├── highlight_words.test.mjs - 強調語句と更新時の移行
│   ├── syllabus.test.mjs    - シラバスの詳細を自動で開く
│   └── storage.test.mjs     - 設定ファイルの検証
└── src/
    ├── background/
    │   ├── background.js    - Service Worker (初期設定初期化)
    │   └── redirect_recovery.js - ログインのリダイレクトループ検知・自動復旧
    ├── utils/
    │   ├── default_titles.js - デフォルト科目置換辞書 (ゼミ等)
    │   └── storage.js       - chrome.storage アクセス共通ラッパー
    ├── content/
    │   ├── content.css      - フォーム拡大・土曜日削除等のスタイル
    │   ├── content.js       - メイン制御・DOM監視・科目名編集・ハイライト・シラバスリンク
    │   ├── login.js         - 認証画面のログインボタン自動クリック
    │   ├── syllabus.js      - シラバス検索結果が1件のとき詳細を開く
    │   └── toast.js         - 画面内トースト通知コンポーネント
    ├── popup/
    │   ├── popup.html       - 拡張機能ポップアップUI
    │   ├── popup.css        - ポップアップ用スタイル (スクエアデザイン)
    │   └── popup.js         - ポップアップのイベント連携
    └── options/
        ├── options.html     - 詳細設定ページ
        ├── options.css      - 詳細設定用スタイル
        └── options.js       - 詳細設定・インポート/エクスポート処理
```

## テスト

大学のサーバーには接続せず、manabaと認証サーバーを装う模擬サーバーに対して、拡張機能を読み込んだブラウザで動作を確認します。

```bash
npm install
npm test
```

* 拡張機能を読み込めるブラウザとして、Microsoft Edge を使います。別のブラウザを使う場合は、環境変数 `BROWSER_PATH` に実行ファイルのパスを指定してください（Google Chrome は拡張機能の読み込み用の起動オプションに対応していないため使えません）。
* すべてのテストが終わるまで、2〜3分かかります。

## ライセンス

このプロジェクトは [MIT License](LICENSE) のもとで公開されています。
