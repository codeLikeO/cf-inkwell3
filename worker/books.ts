import type { Env } from "./env";
import { HTTPError, readJSON, isText, byteSize, countWords, formatTime, progressOf, parseId, json, now } from "./http";

const MAX_CHAPTER_BYTES = 256 * 1024;
const MAX_SNAPSHOT_BYTES = 256 * 1024;
const MAX_SNAPSHOT_TOTAL = 1024 * 1024;
const MAX_SNAPSHOTS = 20;
const MAX_BOOK_BYTES = 20 * 1024 * 1024;
const MAX_META_BODY = 64 * 1024;
const MAX_CHAPTER_BODY = 1024 * 1024;
const MAX_SNAPSHOT_BODY = 1024 * 1024;
const MAX_CREATE_BODY = 2 * 1024 * 1024;
// 创建请求保持单事务 batch；50 章足以覆盖正常建书，批量导入走逐章接口。
const MAX_CREATE_CHAPTERS = 50;
const COVER_STYLES = new Set(['ink', 'forest', 'burgundy', 'indigo', 'ochre']);
const CHAPTER_STATUSES = new Set(['draft', 'revising', 'final']);

interface BookMeta {
  title: string;
  subtitle: string;
  author: string;
  genre: string | null;
  description: string;
  coverStyle: string;
  targetWords: number | null;
}

function readBookMeta(body: any): BookMeta {
  if (!body || typeof body !== 'object') throw new HTTPError(400, 'INVALID_BOOK');
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title || title.length > 300) throw new HTTPError(400, 'INVALID_BOOK');
  const subtitle = body.subtitle === undefined ? '' : body.subtitle;
  if (!isText(subtitle, 300)) throw new HTTPError(400, 'INVALID_BOOK');
  const author = body.author === undefined ? '' : body.author;
  if (!isText(author, 200)) throw new HTTPError(400, 'INVALID_BOOK');
  const genre = body.genre === undefined || body.genre === null ? null : body.genre;
  if (genre !== null && !isText(genre, 200)) throw new HTTPError(400, 'INVALID_BOOK');
  const description = body.description === undefined ? '' : body.description;
  if (!isText(description, 10000)) throw new HTTPError(400, 'INVALID_BOOK');
  const coverStyle = body.coverStyle === undefined ? 'ink' : body.coverStyle;
  if (typeof coverStyle !== 'string' || !COVER_STYLES.has(coverStyle)) throw new HTTPError(400, 'INVALID_BOOK');
  const targetWords = body.targetWords === undefined || body.targetWords === null ? null : body.targetWords;
  if (targetWords !== null && (typeof targetWords !== 'number' || !Number.isFinite(targetWords) || targetWords < 1 || targetWords > 100000000)) throw new HTTPError(400, 'INVALID_BOOK');
  return { title, subtitle, author, genre, description, coverStyle, targetWords };
}

function readChapterPatch(body: any) {
  if (!body || typeof body !== 'object') throw new HTTPError(400, 'INVALID_CHAPTER');
  const patch: { title?: string; content?: string; status?: string } = {};
  if (body.title !== undefined) {
    if (!isText(body.title, 300) || !body.title.trim()) throw new HTTPError(400, 'INVALID_CHAPTER');
    patch.title = body.title;
  }
  if (body.content !== undefined) {
    if (typeof body.content !== 'string') throw new HTTPError(400, 'INVALID_CHAPTER');
    if (byteSize(body.content) > MAX_CHAPTER_BYTES) throw new HTTPError(413, 'CHAPTER_TOO_LARGE');
    patch.content = body.content;
  }
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !CHAPTER_STATUSES.has(body.status)) throw new HTTPError(400, 'INVALID_CHAPTER');
    patch.status = body.status;
  }
  if (patch.title === undefined && patch.content === undefined && patch.status === undefined) throw new HTTPError(400, 'INVALID_CHAPTER');
  return patch;
}

