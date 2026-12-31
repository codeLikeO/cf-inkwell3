import React from "react";
import { LAYOUT, PAPER_FONT, PageFragment } from "@/lib/pagination";
import { ReaderPaperTheme } from "@/lib/storage";

export const PAPER_THEME_STYLES: Record<
  ReaderPaperTheme,
  {
    name: string;
    swatch: string;
    deskBg: string;
    pageBg: string;
    text: string;
    muted: string;
    heading: string;
    border: string;
    spineShadow: string;
    coverEdge: string;
  }
> = {
  parchment: {
    name: "羊皮暖纸",
    swatch: "#f6f5f2",
    deskBg: "bg-[#eae6de]",
    pageBg: "#faf9f7",
    text: "#2d2d30",
    muted: "#6b6b73",
    heading: "#202023",
    border: "#dddddf",
    spineShadow: "rgba(30, 30, 34, 0.13)",
    coverEdge: "#5c5c62",
  },
  ivory: {
    name: "素雅宣白",
    swatch: "#fafafa",
    deskBg: "bg-[#edebe5]",
    pageBg: "#fafafa",
    text: "#242424",
    muted: "#6b6b73",
    heading: "#1d1d1d",
    border: "#dedee3",
    spineShadow: "rgba(30, 30, 34, 0.12)",
    coverEdge: "#5c5c62",
  },
  sage: {
    name: "护眼竹青",
    swatch: "#e7efe4",
    deskBg: "bg-[#ccd2c4]",
    pageBg: "#eef4ea",
    text: "#223026",
    muted: "#596e5e",
    heading: "#1c2d21",
    border: "#d5e0d1",
    spineShadow: "rgba(28, 48, 34, 0.15)",
    coverEdge: "#25362b",
  },
  midnight: {
    name: "深夜墨纸",
    swatch: "#2c2c2e",
    deskBg: "bg-[#141311]",
    pageBg: "#2c2c2e",
    text: "#dedee3",
    muted: "#aaaab2",
    heading: "#f2f2f5",
    border: "#444448",
    spineShadow: "rgba(0, 0, 0, 0.3)",
    coverEdge: "#19191b",
  },
};

interface PaperPageProps {
  blank?: boolean;
  bookTitle?: string;
  title: string;
  fragments?: PageFragment[];
  content?: string[];
  pageNumber: number;
  showTitle?: boolean;
  theme?: ReaderPaperTheme;
  fontScale?: number;
  side?: "left" | "right";
}

