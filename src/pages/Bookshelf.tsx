import { t, useI18n } from "@/lib/i18n";
import { readPreference, writePreference } from "@/lib/workspace-preferences";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BookCoverThumb } from "@/components/BookCoverThumb";
import { CreateBookDialog } from "@/components/CreateBookDialog";
import { type Book } from "@/data/demo";
import {
  bookChapterCount,
  bookWordCount,
  estimateReadingMinutes,
  loadBooks,
} from "@/lib/storage";
import {
  BookOpen,
  Clock,
  Feather,
  FileText,
  LayoutGrid,
  List,
  PenLine,
  Plus,
  Search,
} from "lucide-react";

const parseProgress = (progress: string): number => {
  const n = parseInt(progress.replace("%", ""), 10);
  return Number.isNaN(n) ? 0 : Math.min(100, Math.max(0, n));
};

export const Bookshelf = () => {
  useI18n();
  const navigate = useNavigate();
  const [books, setBooks] = useState<Book[]>(() => loadBooks());
  const [query, setQuery] = useState("");
  const [activeGenre, setActiveGenre] = useState<string>("__all__");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [view, setView] = useState(() => readPreference<'cards' | 'list'>(
    'cf-inkwell:bookshelf-view:v1', 'cards', (value): value is 'cards' | 'list' => value === 'cards' || value === 'list'
  ));
  const changeView = (next: 'cards' | 'list') => {
    setView(next); writePreference('cf-inkwell:bookshelf-view:v1', next);
  };

  const genres = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.genre) set.add(b.genre);
    });
    return ["__all__", ...Array.from(set)];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((book) => {
      const matchGenre = activeGenre === "__all__" || book.genre === activeGenre;
      const matchQuery =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.description.toLowerCase().includes(q);
      return matchGenre && matchQuery;
    });
  }, [books, query, activeGenre]);

  const totalWords = useMemo(
    () => books.reduce((sum, b) => sum + bookWordCount(b), 0),
    [books]
  );

  const totalChapters = useMemo(
    () => books.reduce((sum, b) => sum + bookChapterCount(b), 0),
    [books]
  );

  const featuredBook = books[0];

  const handleCreated = (bookId: number) => {
    setBooks(loadBooks());
    setShowCreateModal(false);
    navigate(`/editor/${bookId}`);
  };

  return (
    <div className="min-h-[calc(100dvh-64px)]">
      <div className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 md:space-y-9 md:py-10">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-2">
            <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--mac-accent-text)]">
              <Feather aria-hidden="true" className="h-3.5 w-3.5" />
              {t("Personal Literary Desk")}
            </p>
            <h1 className="text-[34px] font-bold leading-[1.05] tracking-[-0.035em] text-[var(--mac-text)]">
              {t("私人书架与手稿集")}
            </h1>
            <p className="max-w-2xl text-[14px] leading-relaxed text-[var(--mac-text-secondary)]">
              {t("安静落笔，即时成书。在纸墨之间打磨每一个章节，并随时以手工翻页的方式审阅你的作品。")}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
            <Button size="lg" onClick={() => setShowCreateModal(true)} className="w-full sm:w-auto">
              <Plus aria-hidden="true" className="h-4 w-4" />
              {t("新建作品")}
            </Button>
            <dl className="grid w-full grid-cols-3 divide-x divide-[var(--mac-border-soft)] overflow-hidden rounded-[12px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] px-1 py-2.5 shadow-[var(--mac-shadow-panel)] sm:min-w-[380px]">
              <div className="px-3 text-center">
                <dt className="text-[11px] text-[var(--mac-text-secondary)]">{t("在写作品")}</dt>
                <dd className="mt-1 text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--mac-text)]">{books.length} <span className="text-[11px] font-normal text-[var(--mac-text-secondary)]">{t("部")}</span></dd>
              </div>
              <div className="px-3 text-center">
                <dt className="text-[11px] text-[var(--mac-text-secondary)]">{t("累计章节")}</dt>
                <dd className="mt-1 text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--mac-text)]">{totalChapters} <span className="text-[11px] font-normal text-[var(--mac-text-secondary)]">{t("章")}</span></dd>
              </div>
              <div className="px-3 text-center">
                <dt className="text-[11px] text-[var(--mac-text-secondary)]">{t("书房字数")}</dt>
                <dd className="mt-1 text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--mac-text)]">{totalWords.toLocaleString()}</dd>
              </div>
            </dl>
          </div>
        </header>

        {featuredBook && (
          <section data-featured-book aria-labelledby="featured-book-title" className="overflow-hidden rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] shadow-[var(--mac-shadow-panel)]">
            <div className="grid gap-5 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-6 sm:p-6 md:gap-8 md:p-7">
              <button
                type="button"
                aria-label={t("纸书阅读") + "：" + featuredBook.title}
                onClick={() => navigate("/read/" + featuredBook.id)}
                className="group mx-auto rounded-[10px] focus-visible:outline-none sm:mx-0"
              >
                <BookCoverThumb book={featuredBook} size="featured" />
              </button>

              <div className="flex min-w-0 flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[var(--mac-text-secondary)]">
                    <span className="inline-flex min-h-6 items-center gap-1.5 rounded-[6px] bg-[var(--mac-accent-soft)] px-2 font-semibold text-[var(--mac-accent-text)]">
                      <Feather aria-hidden="true" className="h-3 w-3" />
                      {t("最近伏案写作")}
                    </span>
                    <span>{t("book.updated", { date: featuredBook.lastEdited })}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t("book.chapterCount", { count: bookChapterCount(featuredBook) })}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t("book.approxChars", { count: bookWordCount(featuredBook).toLocaleString() })}</span>
                  </div>

                  <div>
                    <h2 id="featured-book-title" className="break-words font-serif text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[var(--mac-text)] sm:text-[28px]">
                      {featuredBook.title}
                    </h2>
                    {featuredBook.subtitle && <p className="mt-1 font-serif text-[15px] text-[var(--mac-text-secondary)]">{featuredBook.subtitle}</p>}
                  </div>
                  <p className="max-w-3xl text-[14px] leading-relaxed text-[var(--mac-text-secondary)]">
                    {featuredBook.description}
                  </p>
                </div>

                <div className="flex flex-col gap-4 pt-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="w-full max-w-sm space-y-2">
                    <div className="flex justify-between text-[12px] text-[var(--mac-text-secondary)]">
                      <span>{t("创作进度")}</span>
                      <span className="font-medium tabular-nums text-[var(--mac-text)]">{featuredBook.progress}</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={t("创作进度")}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={parseProgress(featuredBook.progress)}
                      className="h-1.5 overflow-hidden rounded-full bg-[var(--mac-row-hover)]"
                    >
                      <div className="h-full rounded-full bg-[var(--mac-accent)] transition-[width] duration-300" style={{ width: String(parseProgress(featuredBook.progress)) + "%" }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:flex">
                    <Button onClick={() => navigate("/editor/" + featuredBook.id)}>
                      <PenLine aria-hidden="true" />
                      {t("继续写作")}
                    </Button>
                    <Button variant="outline" onClick={() => navigate("/read/" + featuredBook.id)}>
                      <BookOpen aria-hidden="true" />
                      {t("翻书审阅")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <section aria-labelledby="shelf-heading" className="space-y-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="shelf-heading" className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--mac-text)]">{t("全部作品")}</h2>
                <p className="mt-0.5 text-[12px] text-[var(--mac-text-secondary)]">{t("shelf.resultCount", { count: filteredBooks.length })}</p>
              </div>
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                <label className="sr-only" htmlFor="book-search">{t("检索书名、作者或简介…")}</label>
                <div className="relative min-w-0 flex-1 sm:w-64">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--mac-text-tertiary)]" />
                  <input
                    id="book-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("检索书名、作者或简介…")}
                    className="h-8 w-full rounded-[7px] border border-[var(--mac-control-border)] bg-[var(--mac-control-bg)] pl-8 pr-3 text-[13px] text-[var(--mac-text)] shadow-[var(--mac-control-shadow)] outline-none placeholder:text-[var(--mac-text-tertiary)] focus-visible:border-[var(--mac-accent)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--mac-accent)_30%,transparent)]"
                  />
                </div>
                <div role="group" aria-label={t("shelf.view")} className="mac-segmented shrink-0">
                  <button
                    type="button"
                    aria-label={t("shelf.cards")}
                    title={t("shelf.cards")}
                    aria-pressed={view === "cards"}
                    onClick={() => changeView("cards")}
                    className={`inline-flex h-7 w-7 items-center justify-center transition-colors ${view === "cards" ? "bg-[var(--mac-panel)] text-[var(--mac-text)] shadow-[0_1px_2px_rgba(24,24,28,0.12)]" : "text-[var(--mac-text-secondary)] hover:text-[var(--mac-text)]"}`}
                  >
                    <LayoutGrid aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={t("shelf.list")}
                    title={t("shelf.list")}
                    aria-pressed={view === "list"}
                    onClick={() => changeView("list")}
                    className={`inline-flex h-7 w-7 items-center justify-center transition-colors ${view === "list" ? "bg-[var(--mac-panel)] text-[var(--mac-text)] shadow-[0_1px_2px_rgba(24,24,28,0.12)]" : "text-[var(--mac-text-secondary)] hover:text-[var(--mac-text)]"}`}
                  >
                    <List aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {genres.map((genre) => {
                const active = genre === activeGenre;
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveGenre(genre)}
                    className={`min-h-8 shrink-0 rounded-[7px] px-3 text-[12px] font-[590] transition-colors ${
                      active
                        ? "bg-[var(--mac-accent)] text-[var(--mac-on-accent)] shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
                        : "text-[var(--mac-text-secondary)] hover:bg-[var(--mac-row-hover)] hover:text-[var(--mac-text)]"
                    }`}
                  >
                    {genre === "__all__" ? t("全部") : genre}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredBooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] px-6 py-16 text-center shadow-[var(--mac-shadow-panel)]">
              <BookOpen aria-hidden="true" className="h-7 w-7 text-[var(--mac-text-tertiary)]" />
              <p className="mt-4 font-serif text-[16px] text-[var(--mac-text)]">{t("书架上没有找到匹配的手稿")}</p>
              <p className="mt-1 text-[13px] text-[var(--mac-text-secondary)]">{t("尝试更换关键词，或直接新建一部作品开始创作。")}</p>
            </div>
          ) : view === "list" ? (
            <div data-bookshelf-view="list" className="overflow-hidden rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] shadow-[var(--mac-shadow-panel)]">
              {filteredBooks.map((book) => (
                <article key={book.id} className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3 border-b border-[var(--mac-border-soft)] px-4 py-3 last:border-b-0 hover:bg-[var(--mac-row-hover)] sm:px-5">
                  <div className="min-w-0 flex-1 basis-48">
                    <h3 className="truncate font-serif text-[15px] font-semibold text-[var(--mac-text)]" title={book.title}>{book.title}</h3>
                    <p className="mt-0.5 truncate text-[12px] text-[var(--mac-text-secondary)]" title={book.author}>{book.author} · {t("book.updated", { date: book.lastEdited })}</p>
                    <p className="mt-0.5 truncate text-[12px] text-[var(--mac-text-secondary)]" title={book.description}>{book.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--mac-text-secondary)]">
                    <span>{t("book.stats", { chapters: bookChapterCount(book), characters: bookWordCount(book).toLocaleString() })}</span>
                    <span className="rounded-[5px] bg-[var(--mac-accent-soft)] px-2 py-0.5 font-semibold text-[var(--mac-accent-text)]">{book.progress}</span>
                  </div>
                  <div className="flex w-full shrink-0 gap-2 sm:w-auto">
                    <Button size="sm" className="flex-1 sm:flex-none" onClick={() => navigate("/editor/" + book.id)}><PenLine aria-hidden="true" />{t("进入写作")}</Button>
                    <Button size="sm" variant="outline" className="flex-1 sm:flex-none" onClick={() => navigate("/read/" + book.id)}><BookOpen aria-hidden="true" />{t("纸书阅读")}</Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div data-bookshelf-view="cards" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredBooks.map((book) => {
                const words = bookWordCount(book);
                const mins = estimateReadingMinutes(words);
                const pct = parseProgress(book.progress);

                return (
                  <article
                    key={book.id}
                    className="group flex min-w-0 flex-col gap-4 rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] p-4 shadow-[var(--mac-shadow-panel)] transition-shadow hover:shadow-[var(--mac-shadow-popover)] sm:flex-row sm:gap-5 sm:p-5"
                  >
                    <button
                      type="button"
                      aria-label={t("纸书阅读") + "：" + book.title}
                      onClick={() => navigate("/read/" + book.id)}
                      className="group/cover mx-auto rounded-[10px] focus-visible:outline-none sm:mx-0"
                    >
                      <BookCoverThumb book={book} size="compact" />
                    </button>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate font-serif text-[16px] font-semibold text-[var(--mac-text)]">{book.title}</h3>
                            <p className="mt-0.5 text-[12px] text-[var(--mac-text-secondary)]">{book.author} · {t("book.updated", { date: book.lastEdited })}</p>
                          </div>
                          <span className="shrink-0 rounded-[5px] bg-[var(--mac-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--mac-accent-text)]">{book.progress}</span>
                        </div>
                        <p className="line-clamp-2 text-[13px] leading-relaxed text-[var(--mac-text-secondary)]">{book.description}</p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--mac-text-tertiary)]">
                          <span className="inline-flex items-center gap-1.5"><FileText aria-hidden="true" className="h-3.5 w-3.5" />{t("book.stats", { chapters: bookChapterCount(book), characters: words.toLocaleString() })}</span>
                          <span className="inline-flex items-center gap-1.5"><Clock aria-hidden="true" className="h-3.5 w-3.5" />{t("book.readingTime", { minutes: mins })}</span>
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-[var(--mac-border-soft)] pt-3">
                        <div role="progressbar" aria-label={t("创作进度") + "：" + book.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-1 overflow-hidden rounded-full bg-[var(--mac-row-hover)]">
                          <div className="h-full rounded-full bg-[var(--mac-accent)]" style={{ width: String(pct) + "%" }} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Button size="sm" onClick={() => navigate("/editor/" + book.id)}><PenLine aria-hidden="true" />{t("进入写作")}</Button>
                          <Button size="sm" variant="outline" onClick={() => navigate("/read/" + book.id)}><BookOpen aria-hidden="true" />{t("纸书阅读")}</Button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {showCreateModal && (
        <CreateBookDialog onClose={() => setShowCreateModal(false)} onCreated={handleCreated} />
      )}
    </div>
  );
};
