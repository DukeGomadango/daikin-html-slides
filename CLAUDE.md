# daikin-html-slides — 作業の前提

ダイキン工業の企業研究を、HTMLスライド(Three.js / GSAP / D3 / Blender)にしたデッキ。聞き手は就活生、発表は15分。構成は `OUTLINE.md`(16枚)にある。

## 守ること
- 数字は、Google ドライブの【企業分析】ダイキン工業_総合調査報告書(2026-11-15 追補版)からだけ取る。
  - 事実・報道・二次情報・分析の区分を落とさない。
  - 「確認できず」と書かれたものを、断定に書き換えない。
- このリポジトリは **Public**(GitHub Pages あり)。
  - push の前に `gh repo view --json visibility` で公開範囲を確かめる。
  - push とコミットは、ユーザーに頼まれたときだけ行う。
- 公式のロゴと写真は `assets/official/` に置く。足したときは、取得元 URL と取得日を `SOURCES.md` に書き足す。
- HTMLスライドの図解を作るときは、スキル `html-slide-diagrams` を先に読む。
- ユーザーへの返事は日本語で書く。

## 仕組み
- `index.html`: 全スライドを `<section>` で並べる。各スライドに `<aside class="notes">`(話す内容)と `data-min`(目安の分数)がある。
- `js/deck.js`: ページ送りと `registerSlide(id, {enter, leave})` を担う。
  - 見出しの番号と `data-ref` のページ番号は、並び順から自動で振る。
  - `?preview` のときはアニメーションを飛ばす。
  - BroadcastChannel `daikin-deck` で発表者ビューと同期する。
- スライドごとの JS は `js/<id>.js`(例: `s03.js`)。CSS は `css/deck.css` と `css/slides-b.css`。
- `presenter.html` と `js/presenter.js`: 発表者ビュー(スライド画面で `P` キーを押すと開く)。
- `js/orbit-drag.js`: 3Dをドラッグで回す。描く直前だけカメラを回し、描いた後に戻す(GSAP が動かすカメラを上書きしない)。
- `js/mobile.js`: タッチ端末用のページ送りボタン、縦向きの案内、BudouX による文節改行。
- `js/tip.js`: グラフ共通のツールチップ。

## 確かめ方
- 手元で見る: `npx serve -l 5179 .`(5180番はテストが使う)。
- 見た目のテスト: `npm run test:visual`(約5分半かかるので、バックグラウンドで回す)。
  - 見た目を意図して変えたときは、`npm run test:visual:update` で基準画像を撮り直してからコミットする。
  - 基準画像は Windows で撮ったもの(`tests/visual.spec.js-snapshots/*-win32.png`)。
