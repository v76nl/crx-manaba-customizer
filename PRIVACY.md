# プライバシーポリシー

「manaba Customizer for 中央大学」(以下「本拡張機能」) における、利用者の情報の扱いを説明します。本拡張機能は、中央大学および株式会社朝日ネットとは関係のない、非公式の拡張機能です。

制定日: 2026年12月3日  
改定日: 2026年12月21日 (同意画面の自動化を追加)

## 要約

* 本拡張機能は、利用者の情報を開発者や第三者に送信しません。
* 解析ツールや広告は使っていません。
* 本拡張機能が通信する先は、中央大学のサーバーだけです。

## 扱う情報と使い道

### 1. 設定

本拡張機能の画面で利用者が入力した次の内容を、ブラウザの拡張機能用の保存領域 (`chrome.storage`) に保存します。

* 各機能のオン・オフ
* 強調する語句
* 文字列の置き換えルール (利用者が本名や学籍番号を登録した場合は、その文字列を含みます)
* 変更した科目名
* カスタムCSS

ブラウザの同期をオンにしている場合、これらの設定は利用者自身のGoogleアカウントを通じて、同じアカウントのほかのブラウザに同期されます。開発者がこの内容を見ることはできません。

### 2. ブラウザに保存されたパスワード

ログインの自動化を使う場合、中央大学のログイン画面 (`gakunin-idp.c.chuo-u.ac.jp`) で、ブラウザ標準の資格情報API (Credential Management API) を使い、ブラウザに保存されたユーザー名とパスワードを受け取ります。受け取った値は、ログイン画面の入力欄に入れるだけです。本拡張機能が保存したり、中央大学のログイン処理以外に送信したりすることはありません。

### 3. 情報の送信への同意

中央大学の認証サーバーは、ログインの途中で、manabaに送信する情報への同意を求めることがあります。利用者が「今後は自動的にこの情報を送信する」にチェックを入れて自分で「同意する」を押すと、送り先の名前と、送信する情報の種類をブラウザの中に保存します。次に同じ内容の画面が表示されたときは、本拡張機能が代わりに「同意する」を押します。

ユーザーIDなどの値は、読み取りも保存もしません。送り先や情報の種類が前と違うときは、自動で同意しません。「拒否する」を押すと、保存した内容を削除します。「ログインの自動クリック」をオフにすると、この動作は止まります。

### 4. Cookie

中央大学のログインがリダイレクトのループに陥ったときや、「認証リクエストが見つかりませんでした」「タイムアウトしました」の画面で止まったときに、ループの原因になっている中央大学のログイン用Cookieを削除します。対象は `room.chuo-u.ac.jp`、`gakunin-idp.c.chuo-u.ac.jp`、`c.chuo-u.ac.jp` のCookieだけです。Cookieの値は保存も送信もしません。

### 5. 復旧の記録

ループなどから復旧したときに、原因を調べるための記録を、ブラウザの中に直近20件まで保存します。記録するのは、日時、ページのホスト名とパス、試行回数、削除したCookieの名前だけです。URLのクエリやCookieの値は記録しません。この記録が外部に送信されることはありません。

### 6. 表示中のページの内容

manabaとシラバスのページの文字や構造を読み取り、その場で表示を変えます (語句の強調、科目名の変更、シラバスの詳細を開くなど)。読み取った内容は保存も送信もしません。

一時的な状態 (ログインボタンを押した時刻、シラバスの詳細を自動で開いたことの記録など) は、そのタブの中だけで使い、タブを閉じると消えます。

## 通信

本拡張機能が自ら行う通信は、ログインのループから復旧するときに中央大学のログアウト処理 (`https://gakunin-idp.c.chuo-u.ac.jp/sso/timeout.cgi`) を呼ぶことだけです。

## 情報の削除

* 設定は、詳細設定の画面から変更できます。また、本拡張機能を削除すると、ブラウザに保存した設定と記録はすべて削除されます。
* ブラウザの同期で保存された設定は、Googleアカウントの同期データを削除すると消えます。

## このポリシーの変更

内容を変更する場合は、このページを更新し、制定日の下に改定日を記載します。

## お問い合わせ

[GitHub の Issues](https://github.com/v76nl/crx-manaba-customizer/issues) からお問い合わせください。

---

## Privacy Policy (English summary)

manaba Customizer for 中央大学 is an unofficial extension for Chuo University's manaba. It is not affiliated with Chuo University or Asahi Net, Inc.

* **No data leaves your browser to the developer or any third party.** There are no analytics and no ads.
* **Settings** you enter (feature toggles, highlight words, replacement rules, custom course names, custom CSS) are stored in `chrome.storage`, and synced through your own Google account if browser sync is on.
* **Saved passwords** are read through the browser's Credential Management API only on Chuo University's sign-in page, and are only filled into that page's form. They are never stored or sent anywhere else.
* **Consent**: if you agree to the sign-in server's attribute-release screen for manaba yourself with "remember" checked, the service name and the types of attributes are stored locally, and the extension agrees for you the next time the same screen appears. Attribute values are never read or stored.
* **Cookies**: only Chuo University's sign-in cookies on `room.chuo-u.ac.jp`, `gakunin-idp.c.chuo-u.ac.jp` and `c.chuo-u.ac.jp` are deleted to recover from a redirect loop. Cookie values are never stored or sent.
* **Recovery log**: up to 20 entries (time, host, path, attempt count, names of deleted cookies) are kept locally for troubleshooting.
* **Network**: the only request the extension makes on its own is to Chuo University's logout endpoint during recovery.
* Uninstalling the extension deletes all locally stored data.

Contact: [GitHub Issues](https://github.com/v76nl/crx-manaba-customizer/issues)
