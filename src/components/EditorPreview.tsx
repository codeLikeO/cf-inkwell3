import { t, useI18n } from "@/lib/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PaperPage } from "@/components/PaperPage";
import { FlipBook, FlipBookHandle } from "@/components/FlipBook";
import { BookFrame } from "@/components/BookFrame";
import { BookPage, LAYOUT, paginateBook } from "@/lib/pagination";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

interface EditorPreviewProps {
  bookId: number;
  bookTitle?: string;
  chapter: { id: number; title: string; content: string };
  dark: boolean;
  expanded: boolean;
  width: number;
  onToggleExpanded: () => void;
}

// 右侧自适应缩放的真实纸书排版实时预览：负责当前章节的分页、缩放与翻页状态。
export const EditorPreview = ({ bookId, bookTitle, chapter, dark, expanded, width, onToggleExpanded }: EditorPreviewProps) => {
  const { locale } = useI18n();
  const [pages, setPages] = useState<BookPage[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [flipState, setFlipState] = useState("read");
  const [scale, setScale] = useState(0.72);
  const wrapRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<FlipBookHandle>(null);

  const chapterTitle = chapter.title;
  const content = chapter.content;

  useEffect(() => {
    setPageIndex(0);
    setFlipState("read");
  }, [bookId, chapter.id]);

  // 实时按纸书真实排版引擎为当前章节分页预览
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      paginateBook([
        {
          id: chapter.id,
          title: chapterTitle || t("未命名章节"),
          content,
        },
      ]).then((res) => {
        if (!active) return;
        setPages(res);
        setPageIndex((prev) => Math.min(prev, Math.max(0, res.length - 1)));
      });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [chapter.id, chapterTitle, content, locale]);

  // 自适应计算纸书预览缩放比例（面板宽度、侧栏或专注模式变化时由 ResizeObserver 自动跟随）
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => {
      const w = wrap.clientWidth - 48;
      const h = wrap.clientHeight - 48;
      setScale(Math.min(1, Math.max(0.2, Math.min(w / (LAYOUT.PAGE_WIDTH * 2), h / LAYOUT.PAGE_HEIGHT))));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [expanded]);

  // 切换章节后旧分页立即失效，等新章节分页完成再显示。
  const currentPages = useMemo(() => pages.filter((page) => page.chapterId === chapter.id), [pages, chapter.id]);
  const sheets = useMemo(() => {
    const list = currentPages.map((page, index) => (
      <PaperPage
        key={page.pageNumber}
        bookTitle={bookTitle}
        title={page.chapterTitle}
        fragments={page.fragments}
        pageNumber={page.pageNumber}
        showTitle={page.showTitle}
        theme={dark ? "midnight" : "parchment"}
        side={index % 2 === 0 ? "left" : "right"}
      />
    ));
    if (list.length % 2 === 1) list.push(
      <PaperPage key="blank" title="" pageNumber={list.length + 1} blank theme={dark ? "midnight" : "parchment"} side="right" />
    );
    return list;
  }, [currentPages, bookTitle, dark]);
  const busy = flipState === "flipping" || flipState === "user_fold";

  return (
    <section
      style={expanded ? undefined : { width }}
      className={expanded
        ? "fixed inset-x-4 bottom-4 top-16 z-40 flex flex-col overflow-hidden rounded-[28px] bg-[var(--mac-canvas)] shadow-[var(--mac-shadow-popover)]"
        : "hidden min-w-0 shrink-0 flex-col border-l border-[var(--mac-border-soft)] bg-[var(--mac-canvas)] lg:flex"}
      aria-label={t("成书排版实时校样")}
      data-preview-page={pageIndex}
      data-preview-count={currentPages.length}
      data-preview-state={flipState}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-[var(--mac-border-soft)] px-3 py-2 text-[11px] text-[var(--mac-text-secondary)]">
        <span className="font-medium tracking-wide">{t("成书排版实时校样")}</span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            onClick={onToggleExpanded}
            aria-label={expanded ? t("收起放大校样") : t("放大校样")}
            title={expanded ? t("收起校样 · Esc") : t("放大双页校样")}
          >
            {expanded ? <X className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            disabled={pageIndex <= 0 || busy}
            onClick={() => flipRef.current?.flipPrev("bottom")}
            aria-label={t("预览上一页")}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="min-w-[54px] text-center font-serif">
            {currentPages.length > 0
              ? `${pageIndex + 1}–${Math.min(pageIndex + 2, currentPages.length)} / ${currentPages.length}`
              : t("排版中…")}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            disabled={pageIndex + 2 >= currentPages.length || busy}
            onClick={() => flipRef.current?.flipNext("bottom")}
            aria-label={t("预览下一页")}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div ref={wrapRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-6">
        <div
          className="relative shadow-book"
          style={{
            width: LAYOUT.PAGE_WIDTH * 2 * scale,
            height: LAYOUT.PAGE_HEIGHT * scale,
          }}
        >
          <div
            style={{
              width: LAYOUT.PAGE_WIDTH * 2,
              height: LAYOUT.PAGE_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            <BookFrame dualView theme={dark ? "midnight" : "parchment"} isFlipping={busy}>
              <FlipBook
                key={`${bookId}-${chapter.id}`}
                ref={flipRef}
                width={LAYOUT.PAGE_WIDTH * 2}
                height={LAYOUT.PAGE_HEIGHT}
                scale={scale}
                initialPage={pageIndex}
                isMobile={false}
                renderKey={dark ? "midnight" : "parchment"}
                onFlip={setPageIndex}
                onStateChange={setFlipState}
              >
                {sheets}
              </FlipBook>
            </BookFrame>
          </div>
        </div>
      </div>
      <p className="shrink-0 border-t border-[var(--mac-border-soft)] px-5 py-2.5 text-center text-[11px] leading-relaxed text-[var(--mac-text-tertiary)]">
        {currentPages.length > 2
          ? t("按住右页外角向左拖过书脊翻页 · 拖动左页外角可往回翻")
          : currentPages.length > 0
            ? t("本章已完整摊开，超过两页后即可拖动翻页")
            : t("正在排版当前章节…")}
      </p>
    </section>
  );
};
