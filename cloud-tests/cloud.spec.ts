import { test, expect, type Page } from '@playwright/test';

const USERNAME = process.env.ADMIN_USERNAME || 'testuser';
const PASSWORD = process.env.ADMIN_PASSWORD || 'test-password-1234567890';

async function login(page: Page) {
  await page.goto('/');
  await page.locator('dialog[open] #login-username').waitFor({ timeout: 30000 });
  await page.fill('#login-username', USERNAME);
  await page.fill('#login-password', PASSWORD);
  await page.locator('dialog form button[type="submit"]').click();
  await expect(page.getByRole('button', { name: '新建作品' })).toBeVisible({ timeout: 30000 });
  await expect(page.locator('dialog')).toHaveCount(0);
}

test.describe('云端模式（临时本地 D1）', () => {
  test('未登录自动弹出登录弹窗，可关闭、重新打开、登录并退出', async ({ page, context }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));

    await page.goto('/');
    await expect(page.locator('dialog[open] #login-username')).toBeVisible({ timeout: 30000 });
    await expect(page.locator('nav button', { hasText: '登录' })).toHaveCount(1);

    await page.getByRole('button', { name: '关闭登录弹窗' }).click();
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(page.locator('main h1', { hasText: '登录书房' })).toBeVisible();

    await page.locator('nav').getByRole('button', { name: '登录' }).click();
    await expect(page.locator('dialog[open] #login-username')).toBeVisible();

    await page.fill('#login-username', USERNAME);
    await page.fill('#login-password', PASSWORD);
    await page.locator('dialog form button[type="submit"]').click();

    await expect(page.getByRole('button', { name: '新建作品' })).toBeVisible({ timeout: 30000 });
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(page.locator('nav').getByRole('button', { name: '退出' })).toHaveCount(1);

    await page.locator('nav').getByRole('button', { name: '退出' }).click();
    await expect(page.locator('main h1', { hasText: '登录书房' })).toBeVisible({ timeout: 15000 });
    await expect(page.locator('dialog')).toHaveCount(0);
    expect((await context.request.get('/api/session')).status()).toBe(401);

    await page.locator('nav').getByRole('button', { name: '登录' }).click();
    await expect(page.locator('dialog[open] #login-username')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('新建作品自动按章保存，刷新后读回，书架只拉书目元数据', async ({ page, context, baseURL }) => {
    const apiCalls: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/api/')) apiCalls.push(`${request.method()} ${path}`);
    });
    const perBookFetches = () => apiCalls.filter((call) => /^GET \/api\/books\/\d+$/.test(call)).length;
    const apiGet = async (path: string) => {
      const res = await context.request.get(new URL(path, baseURL).toString());
      let body = null;
      try { body = await res.json(); } catch { body = null; }
      return { status: res.status(), body };
    };
    type BookMeta = { id: number; title: string; chapterCount: number; wordCount: number };
    type BookDetail = { chapters: { content: string }[] };
    const findBook = async () => {
      const list = await apiGet('/api/books');
      const books: BookMeta[] = list.body?.books ?? [];
      return books.find((book) => book.title === '云同步验证');
    };
    const chapterContent = async (bookId: number) => {
      const detail: BookDetail | null = (await apiGet(`/api/books/${bookId}`)).body;
      return detail?.chapters?.[0]?.content ?? null;
    };

    await login(page);
    // 登录只拉书目元数据，不逐本拉取正文
    expect(perBookFetches()).toBe(0);

    await page.getByRole('button', { name: '新建作品' }).click();
    await page.fill('#book-title', '云同步验证');
    await page.fill('#book-author', '自动化');
    await page.getByRole('button', { name: '创建并开始写作' }).click();
    await expect(page).toHaveURL(/\/editor\/\d+/);

    const textarea = page.locator('textarea:visible').first();
    await expect(textarea).toBeVisible({ timeout: 30000 });
    const content = '自动化测试正文：窗外细雨如丝，钟声在雨夜里回荡。';
    await textarea.fill(content);

    await expect.poll(async () => {
      const book = await findBook();
      return book ? chapterContent(book.id) : null;
    }, { timeout: 20000, message: '输入后应自动按章保存到云端' }).toBe(content);

    const saved = await findBook();
    expect(saved).toMatchObject({ chapterCount: 1 });
    expect(saved!.wordCount).toBeGreaterThan(0);
    expect(await chapterContent(saved!.id)).toBe(content);

    const content2 = `${content}\n\n第二段：增量保存验证。`;
    await textarea.fill(content2);
    await expect.poll(async () => chapterContent(saved!.id), {
      timeout: 20000,
      message: '再次编辑应走按章增量保存',
    }).toBe(content2);
    // 新建的书直接使用内存稿，不额外拉正文
    expect(perBookFetches()).toBe(0);

    await page.reload();
    await expect(page.locator('textarea')).toHaveValue(content2, { timeout: 30000 });
    expect(perBookFetches()).toBeGreaterThanOrEqual(1);

    const shelfStart = apiCalls.length;
    await page.goto('/');
    await expect(page.getByText('云同步验证').first()).toBeVisible({ timeout: 30000 });
    const shelfCalls = apiCalls.slice(shelfStart);
    expect(shelfCalls.filter((call) => /^GET \/api\/books\/\d+$/.test(call))).toEqual([]);
    const stats = await page.evaluate(() => [...document.querySelectorAll('dl dd')].map((node) => (node.textContent || '').trim()));
    expect(stats).toContain('35');

    // 清理，避免影响其他用例
    expect((await context.request.delete(new URL(`/api/books/${saved!.id}`, baseURL).toString(), {
      headers: { Origin: new URL(baseURL!).origin },
    })).status()).toBe(200);
  });
});
