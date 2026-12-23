# ガン・スプラッシュ

**[English version below.](#english)**

ブラウザで遊ぶ、3対3の水鉄砲陣取りゲームです。限られた水を補給しながら、中央の陣地を取り合います。画面は「16ビット家庭用ゲーム機のソフトの復刻版」を意識したドット絵です。

**▶ [ブラウザですぐ遊ぶ](https://gomidoji.github.io/gun-splash/)**（インストール不要）

![タイトル・試合・リザルトの画面](docs/screenshots.png)

## 特徴

- 16ビット機風のドット絵と、当時の雰囲気を再現した音楽・効果音。
- 3対3のBOT戦。仲間も敵も、水の補給、陣地の取り合い、かくれて撃つ、を自分で考えて動きます。
- 1つの画面で、2人でも遊べます（いっしょに戦う「きょうりょく」と、1P対2Pの「たいせん」）。
- PCとスマホ・タブレットのブラウザで遊べます。1ファイル版は、インターネットにつながっていなくても動きます。
- ふりがな付きの取扱説明書が、ゲームの中で読めます。
- スタート画面の「はこを みる」で、パッケージ（箱）を 3D で回してながめ、開けて中のカセットを取り出せます。
- 画面の読み上げと、酔い防止のため「動きをへらす」設定に対応しています。

## 遊び方

上の「ブラウザですぐ遊ぶ」ですぐに遊ぶことができます。手元で動かすときは、Node.js 22以上で次を実行し、ブラウザで http://127.0.0.1:4173 を開きます。

```sh
git clone https://github.com/gomidoji/gun-splash.git
cd gun-splash
npm start
```

サーバーなしで遊ぶときは、1ファイル版を作ってダブルクリックで開きます（インターネットにつながっていなくても動きます）。

```sh
npm run build    # play.html ができます
```

最新の Chrome、Edge、Safari、Firefox 向けです。音ははじめOFFです（［設定］でONにします）。

## ルール

- あなた＋仲間のBOT2体（BLUE）と、BOTの3体（ORANGE）の対戦。1試合は90秒です。
- 中央の陣地を合計30秒確保するか、相手を全滅させれば勝ち。時間切れのときは確保時間の長いほうが勝ちです。
- 水鉄砲は水を使います。水たまりに入るとタンクに補給でき、ポンプのそばで止まると水たまりに水を足せます。ステージの水には限りがあり、なくなるとそこから最後の15秒の攻防がはじまります。
- 武器は3種類です。
  - **ノーマル**：中距離の連射
  - **スプラッシュ**：近距離に広がる散弾
  - **ロングバレル**：ためて撃つ、貫通する遠距離弾
- ステージは入門から上級までの4つです。順番に勝つと次が開き、上級で勝つと、なぞのスペシャルステージも遊べるようになります。くわしいルールは、ゲーム内の取扱説明書にあります。

## 操作

| | PC | スマホ・タブレット |
|---|---|---|
| 移動 | WASD／矢印キー | 画面の左側に触れて指を動かす |
| ねらう | マウス | 移動の向き（自動で照準補正） |
| うつ | 左クリック（ロングバレルは長押し） | 画面の右側を押す |
| 武器を切り替え | E／右クリック | ［ぶき］ボタン |
| ポーズ | Esc／P | ［ポーズ］ボタン |
| すぐやりなおし | R | ポーズメニュー |

PCでは、F／スペースでも撃てます（マウスを使わないときは、移動の向きへ撃ちます）。ゲームパッド（ブラウザが標準の配置と認めるもの）でも遊べます（左スティック／方向ボタン：移動、右スティック：ねらう、R1／R2：うつ、L1／L2：武器、START：ポーズ）。R1・R2は右、L1・L2は左の肩ボタンです。右側に4つ並んだボタンでも操作できます（いちばん下：うつ、左と上：武器）。

### ふたりで あそぶ（2人プレイ）

タイトルの「ふたりで あそぶ」をえらぶと、1つの画面で2人いっしょに遊べます。モードは2つです。

- **きょうりょく**：2人が同じチームになって、BOTと戦います（1P＋2P＋仲間のBOT1体 対 BOT3体）。2人は、同じ画面に入る距離までしか離れられません。
- **たいせん**：1P（BLUE）と2P（ORANGE）が、BOTを2体ずつ連れて戦います。ルールは1人で遊ぶときと同じです。画面は上下に分かれ、上が1P、下が2Pです。えらべるのは、ひとりか「きょうりょく」で開いたステージだけです。「たいせん」で勝っても次のステージは開かず、結果は保存されません（ゲームを開いているあいだだけ、1Pと2Pの勝ち数を数えます）。

操作は、どちらのモードも次のとおりです。

| | 1P | 2P |
|---|---|---|
| 移動 | WASD | 矢印キー |
| ねらう | マウス（※） | 移動の向き（自動で照準補正） |
| うつ | 左クリック／F／スペース | Enter |
| 武器を切り替え | E／右クリック | / |

ゲームパッドは、1つなら2Pが、2つなら1Pと2Pが使います。キーボードかゲームパッドが必要です（タッチ操作だけでは遊べません）。すぐやりなおし（R）は、どちらかが戦っているあいだは効きません（ポーズメニューからはできます）。

※「たいせん」でマウスを使えるのは、ゲームパッドが1つ（2Pが使います）のときの1Pだけです。2人ともキーボードで遊ぶときは、公平になるようにマウスは使えず、1Pも移動の向きへ撃ちます。

## 開発

依存パッケージはありません。`src/` がゲーム本体で、ビルドせずにそのまま静的配信できます（`src/index.html` から始まります）。パッケージを 3D でながめるページ（`src/box.html`）だけは three.js を使い、npm で公開されているファイルをそのまま `src/vendor/three/` に同梱しています（版とハッシュは `src/vendor/three/SOURCE.txt`）。

```sh
npm test         # テスト（tests/）
npm run build    # src/ から 1ファイル版の play.html を作る
npm run fonts    # フォント（src/fonts/）とゲーム画面の文字データを作り直す（要インターネット）
```

### ファイルマップ

| 場所 | 中身 |
|---|---|
| `src/game.mjs` | ルール、ステージ、BOT の考え方（ブラウザに依存しないので、テストから直接動かせます） |
| `src/app.mjs` | 試合と画面のつなぎ、ステージの進みぐあいの保存 |
| `src/js/store.js` | 保存したデータの読み書きと、ゲームと説明書間のメッセージ処理 |
| `src/js/core.js` | 描画、入力、音、画面の切り替えの土台 |
| `src/js/title.js`, `play.js`, `result.js` | タイトル・ステージ選択、試合、リザルトの各画面 |
| `src/js/shell.js`, `power.js` | スタート画面、設定、説明書の呼び出しなど、ゲーム画面の外側の処理（`power.js` は、パッケージのページの「起動する」や `?lab=<id>` のリンクで開いたとき、スタート画面を出さずに始めるための前処理） |
| `src/js/sprites*.js`, `bgm*.js` | ドット絵と音楽（どちらもテキストのデータ） |
| `src/manual.html`, `src/js/manual.js` | 取扱説明書 |
| `src/box.html`, `src/box/` | パッケージ（箱）を 3D で回してながめ、開けて中のカセットを取り出し、起動できるページ。`src/box/tex/` は箱の各面、カセットのおもてとうら、せつめいしょの表紙の絵 |
| `src/vendor/three/` | three.js（npm の公開ファイルそのまま。`SOURCE.txt` に版とハッシュ） |
| `tests/` | テスト（`node --test`） |

### テスト用の URL スイッチ

`src/index.html` の後ろに付けて使います。スペシャルステージのネタばれを含むので、遊ぶ人向けの案内には書いていません。

| スイッチ | 働き |
|---|---|
| `?seed=N` | 試合の乱数を固定し、毎回同じ試合にする |
| `?unlock=1` | すべてのステージを開く（進みぐあいは保存しない） |
| `?auto=1` | 自分（YOU）も BOT にする（勝っても次のステージは開かない） |
| `?debug=1` | 開発用の警告とモック切り替えパネルを出す |
| `?mock=1` | 各画面を決まったデータで表示する（`#画面/状態` で直接開ける） |
| `?lab=<id>` | スタート画面を飛ばして、実験ステージ（`src/game.mjs` の `LAB_STAGES` の id。違う id ならコンソールに一覧が出る）のステージ画面を開く。「あそぶ」「2Pで」（ふたりで あそぶ）で対戦、「せつめいしょ」で取扱説明書。対戦後の「ステージ選択」もこの画面にもどる。ステージ選択にも、ステージが開く順番にも入らず、勝っても進みぐあいは保存しない。実験ステージは予告なく変わったり、なくなったりする |

### 文字の決まり

- ゲーム画面の文字は、かなと、決まった44字の漢字だけです（`src/js/core.js` の `KANJI`）。
- 取扱説明書の漢字には、すべてふりがなを付けます。新しい漢字や熟語を使うときは、`src/js/manual.js` の `RUBY` に読みを足します。
- フォントは、ゲームと説明書で使う文字だけを収めたサブセットです。ゲーム画面の文字は、そのフォントの輪郭から作った点のデータ（`src/js/j16-atlas.js`）で描くので、どの端末でも同じ見た目になります。新しい文字を使う文を足すと、フォントを作り直すまで `tests/fonts.test.mjs` のテストが落ちます。フォントとその点のデータは、メンテナーが `npm run fonts` で作り直します（`src/fonts/sha256.txt` に、作ったファイルのハッシュが残ります）。

## 参加のしかた

Issue や Pull Request を歓迎します。

- Pull Request の前に `npm test` が通ることを確かめてください。新しい文字を使い `tests/fonts.test.mjs` のテストだけが落ちるときは、そのままでかまいません。
- `src/fonts/` と `src/js/j16-atlas.js` は、Pull Request に入れないでください。中身を目で確かめられないファイルなので、メンテナーが作り直します。
- 大きな変更（ルール、ステージ、BOT の強さなど）は、先に Issue で相談してもらえると助かります。
- 文を足すときは、上の「文字の決まり」に沿ってください。
- セキュリティの問題は、公開の Issue に書かずに、[SECURITY.md](SECURITY.md) の方法で知らせてください。

## フォークして自分のアレンジ版を作る人へ

フォークして、自分なりにアレンジした版を公開するのは大歓迎です。そのとき役に立つことを以下にまとめます。

- **フォントの作り直し**：フォーク先では、あなたがメンテナーです。新しい文字を使ったら、自分で `npm run fonts` を実行してください（インターネット環境が要ります）。同梱のフォントはどれも OFL 1.1 で、改変版に元の名前を使えなくする「予約フォント名」はないので、作り直したものもそのまま配れます。
- **リポジトリの場所**：`package.json` の `homepage`、`repository`、`bugs` を、自分のリポジトリに書きかえてください。`play.html` の先頭に入るリポジトリの場所は、ここから取られます。
- **保存データの名前**：保存データは `gs-` で始まる名前で localStorage に入ります（`src/js/` で `'gs-` を検索すると見つかります）。本家と同じサイトに置くと保存データを共有してしまうので、名前の先頭を自分のものに変えてください。テスト（`tests/store.test.mjs`）にも同じ名前があります。
- **「はこを みる」の行き先**：サーバーで配るときは、ゲームと同じところの `box.html` を開きます。ダウンロードした 1ファイル版から開いたときだけは本家のページを開くので、`src/js/shell.js` の `BOX_PAGE` を自分のサイトに書きかえてください。
- **ネットにつながる機能**：ゲームのページは、外部と通信できない設定（Content-Security-Policy）にしてあります。オンラインの機能を足すときは、`src/index.html`、`src/manual.html`、`src/box.html`、`standalone.mjs` の `CSP` と、それを確かめるテスト（`tests/pages.test.mjs`、`tests/box.test.mjs`、`tests/standalone.test.mjs`）を、必要なぶんだけ広げてください。
- **名前とライセンス**：下の「ライセンス」のとおり、名前を変えるか、改造版だとわかるように書いてください。`LICENSE` の著作権表示は残し、自分の分を足してください。

## プライバシー

このゲームは、遊んでいるあいだ外部と通信しません。ページ自身が、外部との通信をブラウザに禁じさせる設定（Content-Security-Policy）を持っています。パッケージのページ（`box.html`）も同じで、なにも送らず、なにも保存しません。

ただし、ダウンロードした 1ファイル版で「はこを みる」を押したときだけは、公式サイト（GitHub Pages）のパッケージのページにページが切りかわります。このときは GitHub のサーバーと通信します（インターネットが必要です）。

ステージの進みぐあい、設定、説明書のメモ欄に書いた文字は、お使いのブラウザの中（localStorage）にだけ保存されます。ただし、同じサイトに置かれたほかのページ（1ファイル版をパソコンで開いたときは、パソコンにあるほかの HTML ファイル）からは読み書きできます。メモ欄に大事なことは書かないでください。

## 公式の配布元

公式のものは、このリポジトリと、上の「ブラウザですぐ遊ぶ」のリンク（GitHub Pages の <https://gomidoji.github.io/gun-splash/>）だけです。ほかの場所にある `play.html` は、だれかが中身を変えているかもしれません。

GitHub Pages のページは、main にコミットが入るたびに、GitHub Actions がテストを通してから `play.html` を作って公開します（`.github/workflows/pages.yml`）。公開している 1ファイル版は <https://gomidoji.github.io/gun-splash/play.html>、その SHA-256 は <https://gomidoji.github.io/gun-splash/play.html.sha256> にあります。同じところに、パッケージのページ（<https://gomidoji.github.io/gun-splash/box.html>）と、そこから開く取扱説明書のページも置いています。ゲームの「はこを みる」はここを開きます（ダウンロードした 1ファイル版から開いたときも、このページです）。

1ファイル版の `play.html` は、先頭に、バージョンとこのリポジトリの場所が書いてあり、ライセンスの全文も入っています。同じコミットから `npm run build` で作ると、どのパソコンでも 1 バイトも違わないファイルになります。このリポジトリの Releases に `play.html` を出すときは、もとのコミット（タグ）と SHA-256 を添えるので、手元のファイルを見くらべて確かめられます。

## 動画・配信について

プレイ動画の投稿や、実況・配信は自由です。

## ライセンス

[MIT License](LICENSE)。ゲームと、その取扱説明書・パッケージ（`box.html` と `src/box/tex/` の絵）の中の「©199X GUN SPLASH PROJECT」「禁無断転載」「定価」などの表記は、復刻版という設定の演出で、実際のライセンスは MIT です。

ライセンスが認めているのは、このリポジトリにあるもの（コード、ドット絵、パッケージの絵、音楽）を使うことです。名前については何も決めていません。改造したものを公式の「ガン・スプラッシュ」として配ったり、作者が配っているように見せたりしないでください。改造版を公開するときは、名前を変えるか、改造版だとわかるように書いてください。

`src/fonts/` に同梱しているフォント（DotGothic16、BIZ UDPGothic、Dela Gothic One、M PLUS Rounded 1c）は、どれも [SIL Open Font License 1.1](https://openfontlicense.org/) です。それぞれのライセンス文は同じフォルダーの `*-OFL.txt` にあります。DotGothic16 の輪郭から作ったゲーム内の文字の点のデータ（`src/js/j16-atlas.js`）も、フォントと同じ SIL Open Font License 1.1 です。

`src/vendor/three/` に同梱している three.js は MIT License です。ライセンス文は同じフォルダーの `LICENSE` にあります。

---

## English

Gun Splash (ガン・スプラッシュ) is a 3-vs-3 water-pistol turf battle that runs in the browser. Refill your limited water and fight over the zone in the middle. It is drawn in pixel art and presented as a re-release of a game for a 16-bit home console.

**▶ [Play it in your browser](https://gomidoji.github.io/gun-splash/)** (nothing to install)

### Features

- 16-bit console style pixel art, with music and sound effects made for the game.
- 3-vs-3 against bots. Your allies and your opponents decide for themselves when to refill, when to fight over the zone and when to shoot from cover.
- Two players can share one screen, on the same team or against each other.
- Plays in browsers on PCs, phones and tablets. The single-file version also works offline.
- An in-game manual (in Japanese, with readings on every kanji).
- 「はこを みる」 on the start screen shows the package (the box) in 3D: turn it in your hand, open it and take the cartridge out.
- Supports screen readers and a "reduce motion" setting.

### How to play

The easiest way is the "Play it in your browser" link above. To run it yourself, use Node.js 22 or later and open http://127.0.0.1:4173 in your browser.

```sh
git clone https://github.com/gomidoji/gun-splash.git
cd gun-splash
npm start
```

To play without a server, build the single-file version and double-click it (it works offline, too).

```sh
npm run build    # creates play.html
```

It is made for recent versions of Chrome, Edge, Safari and Firefox. Sound starts off; turn it on in [設定] (settings). The game's text is in Japanese.

### Rules

- You and two bot allies (BLUE) play against three bots (ORANGE). A round lasts 90 seconds.
- Hold the center zone for 30 seconds in total, or knock out the whole other team, to win. When time runs out, the team that held the zone longer wins.
- Your water gun uses water. Step into a puddle to refill your tank; stand still by a pump to add water to its puddle. Each stage has a limited amount of water; when it is gone, the last 15 seconds begin.
- There are three weapons:
  - **Normal**: rapid fire at mid range
  - **Splash**: a short-range spread
  - **Long barrel**: a charged, piercing long-range shot
- There are four stages, from beginner to advanced. A win opens the next one, and a win on the advanced stage opens a mystery special stage. The full rules are in the in-game manual (the [せつめいしょ] (manual) button, in Japanese).

### Controls

| | PC | Phone / tablet |
|---|---|---|
| Move | WASD / arrow keys | Touch the left side of the screen and move your finger |
| Aim | Mouse | Your movement direction (with aim assist) |
| Shoot | Left click (hold for the long barrel) | Press the right side of the screen |
| Switch weapon | E / right click | The [ぶき] (weapon) button |
| Pause | Esc / P | The [ポーズ] (pause) button |
| Restart at once | R | Pause menu |

On a PC, F or Space also shoots (without the mouse, you shoot the way you move). A gamepad that your browser reports with the standard layout works too (left stick / d-pad: move, right stick: aim, R1 / R2: shoot, L1 / L2: weapon, START: pause). R1 and R2 are the right shoulder buttons, L1 and L2 the left ones. The four buttons on the right work too (the bottom one: shoot, the left and top ones: weapon).

### Two players

Pick [ふたりで あそぶ] (play together) on the title menu to play with two players on one screen. There are two modes:

- **[きょうりょく] (co-op)**: the two of you are on one team against the bots (1P + 2P + one bot ally against three bots). The two players cannot move further apart than one screen shows.
- **[たいせん] (versus)**: 1P (BLUE) and 2P (ORANGE) play against each other, each with two bot allies, by the same rules as a one-player match. The screen is split: 1P's view above, 2P's below. You can pick only the stages already opened in one-player or co-op play. A win here does not open the next stage and results are not saved; a tally of each player's wins is kept while the game is open.

The controls in both modes:

| | 1P | 2P |
|---|---|---|
| Move | WASD | Arrow keys |
| Aim | Mouse (*) | Your movement direction (with aim assist) |
| Shoot | Left click / F / Space | Enter |
| Switch weapon | E / right click | / |

With one gamepad, 2P uses it; with two, 1P and 2P do. Two players need a keyboard or gamepads (touch alone is not enough). R does not restart the match while either of you is still playing (the pause menu does).

(*) In versus, 1P can use the mouse only when there is one gamepad (which 2P uses). When both of you play on the keyboard, the mouse is off to keep it fair, and 1P shoots the way they move, too.

### Development

There are no dependencies. `src/` is the game itself and can be served as static files without a build (the entry point is `src/index.html`). Only the page that shows the package in 3D (`src/box.html`) uses three.js, whose published npm files are bundled unchanged in `src/vendor/three/` (version and hashes in `src/vendor/three/SOURCE.txt`).

```sh
npm test         # run the tests (tests/)
npm run build    # build the single-file play.html from src/
npm run fonts    # rebuild the fonts (src/fonts/) and the in-game text glyphs (needs the internet)
```

#### Where things are

| Path | What it holds |
|---|---|
| `src/game.mjs` | Rules, stages and the bots' decisions (no browser needed, so the tests run it directly) |
| `src/app.mjs` | Glue between the match and the screens; saves the stage progress |
| `src/js/store.js` | Reading and writing saved data, and the messages between the game and its manual (values from outside are checked here before they are used) |
| `src/js/core.js` | The base for drawing, input, sound and screen changes |
| `src/js/title.js`, `play.js`, `result.js` | The title / stage select, match and result screens |
| `src/js/shell.js`, `power.js` | Everything around the game screen: the start screen, settings, opening the manual (`power.js`: when the package page's 起動する or a `?lab=<id>` link opens the game, it starts without showing the start screen) |
| `src/js/sprites*.js`, `bgm*.js` | Pixel art and music (both as text data) |
| `src/manual.html`, `src/js/manual.js` | The in-game manual |
| `src/box.html`, `src/box/` | The page that shows the package (the box) in 3D, to turn in the hand, open, take the cartridge out of and start; `src/box/tex/` holds the pictures of the box's faces, the cartridge's front and back, and the manual's cover |
| `src/vendor/three/` | three.js (the published npm files, unchanged; version and hashes in `SOURCE.txt`) |
| `tests/` | The tests (`node --test`) |

#### URL switches for testing

Add them after `src/index.html`. They spoil the special stage, so the player-facing sections above leave them out.

| Switch | What it does |
|---|---|
| `?seed=N` | Fixes the match's random numbers, so every match plays the same |
| `?unlock=1` | Opens every stage (the progress is not saved) |
| `?auto=1` | Makes you (YOU) a bot too (a win does not open the next stage) |
| `?debug=1` | Shows developer warnings and the mock switcher panel |
| `?mock=1` | Shows each screen with fixed data (open one directly with `#screen/state`) |
| `?lab=<id>` | Skips the start screen and opens the card of an experimental stage (an id from `LAB_STAGES` in `src/game.mjs`; a wrong id lists them in the console), with あそぶ (play), 2Pで (two players) and せつめいしょ (the manual); ステージ選択 after a match comes back to it. Lab stages are outside the stage select and the unlock order, a win on one saves no progress, and they may change or go away without notice |

#### Text rules

- In-game text uses kana and a fixed set of 44 kanji only (`KANJI` in `src/js/core.js`).
- Every kanji in the manual gets a reading. When you use a new kanji or compound, add its reading to `RUBY` in `src/js/manual.js`.
- The fonts are subsets that hold only the characters the game and the manual use. The in-game text is drawn from dot glyphs made from that font's outlines (`src/js/j16-atlas.js`), so it looks the same on every device. Text with new characters makes the tests in `tests/fonts.test.mjs` fail until the fonts are rebuilt. The maintainer rebuilds the fonts and the dot glyphs with `npm run fonts` (`src/fonts/sha256.txt` keeps the hashes of the files it made).

### Contributing

Issues and pull requests are welcome.

- Make sure `npm test` passes before opening a pull request. If only the tests in `tests/fonts.test.mjs` fail because your text uses new characters, leave it.
- Please do not put `src/fonts/` or `src/js/j16-atlas.js` in a pull request. They cannot be reviewed by eye, so the maintainer rebuilds them.
- For big changes (rules, stages, bot strength and the like), please open an issue first so we can talk it over.
- When you add text, follow the text rules above.
- Please do not report a security problem in a public issue. See [SECURITY.md](SECURITY.md).

### Making your own version from a fork

You are very welcome to fork the game and publish your own take on it. Some things that help:

- **Rebuilding the fonts**: in your fork, you are the maintainer. When you use new characters, run `npm run fonts` yourself (it needs the internet). The bundled fonts are all under OFL 1.1 with no Reserved Font Name, so you can ship the rebuilt files as they are.
- **Where your repository is**: change `homepage`, `repository` and `bugs` in `package.json` to your own repository. The address at the top of `play.html` comes from there.
- **Names of the saved data**: saved data goes into localStorage under names that start with `gs-` (search `src/js/` for `'gs-` to find them). On the same site as the original, your version would share the saved data, so change the start of the names to your own. The same names appear in the tests (`tests/store.test.mjs`).
- **Where 「はこを みる」 goes**: served, it opens `box.html` beside the game. Only from a downloaded single file does it open the original's page, so change `BOX_PAGE` in `src/js/shell.js` to your own site.
- **Features that use the network**: the game's pages carry a setting (a Content-Security-Policy) that blocks any connection to other servers. To add an online feature, widen it as far as you need in `src/index.html`, `src/manual.html`, `src/box.html` and `CSP` in `standalone.mjs`, and in the tests that check it (`tests/pages.test.mjs`, `tests/box.test.mjs`, `tests/standalone.test.mjs`).
- **Name and license**: as the License section below says, rename it or say clearly that it is modified. Keep the copyright notice in `LICENSE` and add your own.

### Privacy

The game does not talk to any server while you play. The page itself carries a setting (a Content-Security-Policy) that makes the browser refuse any such connection. The package page (`box.html`) is the same: it sends and stores nothing.

The one exception: in a downloaded single file, 「はこを みる」 leaves the game for the package page on the official site (GitHub Pages). That is a request to GitHub's servers, and it needs the internet.

Your stage progress, your settings and anything you type on the manual's memo page are stored only in your own browser (localStorage). Other pages of the same site can read and change them, though (for the single-file version opened on a computer: other HTML files on that computer). Do not write anything important on the memo page.

### Official copies

The only official ones are this repository and the "Play it in your browser" link above (GitHub Pages, <https://gomidoji.github.io/gun-splash/>). A `play.html` from anywhere else may have been changed by someone.

Each time a commit lands on main, GitHub Actions runs the tests, builds `play.html` and publishes it on GitHub Pages (`.github/workflows/pages.yml`). The published single file is at <https://gomidoji.github.io/gun-splash/play.html>, and its SHA-256 at <https://gomidoji.github.io/gun-splash/play.html.sha256>. Beside them are the package page (<https://gomidoji.github.io/gun-splash/box.html>) and the manual page it opens. The game's 「はこを みる」 opens it (from a downloaded single file too).

The single-file `play.html` starts with its version and the address of this repository, and carries the full license text. Built with `npm run build` from the same commit, it is the same file on every computer, byte for byte. When a `play.html` is published on this repository's Releases page, it comes with its commit (the tag) and its SHA-256, so you can check a copy against it.

### Videos and streaming

Feel free to post gameplay videos and to stream the game.

### License

[MIT License](LICENSE). The "©199X GUN SPLASH PROJECT", "禁無断転載" (all rights reserved) and price lines in the game, its manual and the package page (`box.html` and the pictures in `src/box/tex/`) are part of the re-release fiction; the real license is MIT.

The license is about using what is in this repository (the code, the pixel art, the package pictures and the music). It says nothing about the name. Please do not present a modified build as the official Gun Splash (ガン・スプラッシュ), or as something its author distributes: rename it, or say clearly that it is modified.

The fonts bundled in `src/fonts/` (DotGothic16, BIZ UDPGothic, Dela Gothic One, M PLUS Rounded 1c) are all under the [SIL Open Font License 1.1](https://openfontlicense.org/). Their license texts are the `*-OFL.txt` files in the same folder. The in-game dot glyphs made from DotGothic16's outlines (`src/js/j16-atlas.js`) are under the SIL Open Font License 1.1 as well, like the font.

three.js, bundled in `src/vendor/three/`, is under the MIT License. Its license text is the `LICENSE` file in the same folder.
