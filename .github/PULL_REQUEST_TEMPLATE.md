<!--
ありがとうございます。日本語でも英語でもかまいません。
Thank you. Japanese or English, either is fine.
-->

## 変えたこと / What this changes



## 確かめたこと / Checks

- [ ] `npm test` が通る（下の「新しい文字」の場合をのぞく） / `npm test` passes (except in the "new characters" case below)
- [ ] 大きな変更（ルール、ステージ、BOT の強さなど）は、先に Issue で相談した / A big change (rules, stages, bot strength and the like) was talked over in an issue first
- [ ] 文を足したときは、README の「文字の決まり」に沿っている / New text follows the text rules in the README
- [ ] `src/fonts/` と `src/js/j16-atlas.js` は変えていない / `src/fonts/` and `src/js/j16-atlas.js` are untouched

新しい文字: 新しい文字を使ったために `tests/fonts.test.mjs` のテストだけが落ちるときは、そのままでかまいません。`npm run fonts` が作るファイルは入れないでください。フォントはメンテナーが作り直します。
New characters: if only the tests in `tests/fonts.test.mjs` fail because the text uses new characters, leave it, and do not add the files that `npm run fonts` makes. The maintainer rebuilds the fonts.

この変更は、[MIT License](https://github.com/gomidoji/gun-splash/blob/main/LICENSE) で公開されます。
Your change is released under the [MIT License](https://github.com/gomidoji/gun-splash/blob/main/LICENSE).
