# セキュリティポリシー

**[English version below.](#english)**

## 対象のバージョン

修正を入れるのは、`main` ブランチの最新だけです。古いコミットや古いリリースを直したものは出しません。

## 脆弱性の報告

脆弱性を見つけたら、公開の Issue や Pull Request には書かずに、GitHub の非公開の報告（Private vulnerability reporting）でお知らせください。

1. このリポジトリの［Security and quality］タブを開きます（［Security］と表示されることもあります）。
2. ［Report a vulnerability］を押して、フォームに書きます。

<https://github.com/gomidoji/gun-splash/security/advisories/new> を直接開いてもかまいません。GitHub のアカウントが必要です。書いた内容は、報告した人とメンテナーにしか見えません。日本語でも英語でもかまいません。

わかる範囲で、次のことを書いてもらえると助かります。

- 何が起きるか、どんな害がありそうか
- 再現の手順（開いた URL、ブラウザと OS）
- どれで遊んでいたか（README のリンク、ダウンロードした `play.html`、`npm start`）
- 確かめたコミットかリリース

## 対象

- ゲーム本体（`src/`）と、1ファイル版（`play.html`）
- ビルドのスクリプト（`standalone.mjs`、`strip.mjs`、`fonts.mjs`）
- 開発用のサーバー（`server.mjs`）
- このリポジトリの GitHub Actions（`.github/workflows/`）

たとえば、次のようなものです。

- 細工した URL や保存データ（localStorage）で、ゲームのページの中で意図しないスクリプトが動く
- ゲームが、遊んでいるあいだに外部と通信する（1ファイル版の「はこを みる」で、公式サイトのパッケージのページを開くことはのぞきます）
- 開発用のサーバーが、`src/` の外のファイルを返す

次のものは、脆弱性としては扱いません。

- 自分のステージの進みぐあいや設定を書きかえること。通信対戦のないゲームなので、困る人がいません（`?unlock=1` などのテスト用スイッチも仕様です）。
- ほかの人が配っている、中身を変えた `play.html`。公式のものは、このリポジトリと、その README にあるリンクだけです。見つけたときは、配っているサイトに知らせてください。
- ゲームを置いているサイトや、ブラウザそのものの問題
- 遊びの不具合や BOT の強さの話（ふつうの Issue にどうぞ）

## 返事について

ひとりで、趣味として保守しています。返事や修正の期限は約束できませんが、報告は必ず読みます。最初の返事まで、1〜2週間かかることがあります。

- 直したものは `main` に入れます。必要なときは、GitHub のセキュリティアドバイザリで内容を公開します。
- 希望があれば、報告した人の名前をアドバイザリに載せます。
- 報奨金はありません。
- 修正が出るまでは、内容を公開しないでもらえると助かります。

---

## English

### Supported version

Fixes go into the latest `main` branch only. There are no patched copies of older commits or older releases.

### Reporting a vulnerability

If you find a vulnerability, please do not write about it in a public issue or pull request. Report it through GitHub's private vulnerability reporting instead.

1. Open this repository's [Security and quality] tab (it may be shown as [Security]).
2. Press [Report a vulnerability] and fill in the form.

You can also open <https://github.com/gomidoji/gun-splash/security/advisories/new> directly. You need a GitHub account. Only you and the maintainer can see what you write. Japanese or English, either is fine.

As far as you know them, these help:

- What happens, and what harm it could do
- Steps to reproduce it (the URL you opened, your browser and OS)
- How you were playing (the link in the README, a downloaded `play.html`, or `npm start`)
- The commit or release you checked

### What is in scope

- The game (`src/`) and the single-file version (`play.html`)
- The build scripts (`standalone.mjs`, `strip.mjs`, `fonts.mjs`)
- The development server (`server.mjs`)
- This repository's GitHub Actions (`.github/workflows/`)

For example:

- A crafted URL or saved data (localStorage) makes a script run inside the game's page that should not run there
- The game talks to another server while you play (other than 「はこを みる」 in the single file opening the package page on the official site)
- The development server returns a file from outside `src/`

These are not treated as vulnerabilities:

- Changing your own stage progress or settings. The game has no online play, so nobody is harmed (test switches such as `?unlock=1` are intended, too).
- A modified `play.html` that someone else hands out. The only official ones are this repository and the links in its README. If you find one, please tell the site that hosts it.
- Problems in the site that hosts the game, or in the browser itself
- Gameplay bugs and bot strength (an ordinary issue is the place for those)

### What to expect

One person maintains this as a hobby. I cannot promise a deadline for a reply or a fix, but every report gets read. A first reply can take a week or two.

- Fixes go into `main`. When it is needed, the details are published as a GitHub security advisory.
- If you like, your name is credited in the advisory.
- There is no bounty.
- Please keep the details to yourself until a fix is out.