export const PaperPage: React.FC<PaperPageProps> = ({
  blank = false,
  bookTitle,
  title,
  fragments = [],
  content,
  pageNumber,
  showTitle = true,
  theme = "parchment",
  fontScale = 1,
  side,
}) => {
  const palette = PAPER_THEME_STYLES[theme];
  const resolvedSide = side ?? (pageNumber % 2 === 1 ? "left" : "right");

  const displayFragments = content
    ? content.map((text, paragraphIndex) => ({
        text,
        isContinuation: false,
        paragraphIndex,
      }))
    : fragments;

  const fontSize = LAYOUT.FONT_SIZE * fontScale;
  const lineHeight = LAYOUT.LINE_HEIGHT * fontScale;
  const paragraphMargin = LAYOUT.PARAGRAPH_MARGIN * fontScale;

  // 真实纸张接近书脊处的微弧形渐变阴影，增强手工翻页时的立体纸张曲面感
  const innerSpineGradient =
    resolvedSide === "left"
      ? `linear-gradient(to left, ${palette.spineShadow} 0%, rgba(0,0,0,0.035) 5%, transparent 13%)`
      : `linear-gradient(to right, ${palette.spineShadow} 0%, rgba(0,0,0,0.035) 5%, transparent 13%)`;

  return (
    <div
      className={`paper-grain relative select-none overflow-hidden ${theme === "midnight" ? "paper-night" : ""}`}
      data-page-index={pageNumber - 1}
      style={{
        width: LAYOUT.PAGE_WIDTH,
        height: LAYOUT.PAGE_HEIGHT,
        paddingLeft: resolvedSide === "left" ? LAYOUT.PADDING_LEFT : LAYOUT.PADDING_RIGHT,
        paddingRight: resolvedSide === "left" ? LAYOUT.PADDING_RIGHT : LAYOUT.PADDING_LEFT,
        paddingTop: LAYOUT.PADDING_TOP,
        paddingBottom: LAYOUT.PADDING_BOTTOM,
        backgroundColor: palette.pageBg,
        color: palette.text,
        borderRight: resolvedSide === "left" ? `1px solid ${palette.border}` : "none",
        borderLeft: resolvedSide === "right" ? `1px solid ${palette.border}` : "none",
        fontFamily: PAPER_FONT,
      }}
    >
      {/* 书脊近侧微弧阴影层 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: innerSpineGradient }}
      />

      {/* 极细页眉：左页印书名，右页印章节名（章首页隐藏，遵循传统书籍出版版式） */}
      {!blank && !showTitle && (
        <div
          className="pointer-events-none absolute top-9 flex items-center justify-between text-[11px] tracking-[0.16em]"
          style={{
            left: LAYOUT.PADDING_LEFT,
            right: LAYOUT.PADDING_RIGHT,
            color: palette.muted,
          }}
        >
          <span className="truncate">{resolvedSide === "left" ? bookTitle || "CF-Inkwell" : ""}</span>
          <span className="truncate">{resolvedSide === "right" ? title : ""}</span>
        </div>
      )}

      {/* 正文版心 */}
      <div
        data-book-body
        className="relative z-[1] flow-root"
        style={{
          height: LAYOUT.BODY_HEIGHT,
          fontSize: `${fontSize}px`,
          lineHeight: `${lineHeight}px`,
        }}
      >
        {!blank && showTitle && (
          <div
            data-chapter-heading
            className="text-center"
            style={{
              marginTop: LAYOUT.TITLE_MARGIN_TOP,
              marginBottom: LAYOUT.TITLE_MARGIN_BOTTOM,
            }}
          >
            <h2
              className="font-semibold tracking-[0.14em] [overflow-wrap:anywhere]"
              style={{
                fontSize: `${LAYOUT.TITLE_FONT_SIZE}px`,
                lineHeight: `${LAYOUT.TITLE_LINE_HEIGHT}px`,
                color: palette.heading,
              }}
            >
              {title}
            </h2>
            <div
              className="mx-auto mt-3 h-[1px] w-12 opacity-40"
              style={{ backgroundColor: palette.heading }}
            />
          </div>
        )}

        <div className="flow-root text-justify">
          {displayFragments.map((frag, i) => {
            const isSceneBreak = frag.text.trim() === "* * *";
            if (isSceneBreak) {
              return (
                <p
                  key={`${frag.paragraphIndex}-${i}`}
                  className="text-center tracking-[0.6em]"
                  style={{
                    marginBottom: `${paragraphMargin}px`,
                    color: palette.muted,
                  }}
                >
                  ✦ ✦ ✦
                </p>
              );
            }

            return (
              <p
                key={`${frag.paragraphIndex}-${i}`}
                data-paragraph-index={frag.paragraphIndex}
                data-continuation={frag.isContinuation}
                style={{
                  marginBottom: `${paragraphMargin}px`,
                  textIndent: frag.isContinuation ? "0" : "2em",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {frag.text}
              </p>
            );
          })}
        </div>
      </div>

      {/* 页脚页码 */}
      {!blank && <div
        className="pointer-events-none absolute flex items-center justify-center gap-3 text-[11px] tracking-[0.2em]"
        style={{ bottom: 34, left: 0, right: 0, color: palette.muted }}
      >
        <span className="h-px w-4 opacity-30" style={{ backgroundColor: palette.muted }} />
        <span>{pageNumber}</span>
        <span className="h-px w-4 opacity-30" style={{ backgroundColor: palette.muted }} />
      </div>}
    </div>
  );
};
