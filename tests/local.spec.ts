import { test, expect } from '@playwright/test';

const STORAGE_KEY = 'cf-inkwell:books:v1';

test.describe('本地书房（localStorage）', () => {
  test('书架加载演示作品，支持检索与视图切换', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: '私人书架与手稿集' })).toBeVisible();
    await expect(page.locator('[data-featured-book]')).toContainText('夜半钟声');
    await expect(page.locator('[data-bookshelf-view="cards"] article')).toHaveCount(3);

    await page.locator('#book-search').fill('星海');
    await expect(page.locator('[data-bookshelf-view="cards"] article')).toHaveCount(1);
    await expect(page.locator('[data-bookshelf-view="cards"] article')).toContainText('静谧星海');

    await page.locator('#book-search').fill('不存在的作品');
    await expect(page.getByText('书架上没有找到匹配的手稿')).toBeVisible();
    await page.locator('#book-search').fill('');

    await page.getByRole('button', { name: '列表视图' }).click();
    await expect(page.locator('[data-bookshelf-view="list"] article')).toHaveCount(3);

    expect(pageErrors).toEqual([]);
  });

  test('新建作品、写作、防抖落盘并在刷新后保留', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '新建作品' }).click();
    await page.fill('#book-title', '本地持久化验证');
    await page.fill('#book-author', '自动化');
    await page.getByRole('button', { name: '创建并开始写作' }).click();
    await expect(page).toHaveURL(/\/editor\/\d+/);

    const textarea = page.locator('#desktop-chapter-body');
    await expect(textarea).toBeVisible();
    const content = '本地模式正文：窗外细雨如丝，钟声在雨夜里回荡。';
    await textarea.fill(content);

    const expectedWords = content.replace(/\s/g, '').length;
    await expect(page.locator('footer')).toContainText(`本章 ${expectedWords} 字`);
    await expect(page.getByText('已自动存档')).toBeVisible();

    // 防抖结束后写入 localStorage，updatedAt 是时间戳而不是界面文案
    await page.waitForFunction(([key, title, text]) => {
      const raw = localStorage.getItem(key);
      if (!raw || !raw.includes(title)) return false;
      const books = JSON.parse(raw) as { title: string; chapters: { content: string; updatedAt: string }[] }[];
      const book = books.find((item) => item.title === title);
      return Boolean(book && book.chapters[0].content === text && /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(book.chapters[0].updatedAt));
    }, [STORAGE_KEY, '本地持久化验证', content] as const);

    await page.reload();
    await expect(page.locator('#desktop-chapter-body')).toHaveValue(content);
  });

  test('离开页面时立即落盘，不等防抖计时器', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '新建作品' }).click();
    await page.fill('#book-title', '立即落盘验证');
    await page.getByRole('button', { name: '创建并开始写作' }).click();
    await expect(page).toHaveURL(/\/editor\/\d+/);

    const content = '还没等到防抖结束就离开页面。';
    await page.locator('#desktop-chapter-body').fill(content);
    // 立刻整页跳转，触发 pagehide 立即落盘
    await page.goto('/');
    await expect(page.locator('[data-featured-book]')).toContainText('立即落盘验证');

    const stored = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
    expect(stored).toContain(content);

    await page.reload();
    await expect(page.locator('[data-featured-book]')).toContainText('立即落盘验证');
  });

  test('章节管理、纸书预览分页与翻书阅读', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));

    await page.goto('/');
    await page.getByRole('button', { name: '新建作品' }).click();
    await page.fill('#book-title', '预览与阅读验证');
    await page.getByRole('button', { name: '创建并开始写作' }).click();
    await expect(page).toHaveURL(/\/editor\/\d+/);
    const bookId = page.url().match(/\/editor\/(\d+)/)![1];

    const paragraphs = Array.from({ length: 40 }, (_, index) => `第${index + 1}段：窗外细雨如丝，钟声在雨夜里回荡，旧屋的灯影摇晃。`);
    await page.locator('#desktop-chapter-body').fill(paragraphs.join('\n\n'));

    const preview = page.locator('section[data-preview-page]');
    await expect(preview).toBeVisible();
    await expect.poll(async () => Number(await preview.getAttribute('data-preview-count'))).toBeGreaterThan(1);

    // 新增章节并填写，再切回第一章
    await page.getByRole('button', { name: '新章' }).click();
    await expect(page.locator('#editor-chapters li')).toHaveCount(2);
    await page.locator('#desktop-chapter-title').fill('第二章：新篇');
    await page.locator('#desktop-chapter-body').fill('新章节正文。');
    await page.locator('#editor-chapters li').first().locator('button').first().click();
    await expect(page.locator('#desktop-chapter-title')).toHaveValue('第一章：序幕');
    await expect(page.locator('#desktop-chapter-body')).toHaveValue(paragraphs.join('\n\n'));

    // 进入翻书阅读
    await page.getByRole('button', { name: '翻书阅读' }).click();
    await expect(page).toHaveURL(new RegExp(`/read/${bookId}`));
    const reader = page.locator('[data-page-count]');
    await expect.poll(async () => Number(await reader.getAttribute('data-page-count'))).toBeGreaterThan(2);
    await expect(reader).toHaveAttribute('data-current-page', '0');

    await page.getByRole('button', { name: '翻到下一页' }).click();
    await expect.poll(async () => Number(await reader.getAttribute('data-current-page'))).toBeGreaterThan(0);

    // 不存在的作品显示提示，而不是回退到第一本书
    await page.goto('/read/9999');
    await expect(page.getByText('未找到对应作品')).toBeVisible();
    await page.getByRole('button', { name: '返回书架' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: '私人书架与手稿集' })).toBeVisible();

    await page.goto('/editor/9999');
    await expect(page.getByText('未找到对应作品')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
