export const PAPER_FONT = '"Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif';

export const LAYOUT = {
  PAGE_WIDTH: 580,
  PAGE_HEIGHT: 840,
  PADDING_LEFT: 76,
  PADDING_RIGHT: 76,
  PADDING_TOP: 84,
  PADDING_BOTTOM: 84,
  BODY_WIDTH: 580 - (76 + 76 + 1),
  BODY_HEIGHT: 840 - (84 + 84 + 36), // 36px 预留页脚呼吸空间
  FONT_SIZE: 18,
  LINE_HEIGHT: 31,
  TITLE_FONT_SIZE: 25,
  TITLE_LINE_HEIGHT: 38,
  TITLE_MARGIN_TOP: 36,
  TITLE_MARGIN_BOTTOM: 44,
  TITLE_DECORATION_HEIGHT: 13,
  PARAGRAPH_MARGIN: 14,
};

export interface PageFragment {
  text: string;
  isContinuation: boolean;
  paragraphIndex: number;
}

export interface BookPage {
  chapterId: number;
  chapterTitle: string;
  showTitle: boolean;
  fragments: PageFragment[];
  pageNumber: number;
}

const getTypography = (fontScale = 1) => ({
  fontSize: LAYOUT.FONT_SIZE * fontScale,
  lineHeight: LAYOUT.LINE_HEIGHT * fontScale,
  paragraphMargin: LAYOUT.PARAGRAPH_MARGIN * fontScale,
});

const measureParagraph = (text: string, isIndent: boolean, fontScale = 1) => {
  const { fontSize, lineHeight, paragraphMargin } = getTypography(fontScale);
  const container =
    document.getElementById("measure-container") || document.createElement("div");
  container.id = "measure-container";
  Object.assign(container.style, {
    position: "absolute",
    left: "-9999px",
    top: "0",
    width: `${LAYOUT.BODY_WIDTH}px`,
    fontFamily: PAPER_FONT,
    fontSize: `${fontSize}px`,
    lineHeight: `${lineHeight}px`,
    visibility: "hidden",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    textAlign: "justify",
  });
  if (!container.parentElement) document.body.appendChild(container);

  const p = document.createElement("p");
  p.style.margin = "0";
  p.style.paddingBottom = `${paragraphMargin}px`;
  p.style.textIndent = isIndent ? "2em" : "0";
  p.textContent = text;
  container.innerHTML = "";
  container.appendChild(p);
  return p.offsetHeight;
};

export const paginateBook = async (
  chapters: { id: number; title: string; content: string }[],
  fontScale = 1
): Promise<BookPage[]> => {
  await document.fonts.ready;
  const pages: BookPage[] = [];
  let pageNumber = 1;
  const measureTitle = (title: string) => {
    const el = document.createElement("h2");
    Object.assign(el.style, {
      position: "absolute", visibility: "hidden", width: `${LAYOUT.BODY_WIDTH}px`,
    fontFamily: PAPER_FONT,
      fontSize: `${LAYOUT.TITLE_FONT_SIZE}px`, lineHeight: `${LAYOUT.TITLE_LINE_HEIGHT}px`,
      fontWeight: "600", letterSpacing: "0.14em", overflowWrap: "anywhere", margin: "0",
    });
    el.textContent = title;
    document.body.appendChild(el);
    const height = el.offsetHeight;
    el.remove();
    return LAYOUT.TITLE_MARGIN_TOP + height + LAYOUT.TITLE_MARGIN_BOTTOM + LAYOUT.TITLE_DECORATION_HEIGHT;
  };

  for (const chapter of chapters) {
    let showTitle = true;
    const paragraphs = chapter.content
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    let pageFragments: PageFragment[] = [];
    let currentHeight = measureTitle(chapter.title);

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      let text = paragraphs[pIdx];
      let isContinuation = false;

      while (text.length > 0) {
        const shouldIndent = !isContinuation && text !== "* * *";
        const fullHeight = measureParagraph(text, shouldIndent, fontScale);

        // 如果当前整段就能放下，直接放入，避免不必要的二分测量
        if (currentHeight + fullHeight <= LAYOUT.BODY_HEIGHT) {
          pageFragments.push({
            text,
            isContinuation,
            paragraphIndex: pIdx,
          });
          currentHeight += fullHeight;
          text = "";
          break;
        }

        // 二分查找当前页还能容纳多少字符
        let low = 1;
        let high = text.length;
        let best = 0;
        while (low <= high) {
          const mid = Math.floor((low + high) / 2);
          const sub = text.substring(0, mid);
          if (
            currentHeight + measureParagraph(sub, shouldIndent, fontScale) <=
            LAYOUT.BODY_HEIGHT
          ) {
            best = mid;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }

        if (best === 0) {
          // 当前页剩余高度不足一行，结算当前页并换新页
          if (pageFragments.length === 0 && !showTitle) {
            // 极端防死循环保护：强制放入至少 1 字
            best = 1;
          } else {
            pages.push({
              chapterId: chapter.id,
              chapterTitle: chapter.title,
              showTitle,
              fragments: pageFragments,
              pageNumber: pageNumber++,
            });
            pageFragments = [];
            showTitle = false;
            currentHeight = 0;
            continue;
          }
        }

        const chunk = text.substring(0, best);
        pageFragments.push({
          text: chunk,
          isContinuation,
          paragraphIndex: pIdx,
        });
        text = text.substring(best);
        isContinuation = true;

        // 段落被切分，说明本页已满，立即翻入下一页
        if (text.length > 0) {
          pages.push({
            chapterId: chapter.id,
            chapterTitle: chapter.title,
            showTitle,
            fragments: pageFragments,
            pageNumber: pageNumber++,
          });
          pageFragments = [];
          showTitle = false;
          currentHeight = 0;
        } else {
          currentHeight += measureParagraph(chunk, shouldIndent, fontScale);
        }
      }
    }

    if (pageFragments.length > 0 || showTitle) {
      pages.push({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        showTitle,
        fragments: pageFragments,
        pageNumber: pageNumber++,
      });
    }
  }

  return pages;
};
