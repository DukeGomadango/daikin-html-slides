// ===== 全スライドのスクリーンショットを、基準の画像と比べる =====
// 3Dや自動で回る地球儀があるので、ページの時計(Date・タイマー・requestAnimationFrame)を止めて、
// 毎回同じだけ時間を進めてから撮る。これで毎回同じ絵になる。
import { test, expect } from '@playwright/test';

const SLIDES = 16;
const START = new Date('2026-11-28T10:00:00+09:00');
const STEP = 3000;   // 1枚ごとに進める時間(ミリ秒)。登場の演出とカメラの移動が終わる長さ

async function openDeck(page, path = '/#1') {
  // 14枚目の空気の粒などは Math.random で置くので、テストの中だけ毎回同じ乱数にする
  await page.addInitScript(() => {
    let a = 20261128;
    Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  await page.clock.install({ time: START });
  await page.goto(path);
  await page.waitForLoadState('networkidle');          // 3Dモデル・地図・フォントの読み込み
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(new Date(START.getTime() + 60_000));
  await page.clock.runFor(STEP);
}
async function goTo(page, n) {
  await page.evaluate((k) => { location.hash = `#${k}`; }, n);
  await page.clock.runFor(STEP);
}

test('全スライド', async ({ page }, info) => {
  test.skip(info.project.name === 'phone-portrait', '縦向きは案内の画面だけを別のテストで見る');
  await openDeck(page);
  for (let n = 1; n <= SLIDES; n++) {
    await goTo(page, n);
    await expect(page, `${n}枚目`).toHaveScreenshot(`slide-${String(n).padStart(2, '0')}.png`);
  }
});

test('縦向きの案内', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone-portrait', 'スマホの縦向きだけ');
  await openDeck(page);
  await expect(page).toHaveScreenshot('rotate-notice.png');
  await page.getByRole('button', { name: 'このまま見る' }).click();
  await page.clock.runFor(500);
  await expect(page).toHaveScreenshot('portrait-slide-01.png');
});

test('発表者ビュー', async ({ page }, info) => {
  test.skip(info.project.name !== 'pc', 'PCだけ');
  await openDeck(page, '/presenter.html');
  await page.clock.runFor(STEP);   // 次のスライドの埋め込みが読み込まれて描かれるまで
  await expect(page).toHaveScreenshot('presenter.png');
});
