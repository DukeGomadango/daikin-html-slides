// ===== 操作の自動テスト(Playwright) =====
// npm run test:interaction
// 見た目(画素)は visual.spec.js が見る。ここでは押したり送ったりしたあとの DOM の状態だけを確かめる。
// 3Dの絵は見ない。今のスライドは #page の「n / 16」と .slide.active、ボタンは aria-pressed などで見る。
// 時間は固定で待たず、状態が変わるのを expect で待つ(playwright.config.js で reducedMotion: 'reduce')。
import { test, expect } from '@playwright/test';

const N = 17;
// 並び順(OUTLINE.md と index.html の <section> の順)
const ORDER = ['s01', 'agenda', 's02', 's03', 's04', 's05', 'sflow', 's06', 's07', 's08', 's09', 's4p', 's10', 's11', 's12', 's13', 'end'];
const no = (id) => ORDER.indexOf(id) + 1;

async function open(page, path = '/#1') {
  await page.goto(path);
  // 3Dモデルや地図を CDN から読み込んでからデッキが始まるので、ここだけ長めに待つ
  await expect(page.locator('#page')).not.toBeEmpty({ timeout: 60_000 });
}
// いったん隣のスライドへ行って戻る(ボタンにフォーカスがあるとキーでは送れないので、ハッシュで移る)
async function reenter(page, n) {
  await page.evaluate((k) => { location.hash = `#${k}`; }, n + 1);
  await expectAt(page, n + 1);
  await page.evaluate((k) => { location.hash = `#${k}`; }, n);
  await expectAt(page, n);
}
// 今のスライドが n 枚目になっているか(ページ表示・active・URL のハッシュの3つ)
async function expectAt(page, n) {
  await expect(page.locator('#page')).toHaveText(`${n} / ${N}`);
  await expect(page.locator('#deck .slide.active')).toHaveCount(1);
  await expect(page.locator('#deck .slide.active')).toHaveId(ORDER[n - 1]);
  await expect(page).toHaveURL(new RegExp(`#${n}$`));
}
const slide = (page, id) => page.locator(`#${id}`);
const yawOf = (page, id) => page.evaluate((i) => document.querySelector(`#${i} canvas`).__orbit.angle.yaw, id);

test.describe('ページ送り', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'pc', 'PCだけ'));

  test('URL のハッシュで開いたスライドが出る。範囲の外は端に寄せる', async ({ page }) => {
    await open(page, '/#5');
    await expectAt(page, 5);
    await page.evaluate(() => { location.hash = '#9'; });
    await expectAt(page, 9);
    await page.evaluate(() => { location.hash = '#99'; });
    await expectAt(page, N);
    await page.evaluate(() => { location.hash = '#0'; });
    await expectAt(page, 1);
    await page.evaluate(() => { location.hash = '#3'; });
    await expectAt(page, 3);
    await page.evaluate(() => { location.hash = '#abc'; });   // 数字でないときは1枚目
    await expectAt(page, 1);
  });

  test('キーボード: → Space PageDown で進み、← PageUp で戻る', async ({ page }) => {
    await open(page);
    await expectAt(page, 1);
    await page.keyboard.press('ArrowRight');
    await expectAt(page, 2);
    await page.keyboard.press(' ');
    await expectAt(page, 3);
    await page.keyboard.press('PageDown');
    await expectAt(page, 4);
    await page.keyboard.press('ArrowLeft');
    await expectAt(page, 3);
    await page.keyboard.press('PageUp');
    await expectAt(page, 2);
  });

  test('最初と最後の端で止まる', async ({ page }) => {
    await open(page);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('PageUp');
    await expectAt(page, 1);
    await open(page, `/#${N}`);
    await expectAt(page, N);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press(' ');
    await expectAt(page, N);
    await expect(page.locator('#progress')).toHaveAttribute('style', /width: 100%/);
  });

  test('ボタンにフォーカスがあるときは、キーでページを送らない', async ({ page }) => {
    await open(page, `/#${no('s02')}`);
    const op = slide(page, 's02').getByRole('button', { name: '営業利益で見る' });
    await op.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expectAt(page, no('s02'));
  });

  test('ページ送りのボタン(?touch でPCでも出す)', async ({ page }) => {
    await open(page, '/?touch#1');
    const prev = page.getByRole('button', { name: '前のスライド' });
    const next = page.getByRole('button', { name: '次のスライド' });
    await expect(next).toBeVisible();
    await prev.click();
    await expectAt(page, 1);
    await next.click();
    await next.click();
    await expectAt(page, 3);
    await prev.click();
    await expectAt(page, 2);
    await page.evaluate((n) => { location.hash = `#${n}`; }, N);
    await expectAt(page, N);
    await next.click();
    await expectAt(page, N);
  });

  test('P キーで発表者ビューが開く', async ({ page }) => {
    await open(page);
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('p')]);
    await expect(popup).toHaveURL(/\/presenter(\.html)?$/);
    await expect(popup.locator('#meta')).toHaveText(/^1 \/ 17/);
  });
});

