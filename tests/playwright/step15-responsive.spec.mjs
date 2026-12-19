import { expect, test } from '@playwright/test';

const apiOrigin = 'https://sonolii-api.g57cydy6ks.workers.dev';
const samplePost = {
  id: '00000000-0000-4000-8000-000000000051',
  user_id: '00000000-0000-4000-8000-000000000052',
  display_name: '表示確認用の演奏者',
  body: 'STEP15-W 公開投稿の表示確認',
  piece_id: null,
  user_piece_id: null,
  composer_name: 'J. S. Bach',
  piece_title: 'The Well-Tempered Clavier, Book I — Prelude and Fugue in C major',
  comments_enabled: true,
  feedback_prefs: [],
  media: [],
  like_count: 0,
  liked_by_me: false,
  comment_count: 0,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

async function setUpPublicReads(page) {
  const detail = '/posts/' + samplePost.id;
  const responses = new Map([
    ['/posts', { posts: [samplePost], nextCursor: null }],
    [detail, { post: samplePost }],
    [detail + '/comments', { comments: [], nextCursor: null }],
    [detail + '/likes', { likeCount: 0, likedByMe: false }],
    ['/users/search', { users: [], nextCursor: null }],
    ['/recruitments', { recruitments: [], nextCursor: null }],
    ['/catalog/pieces', { pieces: [] }],
  ]);
  const cors = { 'access-control-allow-origin': '*' };
  await page.route(url => url.origin === apiOrigin, async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') return route.abort();
    if (path === '/profiles/' + samplePost.user_id + '/avatar') {
      return route.fulfill({ status: 204, headers: cors });
    }
    if (!responses.has(path)) return route.fulfill({ status: 404, headers: cors });
    return route.fulfill({ json: responses.get(path), headers: cors });
  });
}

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
    await setUpPublicReads(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'コミュニティを見る' }).click();
    const main = page.getByRole('main');
    await expect(main.getByRole('button', { name: '全て', exact: true })).toBeVisible();
    await expectNoHorizontalScroll(page);

    const post = main.locator('article[role="link"]').filter({ hasText: samplePost.body });
    await expect(post, 'The sample post should appear in the community').toBeVisible({ timeout: 15_000 });
    await expectNoHorizontalScroll(page);
    if (width < 768) await expectTouchHeight(main.getByRole('button', { name: '作成', exact: true }));
    await post.press('Enter');
    await expect(page).toHaveURL(new RegExp('/posts/' + samplePost.id + '$'));
    const back = main.getByRole('button', { name: '戻る', exact: true });
    const comments = main.getByRole('heading', { name: 'コメント', exact: true });
    await expect(comments).toBeVisible({ timeout: 15_000 });
    await expect(main.getByText('まだコメントはありません。', { exact: true })).toBeVisible();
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
