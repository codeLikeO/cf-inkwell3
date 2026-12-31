import { t, useI18n } from "@/lib/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { RevisionSnapshot } from "@/data/demo";
import { BookmarkPlus, Columns2, Rows3, RotateCcw, X, Clock } from "lucide-react";

interface HistoryPanelProps {
  chapterTitle: string;
  currentContent: string;
  revisions: RevisionSnapshot[];
  onRestore: (content: string) => void;
  onCreateSnapshot: () => void;
  onClose: () => void;
}

interface DiffSegment {
  type: "equal" | "add" | "remove";
  text: string;
}

/**
 * 面向中文文学段落的轻量句段级 Diff，让修订更符合校对直觉而非代码行号
 */
function computeLiteraryDiff(oldText: string, newText: string): DiffSegment[] {
  const splitUnits = (txt: string) =>
    txt
      .split(/(?<=[。！？；\n])/)
      .map((s) => s)
      .filter((s) => s.length > 0);

  const a = splitUnits(oldText);
  const b = splitUnits(newText);

  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const segments: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      segments.push({ type: "equal", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      segments.push({ type: "remove", text: a[i] });
      i++;
    } else {
      segments.push({ type: "add", text: b[j] });
      j++;
    }
  }
  while (i < n) {
    segments.push({ type: "remove", text: a[i++] });
  }
  while (j < m) {
    segments.push({ type: "add", text: b[j++] });
  }

  return segments;
}

