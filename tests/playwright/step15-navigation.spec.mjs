import { expect, test } from '@playwright/test';

const apiOrigin = 'https://sonolii-api.g57cydy6ks.workers.dev';
const recruitment = {
  id: '00000000-0000-4000-8000-000000000061',
  user_id: '00000000-0000-4000-8000-000000000062',
  display_name: '画面遷移の確認用ユーザー',
  piece_id: null,
  piece_title: null,
  composer_name: null,
  description: 'STEP15-X 弦楽アンサンブル',
  instruments: ['Violin'],
  regions: ['大阪'],
  level: '問わない',
  purpose: 'アンサンブル',
  status: 'closed',
  applicants: 0,
  created_at: '2026-12-01T00:00:00Z',
};

test('STEP15-X 募集詳細から戻って検索タブと適用済み条件を復元する', async ({ page }) => {
  test.setTimeout(60_000);
  const detailPath = '/recruitments/' + recruitment.id;
  const headers = { 'access-control-allow-origin': '*' };
  await page.route(url => url.origin === apiOrigin, async route => {
    const request = route.request();
    if (request.method() !== 'GET') return route.abort();
    const { pathname, searchParams } = new URL(request.url());
    let json;
    switch (pathname) {
      case '/users/search': json = { users: [], nextCursor: null }; break;
      case '/catalog/pieces': json = { pieces: [] }; break;
      case '/recruitments':
        json = { recruitments: searchParams.get('region') === '大阪' ? [recruitment] : [], nextCursor: null };
        break;
      case detailPath: json = { recruitment }; break;
      case '/profiles/' + recruitment.user_id + '/avatar':
        return route.fulfill({ status: 204, headers });
      default: return route.fulfill({ status: 404, headers });
    }
    return route.fulfill({ json, headers });
  });

  await page.goto('/search');
  // This link is rendered only after Clerk has resolved the guest session.
  await expect(page.getByRole('link', { name: 'ログイン', exact: true })).toBeVisible({ timeout: 20_000 });
  const main = page.getByRole('main');
  const tab = main.getByRole('button', { name: '募集', exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-pressed', 'true');
  const filters = main.getByRole('button', { name: '絞り込み', exact: true });
  await filters.click();
  await expect(filters).toHaveAttribute('aria-expanded', 'true');
  const region = main.locator('#search-filters').getByRole('combobox', { name: '地域' });
  await expect(region).toBeVisible();
  await region.selectOption({ label: '大阪' });
  await expect(region).toHaveValue('大阪');
  await main.getByRole('button', { name: '適用', exact: true }).click();
  const activeFilter = main.getByRole('button', { name: '大阪の絞り込みを解除' });
  const result = main.getByRole('link').filter({ hasText: recruitment.description });
  await expect(activeFilter).toBeVisible();
  await expect(result).toBeVisible({ timeout: 15_000 });
  await expect(result).toHaveCount(1);
  await result.press('Enter');
  await expect(page).toHaveURL(url => url.pathname === detailPath);
  await expect(main.getByText(recruitment.description, { exact: true })).toBeVisible();

  await main.getByRole('button', { name: '戻る', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/search');
  await expect(tab).toHaveAttribute('aria-pressed', 'true');
  await expect(activeFilter).toBeVisible();
  await expect(result).toBeVisible({ timeout: 15_000 });
});
