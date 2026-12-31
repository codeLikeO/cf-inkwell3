import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { t, useI18n, type MessageKey } from "@/lib/i18n";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { PAPER_THEME_STYLES } from "@/components/PaperPage";
import { ReaderPaperTheme } from "@/lib/storage";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  List,
  Maximize2,
  Minimize2,
  PenLine,
  Settings2,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

interface ReaderControlsProps {
  bookTitle: string;
  currentChapterTitle: string;
  visible: boolean;
  onBack: () => void;
  onEdit: () => void;
  onPrev: () => void;
  onNext: () => void;
  onTurnToPage: (page: number) => void;
  currentPage: number;
  totalPages: number;
  chapters: { id: number; title: string; startPage: number }[];
  dualView: boolean;
  onToggleDualView: () => void;
  paperTheme: ReaderPaperTheme;
  onChangePaperTheme: (theme: ReaderPaperTheme) => void;
  fontScale: number;
  onChangeFontScale: (scale: number) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isMobile: boolean;
}

const PAPER_THEMES: ReaderPaperTheme[] = ["parchment", "ivory", "sage", "midnight"];
const FONT_SCALES = [
  { label: "小", value: 0.92 },
  { label: "标准", value: 1 },
  { label: "舒朗", value: 1.08 },
];