export const HistoryPanel = ({
  chapterTitle,
  currentContent,
  revisions,
  onRestore,
  onCreateSnapshot,
  onClose,
}: HistoryPanelProps) => {
  useI18n();
  const fallbackRevisions: RevisionSnapshot[] =
    revisions.length > 0
      ? revisions
      : [
          {
            id: "initial-demo",
            label: t("初始稿件基线"),
            timestamp: t("当前章节"),
            note: t("尚未保存手动快照，点击上方按钮可随时留存版本"),
            content: currentContent,
          },
        ];

  const [selectedId, setSelectedId] = useState<string>(fallbackRevisions[0].id);
  const [showConfirm, setShowConfirm] = useState(false);
  const [viewMode, setViewMode] = useState<"inline" | "side">("inline");
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const activeRevision =
    fallbackRevisions.find((r) => r.id === selectedId) || fallbackRevisions[0];

  useEffect(() => {
    previousFocus.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus.current?.focus?.();
    };
  }, [onClose]);

  const diffSegments = useMemo(
    () => computeLiteraryDiff(activeRevision.content, currentContent),
    [activeRevision.content, currentContent]
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    diffSegments.forEach((seg) => {
      const len = seg.text.replace(/\s+/g, "").length;
      if (seg.type === "add") added += len;
      if (seg.type === "remove") removed += len;
    });
    return { added, removed };
  }, [diffSegments]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30 p-0 backdrop-blur-[3px] animate-in fade-in duration-200 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-panel-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex h-full w-full max-w-[760px] flex-col overflow-hidden border-l border-[var(--mac-border-soft)] bg-[var(--mac-panel-raised)] shadow-[var(--mac-shadow-popover)] outline-none animate-in slide-in-from-right duration-200 sm:rounded-[14px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部栏 */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mac-text-tertiary)]">{t("版本历史")}</p>
            <h3 id="history-panel-title" className="mt-1 truncate font-serif text-[18px] font-semibold text-[var(--mac-text)]">{t("稿件修订与版本历史")}</h3>
            <p className="mt-1 truncate text-[12px] text-[var(--mac-text-secondary)]">
              {chapterTitle} · {t("history.count", { count: fallbackRevisions.length })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="secondary" onClick={onCreateSnapshot}>
              <BookmarkPlus aria-hidden="true" />
              <span className="hidden sm:inline">{t("保存当前快照")}</span>
              <span className="sm:hidden">{t("保存快照")}</span>
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("关闭版本历史")}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* 版本选择与视图切换 */}
        <div className="shrink-0 space-y-2.5 border-b border-[var(--mac-border-soft)] bg-[color-mix(in_srgb,var(--mac-row-hover)_45%,transparent)] px-4 py-3 sm:px-6">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {fallbackRevisions.map((item) => {
              const active = item.id === activeRevision.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setShowConfirm(false);
                  }}
                  className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] transition-colors ${
                    active
                      ? "bg-[var(--mac-accent)] text-[var(--mac-on-accent)] shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
                      : "border border-[var(--mac-border)] bg-[var(--mac-panel)] text-[var(--mac-text-secondary)] hover:text-[var(--mac-text)]"
                  }`}
                >
                  <Clock aria-hidden="true" className="h-4 w-4 opacity-80" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="mac-segmented w-full sm:w-fit">
            <Button
              variant={viewMode === "inline" ? "secondary" : "ghost"}
              size="sm"
              className="min-h-7 flex-1 px-2.5 sm:flex-none"
              onClick={() => setViewMode("inline")}
            >
              <Rows3 className="h-3.5 w-3.5" />
              {t("行内校对")}
            </Button>
            <Button
              variant={viewMode === "side" ? "secondary" : "ghost"}
              size="sm"
              className="min-h-7 flex-1 px-2.5 sm:flex-none"
              onClick={() => setViewMode("side")}
            >
              <Columns2 className="h-3.5 w-3.5" />
              {t("并排对照")}
            </Button>
          </div>
        </div>

        {/* 修订摘要条 */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--mac-border-soft)] px-4 py-2 text-[12px] text-[var(--mac-text-secondary)] sm:px-6">
          <span className="min-w-0 truncate" title={activeRevision.note}>
            {activeRevision.timestamp} · {activeRevision.note}
          </span>
          <div className="flex items-center gap-3">
            <span className="shrink-0 text-[var(--mac-green)]">{t("history.added", { count: stats.added })}</span>
            <span className="shrink-0 text-[var(--mac-red)]">{t("history.removed", { count: stats.removed })}</span>
          </div>
        </div>

        {/* 文学修订内容区 */}
        <div className="paper-grain min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          {viewMode === "inline" ? (
            <div className="rounded-[10px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] p-5 font-serif text-[16px] leading-8 text-[var(--mac-text)] shadow-[var(--mac-shadow-panel)] sm:p-7">
              {diffSegments.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground">{t("暂无文本内容")}</p>
              ) : (
                <div className="whitespace-pre-wrap">
                  {diffSegments.map((seg, idx) => {
                    if (seg.type === "remove") {
                      return (
                        <del
                          key={idx}
                          className="rounded bg-rose-500/15 px-0.5 text-rose-900 decoration-rose-700 dark:text-rose-200"
                        >
                          {seg.text}
                        </del>
                      );
                    }
                    if (seg.type === "add") {
                      return (
                        <ins
                          key={idx}
                          className="rounded bg-emerald-500/15 px-0.5 text-emerald-950 no-underline dark:text-emerald-100"
                        >
                          {seg.text}
                        </ins>
                      );
                    }
                    return <span key={idx}>{seg.text}</span>;
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-[10px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] p-5 shadow-[var(--mac-shadow-panel)]">
                <div className="mb-3 flex items-center justify-between border-b border-[var(--mac-border-soft)] pb-2 text-[11px] text-[var(--mac-text-tertiary)]">
                  <span>{t("history.snapshot", { label: activeRevision.label })}</span>
                </div>
                <div className="whitespace-pre-wrap font-serif text-base leading-8 text-paper-foreground">
                  {activeRevision.content || t("（空稿）")}
                </div>
              </div>
              <div className="rounded-[10px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] p-5 shadow-[var(--mac-shadow-panel)]">
                <div className="mb-3 flex items-center justify-between border-b border-[var(--mac-border-soft)] pb-2 text-[11px] text-[var(--mac-text-tertiary)]">
                  <span>{t("当前正在编辑")}</span>
                </div>
                <div className="whitespace-pre-wrap font-serif text-base leading-8 text-paper-foreground">
                  {currentContent || t("（空稿）")}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 底部恢复确认区 */}
        <div className="shrink-0 border-t border-[var(--mac-border-soft)] bg-[var(--mac-panel)] px-4 py-3 sm:px-6">
          {showConfirm ? (
            <div className="space-y-3">
              <p className="text-center text-sm leading-relaxed text-muted-foreground">
                {t("history.restoreBefore")}
                <span className="font-medium text-foreground">{activeRevision.label}</span>{t("history.restoreAfter")}
              </p>
              <div className="flex gap-2.5">
                <Button
                  className="flex-1"
                  variant="outline"
                  onClick={() => setShowConfirm(false)}
                >
                  {t("取消")}
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    onRestore(activeRevision.content);
                    setShowConfirm(false);
                    onClose();
                  }}
                >
                  {t("确认恢复此版本")}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              className="w-full"
              variant="outline"
              disabled={activeRevision.content === currentContent}
              onClick={() => setShowConfirm(true)}
            >
              <RotateCcw className="h-4 w-4" />
              {activeRevision.content === currentContent
                ? t("当前正文与该版本一致")
                : t("恢复至此历史版本")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
