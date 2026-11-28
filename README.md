# daikin-html-slides

ダイキン工業の企業研究を、HTML スライド(Three.js / GSAP / D3.js / Blender)で発表用にまとめる練習作品。

> **個人の企業研究資料です。ダイキン工業株式会社とは関係ありません。**
> ロゴ・製品写真の著作権・商標権は同社に帰属します。

## 素材
- 内容: 【企業分析】ダイキン工業_総合調査報告書(Google ドキュメント、2026-11-15 追補版)
- 構成: [OUTLINE.md](OUTLINE.md)
- ロゴ・写真: `assets/official/`(取得元 URL と取得日は `assets/official/SOURCES.md`)

## 手元で見る

```
npx serve .
```

スライドの画面で `P` を押すと、発表者ビュー(`presenter.html`)が別のウィンドウで開く。ノート・タイマー・予定との差・次のスライドが出て、ボタンや3Dの回転もここから操作できる。

## 見た目の自動テスト

全16枚(PC と スマホ横向き)と、スマホ縦向きの案内、発表者ビューのスクリーンショットを撮り、保存してある基準の画像と比べる。最初の1回だけ `npm install` が要る。

```
npm install
npx playwright install chromium
npm run test:visual
```

- 違いがあると失敗し、`npx playwright show-report` で「基準・今回・差分」を並べて見られる
- 見た目を意図して変えたときは、`npm run test:visual:update` で基準の画像を撮り直してからコミットする
- 毎回同じ絵になるよう、テストの中ではページの時計を止めて同じだけ進め、乱数も固定し、動きを減らす設定(reduced motion)で撮る
- 基準の画像は Windows で撮ったもの(`tests/visual.spec.js-snapshots/*-win32.png`)。別の OS では撮り直しが要る
