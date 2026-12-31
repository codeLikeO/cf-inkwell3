import { test, expect } from '@playwright/test';

const USERNAME = process.env.ADMIN_USERNAME || 'testuser';
const PASSWORD = process.env.ADMIN_PASSWORD || 'test-password-1234567890';

test.describe('云端 API（临时本地 D1）', () => {
  test('登录、书目、章节、快照与校验', async ({ request, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const sameOrigin = { Origin: origin };
    const book1 = {
      id: 1, title: '夜半钟声', subtitle: '江南旧城', author: '李明', genre: '悬疑',
      description: '导语', coverStyle: 'ink', targetWords: 30000,
      chapters: [
        { id: 1, title: '第一章', content: '窗外细雨如丝。', status: 'draft' },
        { id: 2, title: '第二章', content: '钟声再次响起。', status: 'revising' },
      ],
    };

    await test.step('未登录访问 /api/session 返回 401', async () => {
      const res = await request.get('/api/session');
      expect(res.status()).toBe(401);
      expect(await res.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    await test.step('伪造 Origin 登录被拒 403', async () => {
      const res = await request.post('/api/login', {
        headers: { Origin: 'https://evil.example' },
        data: { username: USERNAME, password: PASSWORD },
      });
      expect(res.status()).toBe(403);
    });

    await test.step('错误密码 401', async () => {
      const res = await request.post('/api/login', { headers: sameOrigin, data: { username: USERNAME, password: 'wrong-password' } });
      expect(res.status()).toBe(401);
      expect(await res.json()).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    });

    await test.step('登录成功并下发 Cookie', async () => {
      const res = await request.post('/api/login', { headers: sameOrigin, data: { username: USERNAME, password: PASSWORD } });
      expect(res.status()).toBe(200);
      expect(await res.json()).toMatchObject({ username: USERNAME });
      const { cookies } = await request.storageState();
      expect(cookies.some((cookie) => cookie.name.startsWith('cf-inkwell-') && cookie.value.length > 0)).toBe(true);
    });

    await test.step('登录后 /api/session 200', async () => {
      expect((await request.get('/api/session')).status()).toBe(200);
    });

    await test.step('空书库返回 []', async () => {
      const res = await request.get('/api/books');
      expect(res.status()).toBe(200);
      const data = await res.json();
      expect(Array.isArray(data.books)).toBe(true);
      expect(data.books).toHaveLength(0);
    });

    await test.step('创建书籍 201', async () => {
      const res = await request.post('/api/books', { headers: sameOrigin, data: book1 });
      expect(res.status()).toBe(201);
      expect(await res.json()).toMatchObject({ id: 1, revision: 0 });
    });

    await test.step('书目列表含 1 本、统计正确', async () => {
      const data = await (await request.get('/api/books')).json();
      expect(data.books).toHaveLength(1);
      expect(data.books[0]).toMatchObject({ title: '夜半钟声', chapterCount: 2 });
    });

    let chapter1Revision = 0;
    await test.step('读取书籍正文', async () => {
      const res = await request.get('/api/books/1');
      expect(res.status()).toBe(200);
      const data = await res.json();
      expect(data.chapters).toHaveLength(2);
      expect(data.chapters[0].title).toBe('第一章');
      expect(Array.isArray(data.chapters[0].revisions)).toBe(true);
      chapter1Revision = data.chapters[0].revision;
    });

    await test.step('保存章节内容 → revision +1', async () => {
      const res = await request.put('/api/books/1/chapters/1', {
        headers: sameOrigin,
        data: { revision: chapter1Revision, content: '窗外细雨连绵，夜色如墨。' },
      });
      expect(res.status()).toBe(200);
      expect(await res.json()).toMatchObject({ revision: chapter1Revision + 1 });
    });

    await test.step('过期 revision 保存返回 409', async () => {
      const res = await request.put('/api/books/1/chapters/1', {
        headers: sameOrigin,
        data: { revision: chapter1Revision, content: '旧设备覆盖' },
      });
      expect(res.status()).toBe(409);
      expect(await res.json()).toMatchObject({ code: 'CONFLICT' });
    });

    await test.step('仅改状态保存成功', async () => {
      const res = await request.put('/api/books/1/chapters/1', {
        headers: sameOrigin,
        data: { revision: chapter1Revision + 1, status: 'final' },
      });
      expect(res.status()).toBe(200);
      expect(await res.json()).toMatchObject({ revision: chapter1Revision + 2 });
    });

    await test.step('新增快照成功，重复快照 409', async () => {
      const snapshot = { id: 's1', label: '初稿', note: '备注', content: '更早的正文' };
      const first = await request.post('/api/books/1/chapters/1/snapshots', { headers: sameOrigin, data: snapshot });
      expect(first.status()).toBe(200);
      expect(await first.json()).toMatchObject({ ok: true });
      const duplicate = await request.post('/api/books/1/chapters/1/snapshots', { headers: sameOrigin, data: snapshot });
      expect(duplicate.status()).toBe(409);
    });

    await test.step('快照出现在章节修订列表，状态为 final', async () => {
      const data = await (await request.get('/api/books/1')).json();
      const chapter = data.chapters[0];
      expect(chapter.revisions).toHaveLength(1);
      expect(chapter.revisions[0]).toMatchObject({ id: 's1', content: '更早的正文' });
      expect(chapter.status).toBe('final');
    });

    await test.step('书目统计随章节保存与快照同步更新', async () => {
      // 第一章 12 字 + 第二章 7 字（快照内容不计入字数，但计入字节统计）
      const data = await (await request.get('/api/books')).json();
      expect(data.books[0]).toMatchObject({ chapterCount: 2, wordCount: 19 });
    });

    await test.step('更新书籍元信息 revision +1，过期 revision 409', async () => {
      const meta = {
        revision: 0, title: '夜半钟声（修订版）', subtitle: '', author: '李明', genre: null,
        description: '新导语', coverStyle: 'ink', targetWords: 32000,
      };
      const updated = await request.put('/api/books/1', { headers: sameOrigin, data: meta });
      expect(updated.status()).toBe(200);
      expect(await updated.json()).toMatchObject({ revision: 1 });
      const stale = await request.put('/api/books/1', {
        headers: sameOrigin,
        data: { ...meta, title: '过期', author: '', description: '', targetWords: null },
      });
      expect(stale.status()).toBe(409);
    });

    await test.step('创建第二本书 201，新书排在最前', async () => {
      const book2 = {
        id: 2, title: '新书', author: '', description: '', coverStyle: 'forest',
        chapters: [{ id: 1, title: '序', content: '开始。', status: 'draft' }],
      };
      const created = await request.post('/api/books', { headers: sameOrigin, data: book2 });
      expect(created.status()).toBe(201);
      const data = await (await request.get('/api/books')).json();
      expect(data.books.map((book: { id: number }) => book.id)).toEqual([2, 1]);
    });

    await test.step('删除书籍，删除后 404，书库只剩 1 本', async () => {
      const removed = await request.delete('/api/books/2', { headers: sameOrigin });
      expect(removed.status()).toBe(200);
      expect(await removed.json()).toMatchObject({ ok: true });
      expect((await request.get('/api/books/2')).status()).toBe(404);
      const data = await (await request.get('/api/books')).json();
      expect(data.books.map((book: { id: number }) => book.id)).toEqual([1]);
    });

    await test.step('新增章节、按顺序返回、删除章节', async () => {
      const created = await request.put('/api/books/1/chapters/3', {
        headers: sameOrigin,
        data: { revision: 0, title: '第三章', content: '新的开始。' },
      });
      expect(created.status()).toBe(200);
      let data = await (await request.get('/api/books/1')).json();
      expect(data.chapters.map((chapter: { id: number }) => chapter.id)).toEqual([1, 2, 3]);
      const withNewChapter = await (await request.get('/api/books')).json();
      expect(withNewChapter.books[0]).toMatchObject({ chapterCount: 3, wordCount: 24 });
      expect((await request.delete('/api/books/1/chapters/3', { headers: sameOrigin })).status()).toBe(200);
      data = await (await request.get('/api/books/1')).json();
      expect(data.chapters).toHaveLength(2);
      const afterDelete = await (await request.get('/api/books')).json();
      expect(afterDelete.books[0]).toMatchObject({ chapterCount: 2, wordCount: 19 });
    });

    await test.step('不支持的方法 405，未知路径 404，不存在的书 404', async () => {
      const patch = await request.patch('/api/books', { headers: sameOrigin });
      expect(patch.status()).toBe(405);
      expect(await patch.json()).toMatchObject({ code: 'METHOD_NOT_ALLOWED' });
      expect((await request.get('/api/books/1/unknown')).status()).toBe(404);
      expect((await request.get('/api/books/999')).status()).toBe(404);
    });

    await test.step('非 JSON 请求体 415', async () => {
      const res = await request.post('/api/books', {
        headers: { ...sameOrigin, 'Content-Type': 'text/plain' },
        data: 'hello',
      });
      expect(res.status()).toBe(415);
    });

    await test.step('超长章节 413', async () => {
      const res = await request.put('/api/books/1/chapters/1', {
        headers: sameOrigin,
        data: { revision: 999, content: 'a'.repeat(300 * 1024) },
      });
      expect(res.status()).toBe(413);
      expect(await res.json()).toMatchObject({ code: 'CHAPTER_TOO_LARGE' });
    });

    await test.step('清理测试书籍，登出后重新访问 401', async () => {
      expect((await request.delete('/api/books/1', { headers: sameOrigin })).status()).toBe(200);
      expect((await request.post('/api/logout', { headers: sameOrigin })).status()).toBe(200);
      expect((await request.get('/api/books')).status()).toBe(401);
    });
  });
});
