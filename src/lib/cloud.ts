import { getLocale } from './i18n';
import { errorMessage, isErrorCode, type ErrorCode } from '../../shared/errors';
import type { Book, Chapter } from '@/data/demo';

export class ApiError extends Error {
  constructor(public code: ErrorCode, public status = 0) { super(code); }
}
export function errorText(error: Error | null): string {
  return error ? errorMessage(error instanceof ApiError ? error.code : 'UNAVAILABLE', getLocale()) : '';
}

// Vite 开发模式保留本地书房；所有生产构建默认强制走登录和云端 API。
// 构建时设置 VITE_STORAGE_MODE=local 可生成保持本地书房的静态预览包。
export const cloudMode = import.meta.env.VITE_STORAGE_MODE
  ? import.meta.env.VITE_STORAGE_MODE === 'cloud'
  : import.meta.env.PROD;

// 云端模式下前端仍以整本书的内存模型工作，同步层把改动折算成按书 / 按章的
// 增量请求。每条操作成功后才推进「已同步」状态，网络失败后重试只补发剩余差异，
// 不再整库重传。每个书和章节各自使用服务器下发的 revision 做乐观锁。
let books: Book[] = [];
let synced: Book[] = [];
const bookRevisions = new Map<number, number>();
const chapterRevisions = new Map<string, number>();
const chapterKey = (bookId: number, chapterId: number) => `${bookId}:${chapterId}`;

// 登录后只同步书目元数据；正文在打开编辑器/阅读器时才按需拉取。
// loadedBooks 里的书才参与保存差异计算，占位书不会触发误删。
const loadedBooks = new Set<number>();
const pendingLoads = new Map<number, Promise<Book | undefined>>();
let generation = 0;

let dirty = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight: Promise<void> | undefined;
let snapshot = { state: 'saved' as 'saved' | 'saving' | 'error', error: null as Error | null };
const listeners = new Set<() => void>();
// 状态没有变化时不通知订阅者，避免每次按键都触发一次全局重渲染。
const emit = (state: typeof snapshot.state, error: Error | null = null) => {
  if (snapshot.state === state && snapshot.error === error) return;
  snapshot = { state, error };
  listeners.forEach(fn => fn());
};
export const subscribeCloud = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const cloudSnapshot = () => snapshot;
export const cloudBooks = () => books;
export const hasPendingCloud = () => dirty || Boolean(inFlight);

export async function api(path: string, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, { ...init, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'Accept-Language': getLocale(), ...init.headers } });
  } catch { throw new ApiError('NETWORK'); }
  const data = await response.json().catch(() => { throw new ApiError('UNAVAILABLE', response.status); });
  if (!response.ok) throw new ApiError(isErrorCode(data.code) ? data.code : 'UNAVAILABLE', response.status);
  return data;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function normalizeBook(raw: any): Book {
  const chapters = Array.isArray(raw?.chapters) ? raw.chapters : [];
  return {
    ...raw,
    subtitle: raw?.subtitle ?? '',
    author: raw?.author ?? '',
    genre: raw?.genre ?? undefined,
    description: raw?.description ?? '',
    progress: raw?.progress ?? '1%',
    lastEdited: raw?.lastEdited ?? '',
    wordCount: Number(raw?.wordCount ?? 0),
    chapterCount: Number(raw?.chapterCount ?? chapters.length),
    chapters: chapters.map((chapter: any) => ({
      ...chapter,
      status: chapter?.status ?? 'draft',
      revisions: Array.isArray(chapter?.revisions) ? chapter.revisions : [],
    })),
  } as Book;
}

function rememberServerBook(book: Book) {
  bookRevisions.set(book.id, book.revision ?? 0);
  for (const chapter of book.chapters) chapterRevisions.set(chapterKey(book.id, chapter.id), chapter.revision ?? 0);
}