function readSnapshot(body: any) {
  if (!body || typeof body !== 'object') throw new HTTPError(400, 'INVALID_SNAPSHOT');
  if (!isText(body.id, 200) || !body.id) throw new HTTPError(400, 'INVALID_SNAPSHOT');
  const label = body.label === undefined ? '' : body.label;
  const note = body.note === undefined ? '' : body.note;
  if (!isText(label, 300) || !isText(note, 1000)) throw new HTTPError(400, 'INVALID_SNAPSHOT');
  if (typeof body.content !== 'string') throw new HTTPError(400, 'INVALID_SNAPSHOT');
  if (byteSize(body.content) > MAX_SNAPSHOT_BYTES) throw new HTTPError(413, 'SNAPSHOT_TOO_LARGE');
  return { id: body.id, label, note, content: body.content };
}


// book_totals 由迁移里的触发器维护，避免每次保存都扫描全书的正文与快照。
// 与章节读取合并进同一个 batch，一次往返拿到所需数据。
const totalsQuery = (db: D1Database, bookId: number) =>
  db.prepare('SELECT bytes FROM book_totals WHERE book_id = ?').bind(bookId);
const totalBytesOf = (result: D1Result<unknown> | undefined) =>
  Number((result?.results?.[0] as { bytes?: number } | undefined)?.bytes ?? 0);

async function getBooks(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(`
    SELECT b.id, b.title, b.subtitle, b.author, b.genre, b.description,
           b.cover_style AS coverStyle, b.target_words AS targetWords, b.position,
           b.revision, b.updated_at AS updatedAt,
           COUNT(c.id) AS chapterCount, COALESCE(SUM(c.word_count), 0) AS wordCount
    FROM books b LEFT JOIN chapters c ON c.book_id = b.id
    GROUP BY b.id
    ORDER BY b.position, b.id
  `).all<any>();
  const books = results.map((row) => {
    const wordCount = Number(row.wordCount);
    return {
      ...row,
      targetWords: row.targetWords === null ? null : Number(row.targetWords),
      chapterCount: Number(row.chapterCount),
      wordCount,
      updatedAt: Number(row.updatedAt),
      progress: progressOf(wordCount, row.targetWords === null ? null : Number(row.targetWords)),
      lastEdited: formatTime(Number(row.updatedAt)).slice(0, 10),
    };
  });
  return json({ books });
}

async function getBook(env: Env, bookId: number): Promise<Response> {
  const db = env.DB;
  const book = await db.prepare(`SELECT id, title, subtitle, author, genre, description,
    cover_style AS coverStyle, target_words AS targetWords, position, revision,
    created_at AS createdAt, updated_at AS updatedAt FROM books WHERE id = ?`).bind(bookId).first<any>();
  if (!book) throw new HTTPError(404, 'NOT_FOUND');
  const [chapterRows, snapshotRows] = await Promise.all([
    db.prepare(`SELECT id, position, title, content, status, word_count AS wordCount, revision, updated_at AS updatedAt
      FROM chapters WHERE book_id = ? ORDER BY position, id`).bind(bookId).all<any>(),
    db.prepare(`SELECT id, chapter_id AS chapterId, label, note, content, created_at AS createdAt
      FROM chapter_snapshots WHERE book_id = ? ORDER BY created_at DESC, rowid DESC`).bind(bookId).all<any>(),
  ]);
  const revisions = new Map<number, any[]>();
  for (const row of snapshotRows.results) {
    const chapterId = Number(row.chapterId);
    const list = revisions.get(chapterId) ?? [];
    list.push({ id: row.id, label: row.label, timestamp: formatTime(Number(row.createdAt)), note: row.note, content: row.content });
    revisions.set(chapterId, list);
  }
  const chapters = chapterRows.results.map((row) => ({
    ...row,
    wordCount: Number(row.wordCount),
    updatedAt: formatTime(Number(row.updatedAt)),
    revisions: revisions.get(Number(row.id)) ?? [],
  }));
  const wordCount = chapters.reduce((sum, chapter) => sum + Number(chapter.wordCount), 0);
  return json({
    ...book,
    updatedAt: Number(book.updatedAt),
    chapterCount: chapters.length,
    wordCount,
    progress: progressOf(wordCount, book.targetWords === null ? null : Number(book.targetWords)),
    lastEdited: formatTime(Number(book.updatedAt)).slice(0, 10),
    chapters,
  });
}

