import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { t, useI18n, type MessageKey } from "@/lib/i18n";
import { cloudMode, cloudSnapshot, ensureBookLoaded, isBookLoaded, subscribeCloud } from "@/lib/cloud";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ResizeHandle } from "@/components/ResizeHandle";
import { InsertMenu } from "@/components/InsertMenu";
import { useEditorLayout } from "@/lib/editor-layout";
import { HistoryPanel } from "@/components/HistoryPanel";
import { EditorPreview } from "@/components/EditorPreview";
import { ChapterStatus, type Book } from "@/data/demo";
import { useIsMobile } from "@/lib/hooks";
import {
  addChapterToBook,
  chapterWordCount,
  estimateReadingMinutes,
  getBookById,
  saveChapterSnapshot,
  updateChapterContent,
} from "@/lib/storage";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  History,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
} from "lucide-react";

interface EditorProps {
  dark: boolean;
}

const STATUS_META: Record<ChapterStatus, { label: string; dot: string }> = {
  draft: { label: "初稿", dot: "bg-amber-500/80" },
  revising: { label: "润色中", dot: "bg-sky-500/80" },
  final: { label: "已定稿", dot: "bg-emerald-500/80" },
};

export const Editor = ({ dark }: EditorProps) => {
  useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedChapterId = Number(searchParams.get("chapter"));
  const isMobile = useIsMobile();
  const cloudSave = useSyncExternalStore(subscribeCloud, cloudSnapshot);

  const bookId = Number(id);
  const needsCloudLoad = cloudMode && !isBookLoaded(bookId);
  const [book, setBook] = useState<Book | undefined>(() => (needsCloudLoad ? undefined : getBookById(bookId)));
  const [bookPending, setBookPending] = useState(needsCloudLoad);
  const [selectedChapterId, setSelectedChapterId] = useState<number>(
    () => book?.chapters.find((ch) => ch.id === requestedChapterId)?.id ?? book?.chapters[0]?.id ?? 1
  );
  const [showSidebar, setShowSidebar] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);

  const layout = useEditorLayout(showSidebar, showPreview, previewExpanded, isMobile);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 路由变化时加载书目；云端模式下未打开过的书先按需拉取正文。
  useEffect(() => {
    let active = true;
    const apply = () => {
      if (!active) return;
      const loaded = getBookById(bookId);
      setBook(loaded);
      if (loaded?.chapters[0]) {
        setSelectedChapterId(loaded.chapters.find((ch) => ch.id === requestedChapterId)?.id ?? loaded.chapters[0].id);
      }
    };
    if (cloudMode && !isBookLoaded(bookId)) {
      setBookPending(true);
      void ensureBookLoaded(bookId).then(apply).finally(() => { if (active) setBookPending(false); });
    } else {
      setBookPending(false);
      apply();
    }
    return () => { active = false; };
  }, [bookId, requestedChapterId]);

  const currentChapter = useMemo(() => {
    if (!book) return undefined;
    return book.chapters.find((c) => c.id === selectedChapterId) || book.chapters[0];
  }, [book, selectedChapterId]);

  const chapterTitle = currentChapter?.title ?? "";
  const content = currentChapter?.content ?? "";

  // 同步保存每次输入，让切章、返回书架和刷新都能读到最新稿件。
  const updateDraft = (patch: { title?: string; content?: string }) => {
    if (!book || !currentChapter) return;
    const updated = updateChapterContent(book.id, currentChapter.id, patch);
    if (updated) setBook(updated);
  };

  useEffect(() => {
    if (!previewExpanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewExpanded(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [previewExpanded]);

  // 切换专注模式时同时收起/展开辅助面板
  const handleToggleFocus = () => {
    setFocusMode((prev) => {
      const next = !prev;
      if (next) {
        setShowSidebar(false);
        setShowPreview(false);
      } else {
        setShowSidebar(true);
        setShowPreview(true);
      }
      return next;
    });
  };

  // 插入文学快捷符号/分隔符
  const insertSnippet = (before: string, after = "") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end);
    const nextText = content.slice(0, start) + before + selected + after + content.slice(end);
    updateDraft({ content: nextText });
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleAddChapter = () => {
    if (!book) return;
    const res = addChapterToBook(book.id);
    if (!res) return;
    setBook(res.book);
    setSelectedChapterId(res.chapter.id);
  };

  const handleCycleStatus = (chapterId: number, current?: ChapterStatus) => {
    if (!book) return;
    const order: ChapterStatus[] = ["draft", "revising", "final"];
    const nextStatus = order[(order.indexOf(current || "draft") + 1) % order.length];
    const updated = updateChapterContent(book.id, chapterId, { status: nextStatus });
    if (updated) setBook(updated);
  };

  const handleCreateSnapshot = () => {
    if (!book || !currentChapter) return;
    const updated = saveChapterSnapshot(book.id, currentChapter.id, content, t("手动留存修订快照"));
    if (updated) setBook(updated);
  };

  const handleRestoreSnapshot = (restoredText: string) => {
    if (!book || !currentChapter) return;
    saveChapterSnapshot(book.id, currentChapter.id, content, t("恢复版本前自动备份"));
    const updated = updateChapterContent(book.id, currentChapter.id, { content: restoredText });
    if (updated) setBook(updated);
  };

  if (!book || !currentChapter) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <p className="font-serif text-lg">{t(bookPending ? "正在加载稿件…" : "未找到对应作品")}</p>
        <Button onClick={() => navigate("/")}>{t("返回书架")}</Button>
      </div>
    );
  }

  const chapterWords = currentChapter ? chapterWordCount(currentChapter) : 0;
  const readingMins = estimateReadingMinutes(chapterWords);

  if (isMobile) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-[var(--mac-canvas)] text-[var(--mac-text)]">
        <header className="sticky top-0 z-30 border-b border-[var(--mac-border-soft)] bg-[var(--mac-window)]">
          <div className="flex min-h-14 items-center gap-2 px-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} aria-label={t("返回书架")}>
              <ArrowLeft aria-hidden="true" />
            </Button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-muted-foreground">{book.title}</p>
              <label htmlFor="mobile-chapter" className="sr-only">{t("editor.chapterCount", { count: book.chapters.length })}</label>
              <select
                id="mobile-chapter"
                value={currentChapter.id}
                onChange={(event) => setSelectedChapterId(Number(event.target.value))}
                className="min-h-8 max-w-full bg-transparent py-0 text-sm font-semibold text-foreground outline-none"
              >
                {book.chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
              </select>
            </div>
            <ThemeToggle />
            <LanguageSwitch />
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-1">
            <div className="flex items-center gap-1">
              <InsertMenu onInsert={insertSnippet} />
              <Button variant="ghost" size="icon" onClick={() => setShowHistory(true)} aria-label={t("版本历史")} title={t("版本历史")}>
                <History aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="icon" onClick={handleAddChapter} aria-label={t("新章")} title={t("新章")}>
                <Plus aria-hidden="true" />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate(`/read/${book.id}?chapter=${currentChapter.id}`)}>
              <BookOpen aria-hidden="true" />
              {t("翻书阅读")}
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 pb-4 pt-5 sm:px-6">
          <div className="mx-auto flex min-h-full max-w-2xl flex-col">
            <label htmlFor="mobile-chapter-title" className="mb-2 text-sm font-medium text-muted-foreground">{t("章节标题")}</label>
            <input
              id="mobile-chapter-title"
              type="text"
              value={chapterTitle}
              onChange={(event) => updateDraft({ title: event.target.value })}
              placeholder={t("输入章节标题…")}
              className="mb-4 h-11 rounded-[8px] border border-[var(--mac-control-border)] bg-[var(--mac-control-bg)] px-3 font-serif text-[18px] font-semibold text-[var(--mac-text)] shadow-[var(--mac-control-shadow)] outline-none focus-visible:border-[var(--mac-accent)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--mac-accent)_30%,transparent)]"
            />
            <label htmlFor="mobile-chapter-body" className="sr-only">{t("章节正文")}</label>
            <textarea
              id="mobile-chapter-body"
              ref={textareaRef}
              value={content}
              onChange={(event) => updateDraft({ content: event.target.value })}
              placeholder={t("在此落笔……段与段之间空一行（双回车），右侧成书排版将自动为你首行缩进并分页。")}
              className="min-h-[62dvh] w-full flex-1 resize-y bg-transparent px-1 py-3 font-serif text-base leading-[1.9] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0"
            />
          </div>
        </main>

        <footer className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--mac-border-soft)] bg-[var(--mac-window)] px-4 py-2.5 text-sm text-muted-foreground">
          <span>{t("editor.chapterChars", { count: chapterWords.toLocaleString() })} · {t("editor.readingTime", { minutes: readingMins })}</span>
          <span className="inline-flex items-center gap-1.5 text-[var(--mac-green)]" role="status">
            <Check aria-hidden="true" className="h-4 w-4" />
            {cloudMode ? (cloudSave.state === "saved" ? t("已保存到云端") : cloudSave.state === "saving" ? t("正在保存到云端…") : t("云端保存失败")) : t("已自动存档")}
          </span>
        </footer>

        {showHistory && (
          <HistoryPanel
            chapterTitle={chapterTitle}
            currentContent={content}
            revisions={currentChapter.revisions || []}
            onRestore={handleRestoreSnapshot}
            onCreateSnapshot={handleCreateSnapshot}
            onClose={() => setShowHistory(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--mac-canvas)]">
      {/* 单层极简沉浸工作台顶栏 */}
      <header className="relative z-30 flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--mac-border-soft)] bg-[var(--mac-window)] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/")}
            className="gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("书架")}
          </Button>

          <span className="h-4 w-px bg-border" />

          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 text-muted-foreground"
            onClick={() => setShowSidebar((v) => !v)}
            title={showSidebar ? t("收起章节目录") : t("展开章节目录")}
            aria-label={t("切换章节目录")}
          >
            {showSidebar ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </Button>

          <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
            <span className="max-w-[180px] truncate font-serif font-semibold text-foreground" title={book.title}>{book.title}</span>
            <span className="text-muted-foreground">/</span>
            <span className="max-w-[200px] truncate text-muted-foreground" title={chapterTitle}>{chapterTitle}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <InsertMenu onInsert={insertSnippet} />

          <Button
            variant={showPreview ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setShowPreview((v) => !v)}
            className="h-11 gap-1.5"
          >
            {showPreview ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {t("纸书预览")}
          </Button>

          <Button
            variant={focusMode ? "secondary" : "ghost"}
            size="sm"
            onClick={handleToggleFocus}
            className="h-11 gap-1.5"
          >
            {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {focusMode ? t("退出专注") : t("专注模式")}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistory(true)}
            className="h-11 gap-1.5"
          >
            <History className="h-3.5 w-3.5" />
            {t("版本历史")}
          </Button>

          <Button
            size="sm"
            onClick={() => navigate(`/read/${book.id}?chapter=${currentChapter.id}`)}
            className="h-11 gap-1.5"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {t("翻书阅读")}
          </Button>

          <ThemeToggle />
          <LanguageSwitch />
        </div>
      </header>

      {/* 主体三栏可折叠工作区 */}
      <div ref={layout.workspaceRef} className="flex min-h-0 flex-1 overflow-hidden">
        {/* 左侧章节树 */}
        {showSidebar && (
          <aside id="editor-chapters" style={{ width: layout.sidebarWidth }} className="flex min-w-0 shrink-0 flex-col border-r border-[var(--mac-border-soft)] bg-[color-mix(in_srgb,var(--mac-sidebar)_70%,var(--mac-window))]">
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-xs font-medium tracking-wider text-muted-foreground">
                {t("editor.chapterCount", { count: book.chapters.length })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-11 gap-1 px-2 text-sm text-primary"
                onClick={handleAddChapter}
              >
                <Plus className="h-3.5 w-3.5" />
                {t("新章")}
              </Button>
            </div>

            <ul className="flex-1 space-y-1 overflow-y-auto p-3">
              {book.chapters.map((ch) => {
                const active = ch.id === currentChapter.id;
                const words = chapterWordCount(ch);
                const status = STATUS_META[ch.status || "draft"];

                return (
                  <li key={ch.id}>
                    <div className={`group rounded-2xl px-3 py-2.5 transition-colors ${active ? "bg-[var(--mac-accent-soft)] text-[var(--mac-accent-text)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--mac-accent)_28%,transparent)]" : "hover:bg-[var(--mac-row-hover)]"}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedChapterId(ch.id)}
                        aria-current={active ? "page" : undefined}
                        className={`min-h-11 w-full truncate text-left font-serif text-sm focus-visible:outline-none ${active ? "font-semibold text-[var(--mac-accent-text)]" : "text-[var(--mac-text)]"}`}
                      >
                        {ch.title}
                      </button>
                      <div className={`mt-1.5 flex items-center justify-between text-[11px] ${active ? "text-[color-mix(in_srgb,var(--mac-accent-text)_72%,transparent)]" : "text-[var(--mac-text-tertiary)]"}`}>
                        <span>{t("editor.chars", { count: words.toLocaleString() })}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCycleStatus(ch.id, ch.status);
                          }}
                          title={t("点击切换稿件状态")}
                          className={`inline-flex min-h-7 items-center gap-1 rounded-[5px] px-1.5 text-[11px] transition-colors ${active ? "bg-[color-mix(in_srgb,var(--mac-accent)_14%,transparent)] text-[var(--mac-accent-text)]" : "bg-[var(--mac-row-hover)] text-[var(--mac-text-secondary)] hover:text-[var(--mac-text)]"}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                          {t(status.label as MessageKey)}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="px-4 py-3 text-xs text-muted-foreground">
              {t("全书合计")}{" "}
              <span className="font-medium text-foreground">
                {book.chapters
                  .reduce((sum, c) => sum + chapterWordCount(c), 0)
                  .toLocaleString()}
              </span>{" "}
              {t("字")}
            </div>
          </aside>
        )}

        {showSidebar && <ResizeHandle label={t('layout.chapters')} controls="editor-chapters"
          value={layout.sidebarWidth} min={184} max={layout.sidebarMax}
          onChange={layout.setSidebar} onReset={layout.resetSidebar} />}

        {/* 中间沉浸式稿纸写作区 */}
        <main id="editor-manuscript" className="flex min-w-0 flex-1 flex-col bg-[var(--mac-panel)]">
          <div className="flex-1 overflow-y-auto px-6 py-8 xl:px-10">
            <div className="mx-auto flex h-full max-w-[680px] flex-col">
              <label htmlFor="desktop-chapter-title" className="sr-only">{t("章节标题")}</label>
              <input
                id="desktop-chapter-title"
                type="text"
                value={chapterTitle}
                onChange={(e) => updateDraft({ title: e.target.value })}
                placeholder={t("输入章节标题…")}
                className="mb-4 min-h-12 border-b border-[var(--mac-border-soft)] bg-transparent pb-3 font-serif text-[26px] font-semibold tracking-[-0.02em] text-[var(--mac-text)] outline-none placeholder:text-[var(--mac-text-tertiary)] focus-visible:border-[var(--mac-accent)]"
              />
              <label htmlFor="desktop-chapter-body" className="sr-only">{t("章节正文")}</label>
              <textarea
                id="desktop-chapter-body"
                ref={textareaRef}
                value={content}
                onChange={(e) => updateDraft({ content: e.target.value })}
                placeholder={t("在此落笔……段与段之间空一行（双回车），右侧成书排版将自动为你首行缩进并分页。")}
                className="min-h-[540px] flex-1 resize-none bg-transparent font-serif text-[17px] leading-[1.85] text-[var(--mac-text)] outline-none placeholder:text-[var(--mac-text-tertiary)] focus-visible:outline-none"
              />
            </div>
          </div>

          {/* 极细底部创作状态栏 */}
          <footer className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--mac-border-soft)] bg-[var(--mac-window)] px-4 py-1.5 text-[11px] text-[var(--mac-text-secondary)]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{t("editor.chapterChars", { count: chapterWords.toLocaleString() })}</span>
              <span>{t("editor.readingTime", { minutes: readingMins })}</span>
              <span className="hidden sm:inline">{t("双回车自动分段缩进")}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[var(--mac-green)]">
                <Check className="h-3 w-3" />
                {cloudMode ? (cloudSave.state === "saved" ? t("已保存到云端") : cloudSave.state === "saving" ? t("正在保存到云端…") : t("云端保存失败")) : t("已自动存档")}
              </span>
            </div>
          </footer>
        </main>

        {layout.previewVisible && <ResizeHandle label={t('layout.manuscript')} controls="editor-manuscript"
          value={layout.editorWidth} min={layout.editorMin} max={layout.editorMax}
          onChange={layout.setEditor} onReset={layout.resetEditor} />}

        {/* 右侧自适应缩放的真实纸书排版实时预览 */}
        {showPreview && (
          <EditorPreview
            bookId={book.id}
            bookTitle={book.title}
            chapter={{ id: currentChapter.id, title: chapterTitle, content }}
            dark={dark}
            expanded={previewExpanded}
            width={layout.previewWidth}
            onToggleExpanded={() => setPreviewExpanded((value) => !value)}
          />
        )}
      </div>

      {showHistory && (
        <HistoryPanel
          chapterTitle={chapterTitle}
          currentContent={content}
          revisions={currentChapter.revisions || []}
          onRestore={handleRestoreSnapshot}
          onCreateSnapshot={handleCreateSnapshot}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
};
