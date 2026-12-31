import { t, useI18n } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BookFrame } from "@/components/BookFrame";
import { FlipBook, FlipBookHandle } from "@/components/FlipBook";
import { PAPER_THEME_STYLES, PaperPage } from "@/components/PaperPage";
import { ReaderControls } from "@/components/ReaderControls";
import { useIsMobile } from "@/lib/hooks";
import { BookPage, paginateBook } from "@/lib/pagination";
import { playPaperFlipSound } from "@/lib/sound";
import {
  ReaderPaperTheme,
  getBookById,
  loadReaderPrefs,
  saveReaderPrefs,
} from "@/lib/storage";
import { cloudMode, ensureBookLoaded, isBookLoaded } from "@/lib/cloud";
import { Button } from "@/components/ui/button";
import type { Book } from "@/data/demo";
import { ChevronLeft, ChevronRight, Hand } from "lucide-react";

export const Reader = () => {
  useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isMobile = useIsMobile();

  const bookId = Number(id);
  const [book, setBook] = useState<Book | undefined>(() => (cloudMode && !isBookLoaded(bookId) ? undefined : getBookById(bookId)));
  const [resolved, setResolved] = useState(!cloudMode || isBookLoaded(bookId));
  useEffect(() => {
    let active = true;
    if (!cloudMode || isBookLoaded(bookId)) {
      setBook(getBookById(bookId));
      setResolved(true);
      return;
    }
    setResolved(false);
    void ensureBookLoaded(bookId)
      .then(() => { if (active) { setBook(getBookById(bookId)); setResolved(true); } })
      .catch(() => { if (active) setResolved(true); });
    return () => { active = false; };
  }, [bookId]);
  const [prefs, setPrefs] = useState(() => ({ ...loadReaderPrefs(), dualView: true }));
  const [showControls, setShowControls] = useState(true);
  const [engineState, setEngineState] = useState("read");
  const [currentPage, setCurrentPage] = useState(0);
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [pages, setPages] = useState<BookPage[]>([]);
  const [scale, setScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const flipBookRef = useRef<FlipBookHandle>(null);
  const soundEnabledRef = useRef(prefs.soundEnabled);
  soundEnabledRef.current = prefs.soundEnabled;

  // 持久化阅读偏好
  const updatePrefs = useCallback((patch: Partial<typeof prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveReaderPrefs(next);
      return next;
    });
  }, []);

  // 按当前字号重新动态分页
  useEffect(() => {
    if (!book) return;
    let active = true;
    paginateBook(book.chapters, prefs.fontScale).then((result) => {
      if (active) setPages(result);
    });
    return () => {
      active = false;
    };
  }, [book, prefs.fontScale]);

  const effectiveDual = !isMobile && prefs.dualView;

  // 自适应书本缩放（留出书桌呼吸边缘）
  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const cw = containerRef.current.clientWidth - (isMobile ? 28 : 112);
      const ch = containerRef.current.clientHeight - (isMobile ? 96 : 110);
      const bookW = effectiveDual ? 1160 : 580;
      const nextScale = Math.min(1, Math.max(0.32, Math.min(cw / bookW, ch / 840)));
      setScale(nextScale);
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [effectiveDual, isMobile]);

  // 全屏状态监听
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleFlip = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handleStateChange = useCallback((state: string) => {
    setEngineState(state);
    if (state === "user_fold" || state === "flipping") {
      setHasInteracted(true);
    }
    if (state === "flipping" && soundEnabledRef.current) {
      playPaperFlipSound("normal");
    } else if (state === "fold_corner" && soundEnabledRef.current) {
      playPaperFlipSound("soft");
    }
  }, []);

  // 键盘快捷键翻页（← / → / Space）与 Esc 呼出控制条
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        ["INPUT", "TEXTAREA"].includes(target.tagName) ||
        target.isContentEditable ||
        target.closest('[role="dialog"]')
      ) {
        return;
      }
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        flipBookRef.current?.flipNext("bottom");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        flipBookRef.current?.flipPrev("bottom");
      } else if (e.key === "Escape") {
        setShowControls((v) => !v);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const memoizedPages = useMemo(() => {
    const sheets = pages.map((p, idx) => (
      <PaperPage
        key={`${p.chapterId}-${p.pageNumber}-${idx}`}
        bookTitle={book?.title}
        title={p.chapterTitle}
        fragments={p.fragments}
        pageNumber={p.pageNumber}
        showTitle={p.showTitle}
        theme={prefs.paperTheme}
        fontScale={prefs.fontScale}
        side={effectiveDual ? (idx % 2 === 0 ? "left" : "right") : "right"}
      />
    ));
    if (effectiveDual && sheets.length % 2 === 1) sheets.push(
      <PaperPage key="blank" title="" pageNumber={sheets.length + 1} blank theme={prefs.paperTheme} side="right" />
    );
    return sheets;
  }, [pages, book?.title, prefs.paperTheme, prefs.fontScale, effectiveDual]);

  const chaptersWithPage = useMemo(() => {
    if (!book) return [];
    return book.chapters.map((c) => ({
      ...c,
      startPage: pages.findIndex((p) => p.chapterId === c.id),
    }));
  }, [book, pages]);

  // 双页跨章节时，保留目录或编辑器明确选中的那一页。
  const visiblePages = pages.slice(currentPage, currentPage + (effectiveDual ? 2 : 1));
  const activePage = visiblePages.find((page) => selectedPage !== null
    ? page.pageNumber - 1 === selectedPage
    : page.chapterId === Number(searchParams.get("chapter"))) || pages[currentPage];
  const currentChapterTitle = activePage?.chapterTitle || book?.chapters[0]?.title || "";

  // 点击书桌空白区域才切换控制栏显隐，彻底避免和手工拖拽翻页冲突
  const handleDeskClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      setShowControls((prev) => !prev);
    }
  };

  if (!book) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-4">
        <p className="font-serif text-lg">{t(resolved ? "未找到对应作品" : "正在加载稿件…")}</p>
        {resolved && <Button onClick={() => navigate("/")}>{t("返回书架")}</Button>}
      </div>
    );
  }

  const themeMeta = PAPER_THEME_STYLES[prefs.paperTheme];
  const isFlipping = engineState === "flipping" || engineState === "user_fold";
  const canPrev = currentPage > 0;
  const canNext = currentPage + (effectiveDual ? 2 : 1) < pages.length;

  return (
    <div
      ref={rootRef}
      className={`desk-surface ${prefs.paperTheme === "midnight" ? "desk-night" : ""} relative flex h-[100dvh] w-full flex-col overflow-hidden transition-colors duration-500 ${themeMeta.deskBg}`}
      data-flip-state={engineState}
      data-current-page={currentPage}
      data-page-count={pages.length}
      data-orientation={effectiveDual ? "landscape" : "portrait"}
    >
      {/* 顶部隐形唤起热区（鼠标移至顶部边缘自动显示控制条） */}
      <div
        className="fixed top-0 left-0 right-0 z-30 h-8"
        onMouseEnter={() => setShowControls(true)}
      />

      {/* 书桌主舞台 */}
      <div
        ref={containerRef}
        onClick={handleDeskClick}
        className="relative flex flex-1 w-full items-center justify-center overflow-hidden p-4 md:p-8"
      >
        {/* 桌面两侧优雅翻页辅助按钮（仅桌面宽屏显示，不干扰书页本身拖拽） */}
        {!isMobile && (
          <>
            <button
              type="button"
              disabled={!canPrev}
              onClick={(e) => {
                e.stopPropagation();
                flipBookRef.current?.flipPrev("bottom");
              }}
              aria-label={t("翻到上一页")}
              className={`group fixed left-5 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-300 ${
                prefs.paperTheme === "midnight"
                  ? "border-white/10 bg-black/35 text-[#ececef] hover:bg-black/55"
                  : "border-black/10 bg-white/55 text-[#343438] hover:bg-white/85"
              } ${!canPrev ? "opacity-0 pointer-events-none" : "opacity-60 hover:opacity-100 hover:scale-105"}`}
            >
              <ChevronLeft className="h-5 w-5 transition-transform group-hover:-translate-x-0.5" />
            </button>

            <button
              type="button"
              disabled={!canNext}
              onClick={(e) => {
                e.stopPropagation();
                flipBookRef.current?.flipNext("bottom");
              }}
              aria-label={t("翻到下一页")}
              className={`group fixed right-5 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-300 ${
                prefs.paperTheme === "midnight"
                  ? "border-white/10 bg-black/35 text-[#ececef] hover:bg-black/55"
                  : "border-black/10 bg-white/55 text-[#343438] hover:bg-white/85"
              } ${!canNext ? "opacity-0 pointer-events-none" : "opacity-60 hover:opacity-100 hover:scale-105"}`}
            >
              <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </>
        )}

        {/* 实体精装书容器（带精准缩放坐标映射） */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: (effectiveDual ? 1160 : 580) * scale,
            height: 840 * scale,
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: effectiveDual ? 1160 : 580,
              height: 840,
              transformOrigin: "top left",
              transform: `scale(${scale})`,
            }}
          >
            <BookFrame
              dualView={effectiveDual}
              theme={prefs.paperTheme}
              isFlipping={isFlipping}
            >
              <FlipBook
                ref={flipBookRef}
                width={effectiveDual ? 1160 : 580}
                height={840}
                initialPage={Math.max(0, pages.findIndex((p) => p.chapterId === Number(searchParams.get("chapter"))))}
                scale={scale}
                isMobile={isMobile}
                renderKey={`${prefs.paperTheme}-${prefs.fontScale}-${effectiveDual}`}
                onFlip={handleFlip}
                onStateChange={handleStateChange}
              >
                {memoizedPages}
              </FlipBook>

              {/* 首次进入时的右下角手工掀角视觉微提示（拖动一次后自动消失） */}
              {!hasInteracted && canNext && (
                <div
                  className="page-curl-hint pointer-events-none absolute bottom-0 right-0 z-30 h-16 w-16 overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="absolute bottom-0 right-0 h-16 w-16"
                    style={{
                      background:
                        prefs.paperTheme === "midnight"
                          ? "linear-gradient(135deg, transparent 48%, rgba(255,255,255,0.14) 50%, rgba(25,25,27,0.75) 54%, rgba(44,44,46,0.95) 100%)"
                          : "linear-gradient(135deg, transparent 48%, rgba(50,50,54,0.16) 50%, rgba(250,250,250,0.92) 55%, rgba(222,222,228,0.98) 100%)",
                      boxShadow: "-3px -3px 10px rgba(0,0,0,0.12)",
                    }}
                  />
                </div>
              )}
            </BookFrame>
          </div>
        </div>

        {/* 初次手工翻页引导微胶囊 */}
        {!hasInteracted && (
          <div
            className={`pointer-events-none fixed bottom-24 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs shadow-md backdrop-blur-md transition-opacity duration-500 ${
              prefs.paperTheme === "midnight"
                ? "border-white/10 bg-black/50 text-[#ececef]"
                : "border-black/10 bg-[#fafafa]/85 text-[#343438]"
            }`}
          >
            <Hand className="h-3.5 w-3.5 text-current" />
            <span>{t("按住书页四角向内拖动，体验手工翻页 · 点击空白书桌呼出菜单")}</span>
          </div>
        )}
      </div>

      {/* 非遮挡式阅读 HUD 控制栏 */}
      <ReaderControls
        bookTitle={book.title}
        currentChapterTitle={currentChapterTitle}
        visible={showControls}
        onBack={() => navigate("/")}
        onEdit={() => navigate(`/editor/${book.id}?chapter=${activePage?.chapterId ?? book.chapters[0]?.id}`)}
        onPrev={() => flipBookRef.current?.flipPrev("bottom")}
        onNext={() => flipBookRef.current?.flipNext("bottom")}
        onTurnToPage={(p) => { setSelectedPage(p); flipBookRef.current?.turnToPage(p); }}
        currentPage={currentPage}
        totalPages={pages.length}
        chapters={chaptersWithPage}
        dualView={effectiveDual}
        onToggleDualView={() => updatePrefs({ dualView: !prefs.dualView })}
        paperTheme={prefs.paperTheme}
        onChangePaperTheme={(paperTheme: ReaderPaperTheme) => updatePrefs({ paperTheme })}
        fontScale={prefs.fontScale}
        onChangeFontScale={(fontScale: number) => updatePrefs({ fontScale })}
        soundEnabled={prefs.soundEnabled}
        onToggleSound={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        isMobile={isMobile}
      />
    </div>
  );
};