test('スマホ横向き: ページ送りのボタンをタップして送る', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone-landscape', 'スマホ横向きだけ');
  await open(page);
  const next = page.getByRole('button', { name: '次のスライド' });
  await expect(next).toBeVisible();
  await next.tap();
  await expectAt(page, 2);
  await page.getByRole('button', { name: '前のスライド' }).tap();
  await expectAt(page, 1);
});

test.describe('スライドの中のボタン', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'pc', 'PCだけ'));

  test('1枚目: 3Dをドラッグすると回り、ページは送らない', async ({ page }) => {
    await open(page);
    const canvas = slide(page, 's01').locator('canvas');
    const box = await canvas.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    expect(await yawOf(page, 's01')).toBe(0);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => yawOf(page, 's01')).not.toBe(0);
    await expectAt(page, 1);
    // 別のスライドから戻ると正面に戻る
    await page.keyboard.press('ArrowRight');
    await expectAt(page, 2);
    await page.keyboard.press('ArrowLeft');
    await expectAt(page, 1);
    await expect.poll(() => yawOf(page, 's01')).toBe(0);
  });

  test('1枚目: 中を見るで分解し、組み立てるで戻る。出直すと組み立てた状態に戻る', async ({ page }) => {
    await open(page);
    const btn = slide(page, 's01').locator('.explode');
    const stateOf = () => btn.evaluate((b) => b.__explode.state);
    const labels = slide(page, 's01').locator('.part-label.show');
    // 部品は読み込みのあとに作られる
    await expect(slide(page, 's01').locator('.part-label')).toHaveCount(7, { timeout: 30_000 });
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect(labels).toHaveCount(0);

    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await expect(btn).toHaveText('組み立てる');
    await expect(slide(page, 's01')).toHaveClass(/exploded/);
    await expect.poll(async () => Object.values(await stateOf()).every((v) => v === 1)).toBe(true);
    await expect(labels).toHaveCount(7);
    await expectAt(page, 1);   // ボタンではページを送らない

    // 分解したままでもドラッグで回せる
    const box = await slide(page, 's01').locator('canvas').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => yawOf(page, 's01')).not.toBe(0);
    await expectAt(page, 1);

    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect(btn).toHaveText('中を見る');
    await expect.poll(async () => Object.values(await stateOf()).every((v) => v === 0)).toBe(true);
    await expect(labels).toHaveCount(0);

    // 分解したまま別のスライドへ行って戻ると、組み立てた状態から始まる
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await reenter(page, 1);
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => Object.values(await stateOf()).every((v) => v === 0)).toBe(true);
    await expect(slide(page, 's01')).not.toHaveClass(/exploded/);
  });

  test('2枚目(アジェンダ): 章を押すと、その章の最初のスライドへ飛ぶ', async ({ page }) => {
    const firsts = ['s02', 's04', 'sflow', 's09', 's11'];
    for (let k = 0; k < firsts.length; k++) {
      await open(page, `/#${no('agenda')}`);
      const chapter = slide(page, 'agenda').locator('.chapter').nth(k);
      await expect(chapter).toContainText(`${no(firsts[k])}〜`);
      await chapter.click();
      await expectAt(page, no(firsts[k]));
    }
  });

  test('売上と営業利益の切り替え(s02)。出直すと売上に戻る', async ({ page }) => {
    await open(page, `/#${no('s02')}`);
    const s = slide(page, 's02');
    const sales = s.getByRole('button', { name: '売上で見る' }), op = s.getByRole('button', { name: '営業利益で見る' });
    await expect(sales).toHaveAttribute('aria-pressed', 'true');
    await op.click();
    await expect(op).toHaveAttribute('aria-pressed', 'true');
    await expect(sales).toHaveAttribute('aria-pressed', 'false');
    await expectAt(page, no('s02'));   // ボタンを押してもページは送らない
    await reenter(page, no('s02'));
    await expect(sales).toHaveAttribute('aria-pressed', 'true');
    await expect(op).toHaveAttribute('aria-pressed', 'false');
  });

  test('100年の道(s03): 前へ・次へ・年・全体を見る', async ({ page }) => {
    await open(page, `/#${no('s03')}`);
    const s = slide(page, 's03');
    const years = s.locator('.years .year');
    const card = s.locator('.ev-card .y');
    await expect(years.first()).toBeVisible();
    await expect(s.locator('.years .year[aria-pressed="true"]')).toHaveCount(0);
    await expect(card).toHaveText('1924 → 2026');
    await s.getByRole('button', { name: '次へ →' }).click();
    await expect(years.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(card).toHaveText(await years.nth(0).textContent());
    await s.getByRole('button', { name: '次へ →' }).click();
    await expect(years.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(years.nth(0)).toHaveAttribute('aria-pressed', 'false');
    await s.getByRole('button', { name: '← 前へ' }).click();
    await expect(years.nth(0)).toHaveAttribute('aria-pressed', 'true');
    const last = (await years.count()) - 1;
    await years.nth(last).click();
    await expect(years.nth(last)).toHaveAttribute('aria-pressed', 'true');
    await expect(card).toHaveText(await years.nth(last).textContent());
    await s.getByRole('button', { name: '次へ →' }).click();   // 最後の年で止まる
    await expect(years.nth(last)).toHaveAttribute('aria-pressed', 'true');
    await s.getByRole('button', { name: '全体を見る' }).click();
    await expect(s.locator('.years .year[aria-pressed="true"]')).toHaveCount(0);
    await expect(card).toHaveText('1924 → 2026');
    await expectAt(page, no('s03'));
  });

  test('地域別の売上(s04): カーソルを合わせた地域が光り、外すと消える', async ({ page }) => {
    await open(page, `/#${no('s04')}`);
    const regions = slide(page, 's04').locator('button.region');   // 「その他」は押せない div
    await expect(regions).toHaveCount(5);
    await regions.nth(1).hover();
    await expect(regions.nth(1)).toHaveClass(/\bon\b/);
    await expect(slide(page, 's04').locator('.region.on')).toHaveCount(1);
    await regions.nth(3).hover();
    await expect(regions.nth(3)).toHaveClass(/\bon\b/);
    await expect(slide(page, 's04').locator('.region.on')).toHaveCount(1);
    await page.mouse.move(5, 5);
    await expect(slide(page, 's04').locator('.region.on')).toHaveCount(0);
  });

  test('買収の流れ(s05): もう一度見るで、3つの段階が順に光り終わる', async ({ page }) => {
    await open(page, `/#${no('s05')}`);
    const s = slide(page, 's05');
    await expect(s.locator('.step.on')).toHaveCount(3);
    await s.getByRole('button', { name: 'もう一度見る' }).click();
    await expect(s.locator('.step.on')).toHaveCount(3);
    await expectAt(page, no('s05'));
  });

  test('売上の流れ(sflow): 事業を押すと内訳が出て、空いているところで戻る。表で見る', async ({ page }) => {
    await open(page, `/#${no('sflow')}`);
    const s = slide(page, 'sflow');
    const title = s.locator('.side .title');
    await expect(title).toHaveText('2026年3月期(連結)');
    await s.getByRole('button', { name: '事業 化学の内訳' }).click();
    await expect(title).toContainText('化学');
    await expect(s.locator('.side')).toContainText('2,815億円');
    await expectAt(page, no('sflow'));   // ノードを押してもページは送らない
    await s.getByRole('button', { name: '地域 米国の内訳' }).click();
    await expect(title).toHaveText('米国');
    const box = await s.locator('svg.sankey').boundingBox();
    await page.mouse.click(box.x + box.width * 0.32, box.y + 10);   // 図の左上の空いているところ(地域と連結売上の間)
    await expect(title).toHaveText('2026年3月期(連結)');
    const t = s.locator('[data-table]');
    await t.click();
    await expect(t).toHaveAttribute('aria-pressed', 'true');
    await expect(s.locator('table.data')).toHaveCount(2);
    await expect(s.locator('svg.sankey')).toBeHidden();
    await reenter(page, no('sflow'));   // 出直すと図に戻る
    await expect(t).toHaveAttribute('aria-pressed', 'false');
    await expect(s.locator('svg.sankey')).toBeVisible();
  });

  test('売上・営業利益・利益率の切り替え(s06)', async ({ page }) => {
    await open(page, `/#${no('s06')}`);
    const s = slide(page, 's06');
    for (const name of ['営業利益', '営業利益率', '売上']) {
      await s.getByRole('button', { name, exact: true }).click();
      await expect(s.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(s.locator('[data-metric][aria-pressed="true"]')).toHaveCount(1);
    }
  });

  test('FUSION30 の目標を重ねる(s07): 押すたびに切り替わり、出直すと消える', async ({ page }) => {
    await open(page, `/#${no('s07')}`);
    const t = slide(page, 's07').locator('.next-toggle');
    await expect(t).toHaveAttribute('aria-pressed', 'false');
    await t.click();
    await expect(t).toHaveAttribute('aria-pressed', 'true');
    await t.click();
    await expect(t).toHaveAttribute('aria-pressed', 'false');
    await t.click();
    await expect(t).toHaveAttribute('aria-pressed', 'true');
    await reenter(page, no('s07'));
    await expect(t).toHaveAttribute('aria-pressed', 'false');
  });

  test('GAAP と調整後の切り替え(s08)', async ({ page }) => {
    await open(page, `/#${no('s08')}`);
    const s = slide(page, 's08');
    const gaap = s.locator('[data-mode="gaap"]'), adj = s.locator('[data-mode="adj"]');
    await expect(gaap).toHaveAttribute('aria-pressed', 'true');
    await adj.click();
    await expect(adj).toHaveAttribute('aria-pressed', 'true');
    await expect(gaap).toHaveAttribute('aria-pressed', 'false');
    await gaap.click();
    await expect(gaap).toHaveAttribute('aria-pressed', 'true');
  });

  test('仕事の流れ(s09): 工程を押すと寄って説明が開き、全体に戻るで閉じる', async ({ page }) => {
    await open(page, `/#${no('s09')}`);
    const s = slide(page, 's09');
    const labels = s.locator('.station-label');
    await expect(labels).toHaveCount(6);
    for (const k of [0, 3]) {
      await labels.nth(k).click();
      await expect(labels.nth(k)).toHaveClass(/\bon\b/);
      await expect(s.locator('.station-label.on')).toHaveCount(1);
      await expect(s).toHaveClass(/\bfocused\b/);
      await expect(s.locator('.panel')).toHaveClass(/\bopen\b/);
      await expect(s.locator('.panel .kicker')).toContainText((await labels.nth(k).locator('.no').textContent()).trim());
    }
    await s.locator('.panel').getByRole('button', { name: '全体に戻る' }).click();
    await expect(s).not.toHaveClass(/\bfocused\b/);
    await expect(s.locator('.panel')).not.toHaveClass(/\bopen\b/);
    await expect(s.locator('.station-label.on')).toHaveCount(0);
    await expectAt(page, no('s09'));
  });

  test('4P(s4p): 押した枠だけが開き、もう一度押すと4つに戻る', async ({ page }) => {
    await open(page, `/#${no('s4p')}`);
    const tiles = slide(page, 's4p').locator('.ptile');
    await expect(tiles).toHaveCount(4);
    await tiles.nth(2).click();
    await expect(tiles.nth(2)).toHaveAttribute('aria-expanded', 'true');
    await expect(tiles.nth(2)).toHaveClass(/\bopen\b/);
    await expect(slide(page, 's4p').locator('.ptile[aria-expanded="true"]')).toHaveCount(1);
    await tiles.nth(2).click();
    await expect(slide(page, 's4p').locator('.ptile[aria-expanded="true"]')).toHaveCount(0);
    await expect(slide(page, 's4p').locator('.ptile.open')).toHaveCount(0);
    await expectAt(page, no('s4p'));
  });

  test('データセンター(s12): 空気と液体の切り替えで説明も変わる', async ({ page }) => {
    await open(page, `/#${no('s12')}`);
    const s = slide(page, 's12');
    const air = s.getByRole('button', { name: '空気で冷やす' }), liquid = s.getByRole('button', { name: '液体で冷やす' });
    const caption = s.locator('.mode-caption');
    await expect(air).toHaveAttribute('aria-pressed', 'true');
    await liquid.click();
    await expect(liquid).toHaveAttribute('aria-pressed', 'true');
    await expect(air).toHaveAttribute('aria-pressed', 'false');
    await expect(caption).toHaveText(/^液体で冷やす:/);
    await air.click();
    await expect(air).toHaveAttribute('aria-pressed', 'true');
    await expect(caption).toHaveText(/^空気で冷やす:/);
  });

  test('おわりに: 最初のスライドに戻る', async ({ page }) => {
    await open(page, `/#${N}`);
    await slide(page, 'end').getByRole('button', { name: '最初のスライドに戻る' }).click();
    await expectAt(page, 1);
  });
});

test.describe('発表者ビューとの同期(BroadcastChannel daikin-deck)', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'pc', 'PCだけ'));

  // スライドと発表者ビューを、同じブラウザの2つのページで開く
  async function openBoth(context, n) {
    const deck = await context.newPage();
    await open(deck, `/#${n}`);
    await expectAt(deck, n);
    const pres = await context.newPage();
    await pres.goto('/presenter.html');
    // 発表者ビューは index.html を読んでからノートを組み立てるので、最初の表示だけ長めに待つ
    await expect(pres.locator('#meta')).not.toHaveText('— / —', { timeout: 30_000 });
    return { deck, pres };
  }
  const presAt = (pres, n) => expect(pres.locator('#meta')).toHaveText(new RegExp(`^${n} / ${N}・`));

  test('開くと、スライドの今のページに合わせる', async ({ context }) => {
    const { pres } = await openBoth(context, 7);
    await presAt(pres, 7);
    await expect(pres.locator('#status')).toBeEmpty();
    await expect(pres.locator('#dots i.cur')).toHaveCount(1);
    await expect(pres.locator('#dots i').nth(6)).toHaveClass('cur');
  });

  test('発表者ビューで送ると、スライドも移る(ボタンとキー、両端で止まる)', async ({ context }) => {
    const { deck, pres } = await openBoth(context, 1);
    await presAt(pres, 1);
    await pres.locator('#next').click();
    await expectAt(deck, 2);
    await presAt(pres, 2);
    await pres.keyboard.press('ArrowRight');
    await expectAt(deck, 3);
    await presAt(pres, 3);
    await pres.keyboard.press('ArrowLeft');
    await pres.locator('#prev').click();
    await expectAt(deck, 1);
    await presAt(pres, 1);
    await pres.locator('#prev').click();   // 最初の端
    await presAt(pres, 1);
    await expectAt(deck, 1);
  });

  test('スライドで送ると、発表者ビューも移る', async ({ context }) => {
    const { deck, pres } = await openBoth(context, N - 1);
    await presAt(pres, N - 1);
    await deck.keyboard.press('ArrowRight');
    await expectAt(deck, N);
    await presAt(pres, N);
    await expect(pres.locator('#frame')).toHaveClass(/\blast\b/);
    await pres.locator('#next').click();   // 最後の端
    await presAt(pres, N);
    await expectAt(deck, N);
    await deck.evaluate(() => { location.hash = '#4'; });
    await expectAt(deck, 4);
    await presAt(pres, 4);
    await expect(pres.locator('#frame')).not.toHaveClass(/\blast\b/);
  });

  test('発表者ビューのボタンで、スライドのボタンを押せる', async ({ context }) => {
    const { deck, pres } = await openBoth(context, no('s02'));
    await presAt(pres, no('s02'));
    const op = deck.locator('#s02 [data-metric="op"]');
    const ctlOp = pres.locator('#ctl button', { hasText: '営業利益で見る' });
    await expect(ctlOp).toBeVisible();
    await expect(ctlOp).not.toHaveClass(/\bon\b/);
    await ctlOp.click();
    await expect(op).toHaveAttribute('aria-pressed', 'true');
    await expect(pres.locator('#ctl button', { hasText: '営業利益で見る' })).toHaveClass(/\bon\b/);
    await expect(pres.locator('#ctl button', { hasText: '売上で見る' })).not.toHaveClass(/\bon\b/);
    await expectAt(deck, no('s02'));
    // 3Dのないスライドでは、回すボタンを出さない
    await expect(pres.locator('#rot')).toBeHidden();
  });

  test('発表者ビューの「中を見る」で、1枚目の室外機を分解・組み立てできる', async ({ context }) => {
    const { deck, pres } = await openBoth(context, 1);
    await presAt(pres, 1);
    const btn = deck.locator('#s01 .explode');
    const ctl = pres.locator('#ctl button', { hasText: '中を見る' });
    await expect(ctl).toBeVisible();
    await expect(ctl).not.toHaveClass(/\bon\b/);
    await ctl.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await expect(pres.locator('#ctl button', { hasText: '中を見る' })).toHaveClass(/\bon\b/);
    await pres.locator('#ctl button', { hasText: '中を見る' }).click();
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expectAt(deck, 1);
  });

  test('発表者ビューから3Dを回し、正面に戻せる', async ({ context }) => {
    const { deck, pres } = await openBoth(context, 1);
    await presAt(pres, 1);
    await expect(pres.locator('#rot')).toBeVisible();
    expect(await yawOf(deck, 's01')).toBe(0);
    await pres.locator('#rot button[data-dir="1"]').click();
    await expect.poll(() => yawOf(deck, 's01')).toBeLessThan(0);   // 右へ回す = yaw が負へ
    await pres.locator('#rot button[data-dir="0"]').click();
    await expect.poll(() => yawOf(deck, 's01')).toBe(0);
    await pres.locator('#rot button[data-dir="-1"]').click();
    await expect.poll(() => yawOf(deck, 's01')).toBeGreaterThan(0);
  });
});
