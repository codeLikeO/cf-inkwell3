import { t, useI18n } from "@/lib/i18n";
import { COVER_THEMES, type Book } from "@/data/demo";

interface BookCoverThumbProps {
  book: Book;
  size?: "md" | "lg" | "featured" | "compact";
}

export const BookCoverThumb = ({ book, size = "md" }: BookCoverThumbProps) => {
  useI18n();
  const theme = COVER_THEMES[book.coverStyle || "ink"];
  const isLarge = size === "lg";

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-r-[6px] rounded-l-[3px] bg-gradient-to-br ${theme.bg} shadow-md transition-shadow duration-200 group-hover:shadow-lg ${
        isLarge ? "h-52 w-36" : size === "featured" ? "h-40 w-28" : size === "compact" ? "h-32 w-[90px]" : "h-44 w-[118px]"
      }`}
    >
      {/* 精装书脊折痕与高光 */}
      <div className={`absolute inset-y-0 left-0 w-3 ${theme.spine} opacity-85`} />
      <div className="absolute inset-y-0 left-3 w-[1px] bg-white/15" />
      <div className="absolute inset-y-0 left-[14px] w-[2px] bg-black/35" />

      {/* 细腻纹理光泽 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at 80% 15%, rgba(255,244,220,0.45), transparent 55%)",
        }}
      />

      {/* 烫金细边框装帧 */}
      <div
        className={`relative m-2.5 ml-5 flex h-full flex-col justify-between rounded-[2px] border ${theme.border} p-2.5`}
      >
        <div className="flex items-center justify-between">
          <span className={`line-clamp-1 text-[11px] font-medium uppercase tracking-[0.12em] ${theme.accent}`}>
            {book.genre || t("手稿")}
          </span>
          <span className={`h-1 w-1 rounded-full bg-current ${theme.accent}`} />
        </div>

        <div className="my-auto py-1">
          <h3
            className={`font-serif font-semibold leading-snug tracking-wide ${theme.text} ${
              isLarge ? "text-lg" : size === "compact" ? "text-sm" : "text-base"
            }`}
          >
            {book.title}
          </h3>
          {book.subtitle && (
            <p className={`mt-1 line-clamp-2 text-[11px] leading-snug ${theme.subtext}`}>
              {book.subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-1.5">
          <span className={`text-[11px] ${theme.subtext}`}>{t("book.by", { author: book.author })}</span>
        </div>
      </div>

      {/* 右侧微微露出的书页厚度层叠线 */}
      <div className="pointer-events-none absolute inset-y-1 right-0 w-[3px] bg-gradient-to-b from-[#ebe3d3]/75 via-[#f6f1e6]/85 to-[#ded4c1]/75 opacity-80" />
    </div>
  );
};
