// ===== 見た目の自動テスト(Playwright) =====
// npm run test:visual          … 今の見た目を、保存してある基準の画像と比べる
// npm run test:visual:update   … 見た目を意図して変えたあと、基準の画像を撮り直す
import { defineConfig } from '@playwright/test';

// 5180番を別のサーバーが使っているときは TEST_PORT=5181 のように変える(そのサーバーを誤って開かないように)
const PORT = Number(process.env.TEST_PORT) || 5180;

export default defineConfig({
  testDir: 'tests',
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,                 // 3Dが重いので1つずつ
  reporter: [['list'], ['html', { open: 'never' }]],
  expect: {
    // 3Dの縁のにじみなど、毎回ごくわずかに変わる画素は許す(全体の0.2%まで)
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    reducedMotion: 'reduce',   // デッキ側でアニメーションを0秒にする
    locale: 'ja-JP',
  },
  webServer: {
    command: `npx serve -l ${PORT} .`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'pc', use: { viewport: { width: 1600, height: 900 } } },
    { name: 'phone-landscape', use: { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: 'phone-portrait', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
});
