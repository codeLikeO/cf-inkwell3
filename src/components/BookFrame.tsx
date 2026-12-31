import React from "react";
import { PAPER_THEME_STYLES } from "@/components/PaperPage";
import { ReaderPaperTheme } from "@/lib/storage";

interface BookFrameProps {
  children: React.ReactNode;
  dualView?: boolean;
  theme?: ReaderPaperTheme;
  isFlipping?: boolean;
}

export const BookFrame: React.FC<BookFrameProps> = ({
  children,
  dualView = true,
  theme = "parchment",
  isFlipping = false,
}) => {
  const palette = PAPER_THEME_STYLES[theme];

  return (
    <div
      className={`relative flex h-[840px] ${
        dualView ? "w-[1160px]" : "w-[580px]"
      } rounded-[6px] transition-shadow duration-500 ${
        isFlipping ? "shadow-[0_36px_90px_-18px_rgba(10,10,12,0.52)]" : "shadow-desk"
      }`}
    >
      {/* 精装硬壳封面底板（四周微微探出 8px，呈现实体硬精装书本的封面边沿） */}
      <div
        className="pointer-events-none absolute -inset-x-[10px] -inset-y-[8px] -z-10 rounded-[10px] shadow-2xl transition-colors duration-300"
        style={{
          backgroundColor: palette.coverEdge,
          boxShadow:
            "0 28px 64px -16px rgba(10, 10, 12, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
        }}
      />

      {/* 左侧书页厚度纸层堆叠效果（双页模式时左右两侧都呈现纸页切口） */}
      {dualView && (
        <div
          className="pointer-events-none absolute -left-[6px] top-[3px] bottom-[3px] w-[7px] rounded-l-[2px]"
          style={{
            background:
              theme === "midnight"
                ? "repeating-linear-gradient(90deg, #3b3b3e 0px, #3b3b3e 1px, #27272a 1px, #27272a 2px)"
                : "repeating-linear-gradient(90deg, #eeeeef 0px, #eeeeef 1px, #d2d2d8 1px, #d2d2d8 2px)",
            boxShadow: "inset -2px 0 3px rgba(0,0,0,0.18)",
          }}
        />
      )}

      {/* 右侧书页厚度纸层堆叠效果 */}
      <div
        className="pointer-events-none absolute -right-[6px] top-[3px] bottom-[3px] w-[7px] rounded-r-[2px]"
        style={{
          background:
            theme === "midnight"
              ? "repeating-linear-gradient(90deg, #27272a 0px, #27272a 1px, #3b3b3e 1px, #3b3b3e 2px)"
              : "repeating-linear-gradient(90deg, #d2d2d8 0px, #d2d2d8 1px, #eeeeef 1px, #eeeeef 2px)",
          boxShadow: "inset 2px 0 3px rgba(0,0,0,0.18)",
        }}
      />

      {/* 底部书口微弱厚边 */}
      <div
        className="pointer-events-none absolute -bottom-[4px] left-[2px] right-[2px] h-[4px] rounded-b-[2px] opacity-80"
        style={{
          background:
            theme === "midnight"
              ? "linear-gradient(to bottom, #333336, #242427)"
              : "linear-gradient(to bottom, #e4e4e8, #c9c9d0)",
        }}
      />

      {/* 真实书脊中缝立体凹槽阴影 */}
      {dualView && (
        <div
          className="pointer-events-none absolute left-1/2 top-0 bottom-0 z-20 w-10 -translate-x-1/2"
          style={{
            background:
              theme === "midnight"
                ? "linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.28) 38%, rgba(0,0,0,0.62) 50%, rgba(0,0,0,0.26) 62%, transparent 100%)"
                : "linear-gradient(90deg, transparent 0%, rgba(30,30,34,0.08) 34%, rgba(25,25,28,0.24) 50%, rgba(30,30,34,0.08) 66%, transparent 100%)",
          }}
        />
      )}

      {/* 书页承载区 */}
      <div
        className="relative h-full w-full overflow-hidden rounded-[4px]"
        style={{ backgroundColor: palette.pageBg }}
      >
        {children}
      </div>
    </div>
  );
};