export const ReaderControls: React.FC<ReaderControlsProps> = ({
  bookTitle,
  currentChapterTitle,
  visible,
  onBack,
  onEdit,
  onPrev,
  onNext,
  onTurnToPage,
  currentPage,
  totalPages,
  chapters,
  dualView,
  onToggleDualView,
  paperTheme,
  onChangePaperTheme,
  fontScale,
  onChangeFontScale,
  soundEnabled,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
  isMobile,
}) => {
  useI18n();
  const [showTOC, setShowTOC] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isMidnight = paperTheme === "midnight";
  const surfaceClass = isMidnight
    ? "reader-chrome reader-chrome-night text-foreground"
    : "reader-chrome text-foreground";

  const safeTotal = Math.max(1, totalPages);
  const progressPct = Math.round(((currentPage + 1) / safeTotal) * 100);

  return (
    <>
      {/* 顶部悬浮毛玻璃导航条 */}
      <header
        onClick={(e) => e.stopPropagation()}
        className={`pointer-events-auto fixed left-1/2 top-2 z-40 flex min-h-[48px] w-[calc(100%-16px)] max-w-5xl -translate-x-1/2 items-center justify-between rounded-[14px] px-2.5 transition-all duration-300 sm:px-3 ${surfaceClass} ${
          visible || showTOC || showSettings
            ? "translate-y-0 opacity-100"
            : "-translate-y-full opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            aria-label={t("返回书架")}
            className="gap-1.5 text-current hover:bg-current/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{t("书架")}</span>
          </Button>
          <span className="h-4 w-px bg-current opacity-20" />
          <div className="min-w-0">
            <div className="truncate font-serif text-sm font-semibold">{bookTitle}</div>
            <div className="truncate text-[11px] opacity-65">{currentChapterTitle}</div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <LanguageSwitch />
          {!isMobile && <ThemeToggle />}
          {!isMobile && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onEdit}
              className="gap-1.5 text-[12px] text-current hover:bg-current/10"
              title={t("回到编辑器修改本章")}
            >
              <PenLine className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t("继续编辑")}</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleSound}
            aria-label={soundEnabled ? t("关闭翻纸音效") : t("开启翻纸音效")}
            title={soundEnabled ? t("翻纸声：开") : t("翻纸声：关")}
            className="h-8 w-8 min-w-8 text-current hover:bg-current/10"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-55" />}
          </Button>

          {!isMobile && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? t("退出全屏") : t("全屏阅读")}
              title={isFullscreen ? t("退出全屏") : t("全屏阅读")}
              className="h-8 w-8 min-w-8 text-current hover:bg-current/10"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setShowTOC((v) => !v);
              setShowSettings(false);
            }}
            aria-label={t("目录")}
            title={t("章节目录")}
            className="h-8 w-8 min-w-8 text-current hover:bg-current/10"
          >
            <List className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setShowSettings((v) => !v);
              setShowTOC(false);
            }}
            aria-label={t("阅读设置")}
            title={t("版式与纸张设置")}
            className="h-8 w-8 min-w-8 text-current hover:bg-current/10"
          >
            <Settings2 className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* 底部悬浮翻页控制胶囊 + 进度滑块 */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`pointer-events-auto fixed bottom-[calc(env(safe-area-inset-bottom)+12px)] left-1/2 z-40 w-[calc(100%-24px)] max-w-xl -translate-x-1/2 rounded-[14px] px-2 py-2 transition-all duration-300 sm:px-3 ${surfaceClass} ${
          visible || showTOC || showSettings
            ? "translate-y-0 opacity-100"
            : "translate-y-6 opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex min-h-11 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onPrev}
            disabled={currentPage <= 0}
            aria-label={t("上一页")}
            className="h-8 w-8 min-w-8 shrink-0 rounded-[7px] text-current hover:bg-current/10"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
            <input
              type="range"
              min={0}
              max={Math.max(0, totalPages - 1)}
              value={Math.min(currentPage, Math.max(0, totalPages - 1))}
              onChange={(e) => onTurnToPage(Number(e.target.value))}
              aria-label={t("阅读页码进度")}
              className="h-8 w-full cursor-pointer appearance-none rounded-full bg-transparent accent-[var(--mac-accent)]"
            />
            <div className="flex items-center justify-between text-xs opacity-80">
              <span className="truncate font-serif">
                {t("reader.pages", { page: Math.min(currentPage + 1, safeTotal), total: safeTotal })}
              </span>
              <span className="shrink-0">{progressPct}%<span className="hidden sm:inline">{t("reader.dragHint")}</span></span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={onNext}
            disabled={currentPage + (dualView ? 2 : 1) >= totalPages}
            aria-label={t("下一页")}
            className="h-8 w-8 min-w-8 shrink-0 rounded-[7px] text-current hover:bg-current/10"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 左侧滑出式目录抽屉（非全屏遮挡，保留书籍阅读语境） */}
      {showTOC && (
        <div
          className="reader-modal-scrim fixed inset-0 z-50 flex animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowTOC(false)}
        >
          <aside
            className={`flex h-full w-80 max-w-[85vw] flex-col rounded-r-[14px] border-r border-[var(--mac-border-soft)] bg-[var(--mac-panel-raised)] text-[var(--mac-text)] shadow-[var(--mac-shadow-popover)] animate-in slide-in-from-left duration-200`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--mac-border-soft)] px-4 py-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 opacity-70" />
                <h2 className="font-serif text-base font-semibold">{t("本书目录")}</h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowTOC(false)}
                className="h-8 w-8 min-w-8 text-current"
                aria-label={t("关闭目录")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
              {chapters.map((ch, idx) => {
                const nextStart = chapters[idx + 1]?.startPage ?? totalPages;
                const isCurrent =
                  ch.startPage >= 0 && currentPage >= ch.startPage && currentPage < nextStart;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      if (ch.startPage >= 0) onTurnToPage(ch.startPage);
                      setShowTOC(false);
                    }}
                    className={`flex min-h-9 w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-left transition-colors ${
                      isCurrent
                        ? "bg-[var(--mac-accent)] font-semibold text-[var(--mac-on-accent)]"
                        : "text-[var(--mac-text)] hover:bg-[var(--mac-row-hover)]"
                    }`}
                  >
                    <span className="truncate font-serif text-[13px]">{ch.title}</span>
                    <span className="ml-3 shrink-0 text-xs opacity-55">
                      P.{Math.max(1, ch.startPage + 1)}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* 右上角悬浮版式设置卡片（调整时实时透视后方纸张效果） */}
      {showSettings && (
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label={t("阅读设置")}
          className={`fixed right-3 top-[64px] z-50 w-80 max-w-[calc(100vw-24px)] rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel-raised)] p-4 text-[var(--mac-text)] shadow-[var(--mac-shadow-popover)] animate-in fade-in zoom-in-95 duration-150 md:right-5`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">{t("纸张与版式设置")}</h2>
            <div className="flex items-center">
              {isMobile && <ThemeToggle />}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 min-w-8 text-current"
                onClick={() => setShowSettings(false)}
                aria-label={t("关闭设置")}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="space-y-5">
            {/* 4 种真实纸张主题 */}
            <div className="space-y-2">
              <div className="text-xs opacity-70">{t("纸张色调")}</div>
              <div className="grid grid-cols-2 gap-2">
                {PAPER_THEMES.map((paper) => {
                  const meta = PAPER_THEME_STYLES[paper];
                  const active = paperTheme === paper;
                  return (
                    <button
                      key={paper}
                      type="button"
                      onClick={() => onChangePaperTheme(paper)}
                      className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                        active
                          ? "border-[var(--mac-accent)] bg-[var(--mac-accent-soft)] font-medium text-[var(--mac-accent-text)]"
                          : "border-[var(--mac-border)] hover:bg-[var(--mac-row-hover)]"
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/15 shadow-inner"
                        style={{ backgroundColor: meta.swatch }}
                      />
                      <span>{t(meta.name as MessageKey)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 字号与疏密 */}
            <div className="space-y-2">
              <div className="text-xs opacity-70">{t("版心字号")}</div>
              <div className="grid grid-cols-3 gap-1.5 rounded-[9px] border border-[var(--mac-border)] p-1">
                {FONT_SCALES.map((opt) => {
                  const active = Math.abs(fontScale - opt.value) < 0.01;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeFontScale(opt.value)}
                      className={`min-h-11 rounded-lg px-2 text-sm transition-colors ${
                        active
                          ? "bg-current/10 font-medium"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    >
                      {t(opt.label as MessageKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 单页 / 双页摊开切换 */}
            {!isMobile && (
              <div className="space-y-2">
                <div className="text-xs opacity-70">{t("摊开方式")}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => !dualView && onToggleDualView()}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs transition-all ${
                      dualView
                        ? "border-[var(--mac-accent)] bg-[var(--mac-accent-soft)] font-medium text-[var(--mac-accent-text)]"
                        : "border-[var(--mac-border)] opacity-75 hover:bg-[var(--mac-row-hover)] hover:opacity-100"
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    {t("双页摊开")}
                  </button>
                  <button
                    type="button"
                    onClick={() => dualView && onToggleDualView()}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs transition-all ${
                      !dualView
                        ? "border-[var(--mac-accent)] bg-[var(--mac-accent-soft)] font-medium text-[var(--mac-accent-text)]"
                        : "border-[var(--mac-border)] opacity-75 hover:bg-[var(--mac-row-hover)] hover:opacity-100"
                    }`}
                  >
                    <Square className="h-3.5 w-3.5" />
                    {t("单页专注")}
                  </button>
                </div>
              </div>
            )}

            <p className="border-t border-[var(--mac-border-soft)] pt-3 text-[11px] leading-relaxed text-[var(--mac-text-tertiary)]">
              {t("提示：按住书页四角向内拖动可模拟手工卷页；亦可使用键盘 ← / → 或点击页角翻页。")}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
