import { expect, test } from '@playwright/test';

async function expectNoHorizontalScroll(page) {
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  })).toBeLessThanOrEqual(1);
}

async function expectTouchHeight(control) {
  await expect(control).toBeVisible();
  const box = await control.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
}

for (const width of [320, 375, 390, 768, 1280]) {
  test(`STEP15-W public community, post detail and search at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    await page.getByRole('button', { name: 'コミュニティを見る' }).click();
    const main = page.getByRole('main');
    await expect(main.getByRole('button', { name: '全て', exact: true })).toBeVisible();
    await expectNoHorizontalScroll(page);

    // Enter the existing public post without starting playback or changing its data.
    const post = main.getByRole('link').filter({
      has: page.getByRole('group', { name: '投稿の反応' }),
    }).first();
    await expect(post, 'A public performance post is required for the detail check').toBeVisible();
    if (width < 768) await expectTouchHeight(main.getByRole('button', { name: '作成', exact: true }));
    await post.press('Enter');
    const back = main.getByRole('button', { name: '戻る', exact: true });
    const comments = main.getByRole('heading', { name: 'コメント', exact: true });
    await expect(comments).toBeVisible();
    await expectNoHorizontalScroll(page);
    if (width < 768) {
      await expectTouchHeight(back);
      await expectTouchHeight(main.getByRole('button', { name: /^いいね \d+件$/ }));
      await expectTouchHeight(main.getByRole('button', { name: '投稿を共有' }));
    }

    await back.click();
    await expect(main.getByRole('button', { name: '全て', exact: true })).toBeVisible();
    await page.getByRole('navigation').getByRole('button', { name: '検索', exact: true }).click();
    await main.getByRole('button', { name: '募集', exact: true }).click();
    const filter = main.getByRole('button', { name: '絞り込み', exact: true });
    await filter.click();
    await expect(main.getByRole('combobox', { name: '地域' })).toBeVisible();
    await expectNoHorizontalScroll(page);
    if (width < 768) await expectTouchHeight(filter);
    await main.getByRole('button', { name: '適用', exact: true }).click();
    await expect(filter).toHaveAttribute('aria-expanded', 'false');
    await expectNoHorizontalScroll(page);
  });
}
