import { Dialog } from "@/components/Dialog";
import { t, useI18n, type MessageKey } from "@/lib/i18n";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BookCoverStyle, COVER_THEMES } from "@/data/demo";
import { createNewBook } from "@/lib/storage";
import { Check, X } from "lucide-react";

const COVER_KEYS: BookCoverStyle[] = ["ink", "forest", "burgundy", "indigo", "ochre"];

const fieldClass = "h-9 w-full rounded-[7px] border border-[var(--mac-control-border)] bg-[var(--mac-control-bg)] px-3 text-[13px] text-[var(--mac-text)] shadow-[var(--mac-control-shadow)] outline-none placeholder:text-[var(--mac-text-tertiary)] focus-visible:border-[var(--mac-accent)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--mac-accent)_30%,transparent)]";

interface CreateBookDialogProps {
  onClose: () => void;
  onCreated: (bookId: number) => void;
}

export const CreateBookDialog = ({ onClose, onCreated }: CreateBookDialogProps) => {
  useI18n();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [author, setAuthor] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [coverStyle, setCoverStyle] = useState<BookCoverStyle>("forest");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const created = createNewBook({
      title,
      subtitle,
      author: author ?? "",
      description,
      coverStyle,
    });
    onCreated(created.id);
  };

  return (
    <Dialog labelledBy="create-book-title" describedBy="create-book-description" onClose={onClose} className="max-w-xl">
      <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--mac-border-soft)] px-5 py-4 sm:px-6">
          <div>
            <h2 id="create-book-title" className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--mac-text)]">{t("新建作品手稿")}</h2>
            <p id="create-book-description" className="mt-1 text-[12px] text-[var(--mac-text-secondary)]">{t("create.description")}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={t("关闭弹窗")}><X aria-hidden="true" /></Button>
        </header>
        <div className="space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="space-y-1.5">
            <label htmlFor="book-title" className="text-[12px] font-semibold text-[var(--mac-text)]">{t("作品书名 *")}</label>
            <input id="book-title" required data-dialog-autofocus maxLength={300} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("例如：山海来信")} className={fieldClass} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="book-subtitle" className="text-[12px] font-semibold text-[var(--mac-text)]">{t("副标题（选填）")}</label>
              <input id="book-subtitle" maxLength={300} value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder={t("例如：南方雨季手记")} className={fieldClass} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="book-author" className="text-[12px] font-semibold text-[var(--mac-text)]">{t("作者署名")}</label>
              <input id="book-author" maxLength={200} value={author ?? t("匿名作者")} onChange={(event) => setAuthor(event.target.value)} placeholder={t("笔名")} className={fieldClass} />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-[12px] font-semibold text-[var(--mac-text)]">{t("装帧布面色系")}</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {COVER_KEYS.map((key) => {
                const theme = COVER_THEMES[key];
                const selected = coverStyle === key;
                return (
                  <button key={key} type="button" aria-pressed={selected} onClick={() => setCoverStyle(key)}
                    className={selected
                      ? "relative flex min-h-16 flex-col items-center justify-center gap-2 rounded-[9px] border border-[var(--mac-accent)] bg-[var(--mac-accent-soft)] p-2 text-[12px] font-medium text-[var(--mac-accent-text)] outline-none transition-colors"
                      : "relative flex min-h-16 flex-col items-center justify-center gap-2 rounded-[9px] border border-[var(--mac-border)] bg-[var(--mac-panel)] p-2 text-[12px] text-[var(--mac-text-secondary)] outline-none transition-colors hover:bg-[var(--mac-row-hover)]"}>
                    <span aria-hidden="true" className={"h-5 w-8 rounded-[3px] bg-gradient-to-br " + theme.bg} />
                    {t(theme.name as MessageKey)}
                    {selected && <Check aria-hidden="true" className="absolute right-1.5 top-1.5 h-3 w-3" />}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <label htmlFor="book-description" className="text-[12px] font-semibold text-[var(--mac-text)]">{t("故事导语")}</label>
            <textarea id="book-description" rows={3} maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t("简短写下这部作品的灵感、基调或核心悬念…")} className="w-full resize-y rounded-[7px] border border-[var(--mac-control-border)] bg-[var(--mac-control-bg)] px-3 py-2 text-[13px] leading-relaxed text-[var(--mac-text)] shadow-[var(--mac-control-shadow)] outline-none placeholder:text-[var(--mac-text-tertiary)] focus-visible:border-[var(--mac-accent)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--mac-accent)_30%,transparent)]" />
          </div>
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-[var(--mac-border-soft)] bg-[color-mix(in_srgb,var(--mac-row-hover)_45%,transparent)] px-5 py-3 sm:px-6">
          <Button type="button" variant="outline" onClick={onClose}>{t("取消")}</Button>
          <Button type="submit" disabled={!title.trim()}>{t("创建并开始写作")}</Button>
        </footer>
      </form>
    </Dialog>
  );
};