async function fetchBook(id: number): Promise<Book | null> {
  try {
    return normalizeBook(await api(`books/${id}`));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

function summaryToBook(raw: any): Book {
  return {
    ...raw,
    subtitle: raw?.subtitle ?? '',
    author: raw?.author ?? '',
    genre: raw?.genre ?? undefined,
    description: raw?.description ?? '',
    progress: raw?.progress ?? '1%',
    lastEdited: raw?.lastEdited ?? '',
    wordCount: Number(raw?.wordCount ?? 0),
    chapterCount: Number(raw?.chapterCount ?? 0),
    chapters: [],
  } as Book;
}

export async function loadCloudLibrary() {
  const data = await api('books');
  const list: any[] = Array.isArray(data?.books) ? data.books : [];
  generation += 1;
  pendingLoads.clear();
  books = list.map(summaryToBook);
  synced = clone(books);
  loadedBooks.clear();
  bookRevisions.clear();
  chapterRevisions.clear();
  books.forEach(rememberServerBook);
  dirty = false;
  emit('saved');
}

export const isBookLoaded = (id: number) => loadedBooks.has(id);

export function ensureBookLoaded(id: number): Promise<Book | undefined> {
  if (loadedBooks.has(id)) return Promise.resolve(books.find((book) => book.id === id));
  const pending = pendingLoads.get(id);
  if (pending) return pending;
  const startedAt = generation;
  const load = (async () => {
    try {
      const loaded = await fetchBook(id);
      if (!loaded || startedAt !== generation) return undefined;
      loadedBooks.add(id);
      rememberServerBook(loaded);
      const index = books.findIndex((book) => book.id === id);
      books = index >= 0 ? books.map((book, position) => (position === index ? loaded : book)) : [...books, loaded];
      const syncedIndex = synced.findIndex((book) => book.id === id);
      synced = syncedIndex >= 0 ? synced.map((book, position) => (position === syncedIndex ? clone(loaded) : book)) : [...synced, clone(loaded)];
      return loaded;
    } finally {
      pendingLoads.delete(id);
    }
  })();
  pendingLoads.set(id, load);
  return load;
}

export async function ensureAllBooksLoaded() {
  await Promise.all(books.map((book) => ensureBookLoaded(book.id).catch(() => undefined)));
}

export function saveCloudLibrary(next: Book[]) {
  const known = new Set(books.map((book) => book.id));
  for (const book of next) if (!known.has(book.id)) loadedBooks.add(book.id);
  books = next;
  dirty = true;
  emit('saving');
  clearTimeout(timer);
  timer = setTimeout(() => { void flushCloud(); }, 650);
}

const metaOf = (book: Book) => ({
  title: book.title,
  subtitle: book.subtitle ?? '',
  author: book.author ?? '',
  genre: book.genre ?? null,
  description: book.description ?? '',
  coverStyle: book.coverStyle ?? 'ink',
  targetWords: book.targetWords ?? null,
});

const chapterChanged = (known: Chapter, chapter: Chapter) =>
  (known.title ?? '') !== (chapter.title ?? '') ||
  (known.content ?? '') !== (chapter.content ?? '') ||
  (known.status ?? 'draft') !== (chapter.status ?? 'draft');

function chapterPatch(known: Chapter, chapter: Chapter) {
  const patch: { title?: string; content?: string; status?: string } = {};
  if ((known.title ?? '') !== (chapter.title ?? '')) patch.title = chapter.title;
  if ((known.content ?? '') !== (chapter.content ?? '')) patch.content = chapter.content;
  if ((known.status ?? 'draft') !== (chapter.status ?? 'draft')) patch.status = chapter.status ?? 'draft';
  return patch;
}

// 找出并应用第一处差异；返回 false 表示与服务器已一致。
async function syncNext(): Promise<boolean> {
  const liveIds = new Set(books.map((book) => book.id));
  const removed = synced.find((book) => !liveIds.has(book.id));
  if (removed) {
    await api(`books/${removed.id}`, { method: 'DELETE' });
    synced = synced.filter((book) => book.id !== removed.id);
    bookRevisions.delete(removed.id);
    for (const key of [...chapterRevisions.keys()]) if (key.startsWith(`${removed.id}:`)) chapterRevisions.delete(key);
    return true;
  }

  for (const book of books) {
    if (!loadedBooks.has(book.id)) continue;
    const known = synced.find((entry) => entry.id === book.id);
    if (!known) {
      // 先定格发送内容，请求期间的新输入留给下一轮增量同步。
      const sentBook = clone(book);
      const body = {
        id: sentBook.id,
        ...metaOf(sentBook),
        chapters: sentBook.chapters.map((chapter) => ({ id: chapter.id, title: chapter.title, content: chapter.content, status: chapter.status ?? 'draft' })),
      };
      try {
        const data = await api('books', { method: 'POST', body: JSON.stringify(body) });
        bookRevisions.set(sentBook.id, Number(data?.revision ?? 0));
        for (const chapter of sentBook.chapters) chapterRevisions.set(chapterKey(sentBook.id, chapter.id), 0);
        loadedBooks.add(sentBook.id);
        synced.push(sentBook);
      } catch (error) {
        // 上一次创建可能已成功但响应丢失：采纳服务器现状，下一轮按差异继续补更新。
        if (!(error instanceof ApiError && error.code === 'CONFLICT')) throw error;
        const existing = await fetchBook(book.id);
        if (!existing) throw error;
        rememberServerBook(existing);
        loadedBooks.add(existing.id);
        synced.push(clone(existing));
      }
      return true;
    }

    const meta = metaOf(book);
    if (JSON.stringify(meta) !== JSON.stringify(metaOf(known))) {
      const base = bookRevisions.get(book.id) ?? 0;
      const data = await api(`books/${book.id}`, { method: 'PUT', body: JSON.stringify({ revision: base, ...meta }) });
      bookRevisions.set(book.id, Number(data?.revision ?? base + 1));
      Object.assign(known, meta);
      return true;
    }

    const liveChapters = new Set(book.chapters.map((chapter) => chapter.id));
    const removedChapter = known.chapters.find((chapter) => !liveChapters.has(chapter.id));
    if (removedChapter) {
      await api(`books/${book.id}/chapters/${removedChapter.id}`, { method: 'DELETE' });
      known.chapters = known.chapters.filter((chapter) => chapter.id !== removedChapter.id);
      chapterRevisions.delete(chapterKey(book.id, removedChapter.id));
      return true;
    }

    for (const chapter of book.chapters) {
      const knownChapter = known.chapters.find((entry) => entry.id === chapter.id);
      if (!knownChapter) {
        const sentChapter = clone(chapter);
        const data = await api(`books/${book.id}/chapters/${chapter.id}`, {
          method: 'PUT',
          body: JSON.stringify({ revision: 0, title: sentChapter.title, content: sentChapter.content, status: sentChapter.status ?? 'draft' }),
        });
        chapterRevisions.set(chapterKey(book.id, sentChapter.id), Number(data?.revision ?? 0));
        known.chapters.push({ ...sentChapter, updatedAt: data?.updatedAt ?? sentChapter.updatedAt });
        return true;
      }
      if (chapterChanged(knownChapter, chapter)) {
        const base = chapterRevisions.get(chapterKey(book.id, chapter.id)) ?? 0;
        const patch = chapterPatch(knownChapter, chapter);
        const data = await api(`books/${book.id}/chapters/${chapter.id}`, { method: 'PUT', body: JSON.stringify({ revision: base, ...patch }) });
        chapterRevisions.set(chapterKey(book.id, chapter.id), Number(data?.revision ?? base + 1));
        Object.assign(knownChapter, patch, { updatedAt: data?.updatedAt ?? chapter.updatedAt });
        return true;
      }
      const knownSnapshots = new Set((knownChapter.revisions ?? []).map((snap) => snap.id));
      const addedSnapshot = (chapter.revisions ?? []).find((snap) => !knownSnapshots.has(snap.id));
      if (addedSnapshot) {
        try {
          await api(`books/${book.id}/chapters/${chapter.id}/snapshots`, {
            method: 'POST',
            body: JSON.stringify({ id: addedSnapshot.id, label: addedSnapshot.label, note: addedSnapshot.note, content: addedSnapshot.content }),
          });
        } catch (error) {
          // 同一快照重试时服务端返回 409，视为已保存。
          if (!(error instanceof ApiError && error.code === 'CONFLICT')) throw error;
        }
        knownChapter.revisions = [clone(addedSnapshot), ...(knownChapter.revisions ?? [])].slice(0, 20);
        return true;
      }
    }
  }
  return false;
}

export async function flushCloud(): Promise<void> {
  clearTimeout(timer);
  if (inFlight) return inFlight;
  if (!dirty) return;
  inFlight = (async () => {
    while (dirty) {
      dirty = false;
      emit('saving');
      try {
        while (await syncNext()) { /* 逐条推进，直到与服务器一致 */ }
        synced = clone(books);
      } catch (error) {
        dirty = true;
        emit('error', error instanceof Error ? error : new ApiError('SAVE_FAILED'));
        return;
      }
    }
    emit('saved');
  })();
  try { await inFlight; } finally { inFlight = undefined; }
}

export async function exportDrafts() {
  await ensureAllBooksLoaded();
  const incomplete = books.some((book) => !loadedBooks.has(book.id));
  const payload = { app: 'CF-Inkwell', exportedAt: new Date().toISOString(), incomplete, books };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `cf-inkwell-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  URL.revokeObjectURL(url);
}
export function clearCloudLibrary() {
  clearTimeout(timer);
  generation += 1;
  pendingLoads.clear();
  books = [];
  synced = [];
  loadedBooks.clear();
  bookRevisions.clear();
  chapterRevisions.clear();
  dirty = false;
  emit('saved');
}