async function createBook(request: Request, env: Env): Promise<Response> {
  const body = await readJSON(request, MAX_CREATE_BODY);
  const meta = readBookMeta(body);
  const chapters = body?.chapters;
  if (!Array.isArray(chapters) || chapters.length < 1 || chapters.length > MAX_CREATE_CHAPTERS) throw new HTTPError(400, 'INVALID_BOOK');
  const seen = new Set<number>();
  let totalBytes = 0;
  const rows = chapters.map((chapter: any) => {
    if (!chapter || typeof chapter !== 'object') throw new HTTPError(400, 'INVALID_CHAPTER');
    const id = chapter.id;
    if (!Number.isSafeInteger(id) || id < 1 || seen.has(id)) throw new HTTPError(400, 'INVALID_CHAPTER');
    seen.add(id);
    if (!isText(chapter.title, 300) || !chapter.title.trim()) throw new HTTPError(400, 'INVALID_CHAPTER');
    if (typeof chapter.content !== 'string') throw new HTTPError(400, 'INVALID_CHAPTER');
    if (byteSize(chapter.content) > MAX_CHAPTER_BYTES) throw new HTTPError(413, 'CHAPTER_TOO_LARGE');
    totalBytes += byteSize(chapter.content);
    const status = chapter.status === undefined ? 'draft' : chapter.status;
    if (typeof status !== 'string' || !CHAPTER_STATUSES.has(status)) throw new HTTPError(400, 'INVALID_CHAPTER');
    return { id, title: chapter.title, content: chapter.content, status, words: countWords(chapter.content) };
  });
  if (totalBytes > MAX_BOOK_BYTES) throw new HTTPError(413, 'BOOK_TOO_LARGE');

  const requestedId = body.id === undefined ? null : body.id;
  if (requestedId !== null && (!Number.isSafeInteger(requestedId) || requestedId < 1)) throw new HTTPError(400, 'INVALID_BOOK');
  if (requestedId !== null) {
    const existing = await env.DB.prepare('SELECT id FROM books WHERE id = ?').bind(requestedId).first();
    if (existing) throw new HTTPError(409, 'CONFLICT');
  }
  const bookId = requestedId ?? Number((await env.DB.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS id FROM books').first<any>()).id);
  const timestamp = now();
  // 新书排在最前，与客户端书架顺序一致。
  const statements = [
    env.DB.prepare('UPDATE books SET position = position + 1'),
    env.DB.prepare(`INSERT INTO books
    (id, title, subtitle, author, genre, description, cover_style, target_words, position, revision, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`)
    .bind(bookId, meta.title, meta.subtitle, meta.author, meta.genre, meta.description, meta.coverStyle, meta.targetWords, timestamp, timestamp),
  ];
  rows.forEach((chapter: any, index: number) => {
    statements.push(env.DB.prepare(`INSERT INTO chapters
      (book_id, id, position, title, content, status, word_count, revision, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`)
      .bind(bookId, chapter.id, index, chapter.title, chapter.content, chapter.status, chapter.words, timestamp));
  });
  await env.DB.batch(statements);
  return json({ id: bookId, revision: 0, position: 0 }, 201);
}

async function updateBook(request: Request, env: Env, bookId: number): Promise<Response> {
  const body = await readJSON(request, MAX_META_BODY);
  const revision = body?.revision;
  if (!Number.isSafeInteger(revision) || revision < 0) throw new HTTPError(400, 'MISSING_REVISION');
  const meta = readBookMeta(body);
  const result = await env.DB.prepare(`UPDATE books SET title = ?, subtitle = ?, author = ?, genre = ?,
    description = ?, cover_style = ?, target_words = ?, revision = revision + 1, updated_at = ?
    WHERE id = ? AND revision = ?`)
    .bind(meta.title, meta.subtitle, meta.author, meta.genre, meta.description, meta.coverStyle, meta.targetWords, now(), bookId, revision).run();
  if (!result.meta.changes) {
    const exists = await env.DB.prepare('SELECT id FROM books WHERE id = ?').bind(bookId).first();
    throw new HTTPError(exists ? 409 : 404, exists ? 'CONFLICT' : 'NOT_FOUND');
  }
  return json({ revision: revision + 1 });
}

async function saveChapter(request: Request, env: Env, bookId: number, chapterId: number): Promise<Response> {
  const body = await readJSON(request, MAX_CHAPTER_BODY);
  const base = body?.revision;
  if (!Number.isSafeInteger(base) || base < 0) throw new HTTPError(400, 'MISSING_REVISION');
  const patch = readChapterPatch(body);
  const db = env.DB;
  // 存在性、当前章节、全书字节数和下一个章节位置互不依赖，合并成一次往返。
  const [bookResult, existingResult, totalsResult, positionResult] = await db.batch([
    db.prepare('SELECT id FROM books WHERE id = ?').bind(bookId),
    db.prepare(`SELECT title, content, status, word_count AS wordCount, revision,
      length(CAST(content AS BLOB)) AS contentBytes FROM chapters WHERE book_id = ? AND id = ?`).bind(bookId, chapterId),
    totalsQuery(db, bookId),
    db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS position FROM chapters WHERE book_id = ?').bind(bookId),
  ]);
  if (!bookResult.results.length) throw new HTTPError(404, 'NOT_FOUND');
  const existing = existingResult.results[0] as any;
  const currentBytes = totalBytesOf(totalsResult);
  const timestamp = now();

  if (existing) {
    if (Number(existing.revision) !== base) throw new HTTPError(409, 'CONFLICT');
    const title = patch.title ?? existing.title;
    const content = patch.content ?? existing.content;
    const status = patch.status ?? existing.status;
    const words = patch.content === undefined ? Number(existing.wordCount) : countWords(content);
    const delta = byteSize(content) - Number(existing.contentBytes);
    if (delta > 0 && currentBytes + delta > MAX_BOOK_BYTES) throw new HTTPError(413, 'BOOK_TOO_LARGE');
    const [updated] = await db.batch([
      db.prepare(`UPDATE chapters SET title = ?, content = ?, status = ?, word_count = ?,
        revision = revision + 1, updated_at = ? WHERE book_id = ? AND id = ? AND revision = ?`)
        .bind(title, content, status, words, timestamp, bookId, chapterId, base),
      db.prepare('UPDATE books SET updated_at = ? WHERE id = ?').bind(timestamp, bookId),
    ]);
    if (!updated.meta.changes) throw new HTTPError(409, 'CONFLICT');
    return json({ revision: base + 1, updatedAt: formatTime(timestamp), wordCount: words });
  }

  if (base !== 0) throw new HTTPError(409, 'CONFLICT');
  const title = patch.title ?? '';
  if (!title.trim()) throw new HTTPError(400, 'INVALID_CHAPTER');
  const content = patch.content ?? '';
  const status = patch.status ?? 'draft';
  const words = countWords(content);
  if (currentBytes + byteSize(content) > MAX_BOOK_BYTES) throw new HTTPError(413, 'BOOK_TOO_LARGE');
  const position = Number((positionResult.results[0] as { position?: number } | undefined)?.position ?? 0);
  try {
    await db.batch([
      db.prepare(`INSERT INTO chapters (book_id, id, position, title, content, status, word_count, revision, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`).bind(bookId, chapterId, position, title, content, status, words, timestamp),
      db.prepare('UPDATE books SET updated_at = ? WHERE id = ?').bind(timestamp, bookId),
    ]);
  } catch {
    throw new HTTPError(409, 'CONFLICT');
  }
  return json({ revision: 0, updatedAt: formatTime(timestamp), wordCount: words });
}

async function addSnapshot(request: Request, env: Env, bookId: number, chapterId: number): Promise<Response> {
  const body = await readJSON(request, MAX_SNAPSHOT_BODY);
  const snapshot = readSnapshot(body);
  const db = env.DB;
  const [chapterResult, totalsResult] = await db.batch([
    db.prepare('SELECT id FROM chapters WHERE book_id = ? AND id = ?').bind(bookId, chapterId),
    totalsQuery(db, bookId),
  ]);
  if (!chapterResult.results.length) throw new HTTPError(404, 'NOT_FOUND');
  if (totalBytesOf(totalsResult) + byteSize(snapshot.content) > MAX_BOOK_BYTES) throw new HTTPError(413, 'BOOK_TOO_LARGE');
  const timestamp = now();
  try {
    await db.batch([
      db.prepare('INSERT INTO chapter_snapshots (id, book_id, chapter_id, label, note, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(snapshot.id, bookId, chapterId, snapshot.label, snapshot.note, snapshot.content, timestamp),
      db.prepare('UPDATE books SET updated_at = ? WHERE id = ?').bind(timestamp, bookId),
    ]);
  } catch {
    throw new HTTPError(409, 'CONFLICT');
  }
  const rows = await db.prepare(`SELECT id, length(CAST(content AS BLOB)) AS size FROM chapter_snapshots
    WHERE book_id = ? AND chapter_id = ? ORDER BY created_at DESC, rowid DESC`).bind(bookId, chapterId).all<any>();
  let keptBytes = 0;
  const remove: string[] = [];
  rows.results.forEach((row, index) => {
    keptBytes += Number(row.size);
    if (index >= MAX_SNAPSHOTS || keptBytes > MAX_SNAPSHOT_TOTAL) remove.push(String(row.id));
  });
  if (remove.length) await db.batch(remove.map((id) => db.prepare('DELETE FROM chapter_snapshots WHERE id = ?').bind(id)));
  return json({ ok: true, pruned: remove });
}

export async function routeBooks(request: Request, env: Env, url: URL): Promise<Response> {
  const segments = url.pathname.slice('/api/'.length).split('/').filter(Boolean);
  if (segments[0] !== 'books') throw new HTTPError(404, 'NOT_FOUND');

  if (segments.length === 1) {
    if (request.method === 'GET') return getBooks(env);
    if (request.method === 'POST') return createBook(request, env);
    throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
  }

  const bookId = parseId(segments[1]);
  if (segments.length === 2) {
    if (request.method === 'GET') return getBook(env, bookId);
    if (request.method === 'PUT') return updateBook(request, env, bookId);
    if (request.method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM chapter_snapshots WHERE book_id = ?').bind(bookId),
        env.DB.prepare('DELETE FROM chapters WHERE book_id = ?').bind(bookId),
        env.DB.prepare('DELETE FROM books WHERE id = ?').bind(bookId),
      ]);
      return json({ ok: true });
    }
    throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
  }

  if (segments[2] !== 'chapters') throw new HTTPError(404, 'NOT_FOUND');
  const chapterId = parseId(segments[3]);
  if (segments.length === 4) {
    if (request.method === 'PUT') return saveChapter(request, env, bookId, chapterId);
    if (request.method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM chapter_snapshots WHERE book_id = ? AND chapter_id = ?').bind(bookId, chapterId),
        env.DB.prepare('DELETE FROM chapters WHERE book_id = ? AND id = ?').bind(bookId, chapterId),
        env.DB.prepare('UPDATE books SET updated_at = ? WHERE id = ?').bind(now(), bookId),
      ]);
      return json({ ok: true });
    }
    throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
  }

  if (segments.length === 5 && segments[4] === 'snapshots') {
    if (request.method === 'POST') return addSnapshot(request, env, bookId, chapterId);
    throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
  }
  throw new HTTPError(404, 'NOT_FOUND');
}
