import { Dialog } from "@/components/Dialog";
import { Button } from "@/components/ui/button";
import { errorText } from "@/lib/cloud";
import { t, useI18n } from "@/lib/i18n";
import { LockKeyhole, X } from "lucide-react";
import { useState } from "react";

const inputClass =
  "h-9 w-full rounded-[7px] border border-[var(--mac-control-border)] bg-[var(--mac-control-bg)] px-3 text-[13px] font-normal text-[var(--mac-text)] shadow-[var(--mac-control-shadow)] outline-none focus-visible:border-[var(--mac-accent)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--mac-accent)_30%,transparent)]";

export function LoginDialog({
  onLogin,
  onClose,
}: {
  onLogin: (username: string, password: string) => Promise<void>;
  onClose: () => void;
}) {
  useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onLogin(username, password);
      setPassword("");
    } catch (caught) {
      setError(caught as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog labelledBy="login-title" describedBy="login-description" onClose={() => { if (!busy) onClose(); }} className="max-w-sm">
      <form onSubmit={submit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 px-5 pt-5 sm:px-6">
          <div>
            <p className="text-[12px] font-semibold text-[var(--mac-accent-text)]">CF-Inkwell</p>
            <h2 id="login-title" className="mt-1 text-[18px] font-semibold tracking-[-0.02em] text-[var(--mac-text)]">{t("login.title")}</h2>
            <p id="login-description" className="mt-1.5 text-[13px] leading-relaxed text-[var(--mac-text-secondary)]">{t("你的私人书房。登录后，继续写下故事。")}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={onClose} aria-label={t("login.close")}><X aria-hidden="true" /></Button>
        </header>
        <div className="space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          <label className="block space-y-1.5 text-[12px] font-semibold text-[var(--mac-text)]" htmlFor="login-username">
            <span>{t("账号")}</span>
            <input id="login-username" required data-dialog-autofocus maxLength={200} autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className={inputClass} />
          </label>
          <label className="block space-y-1.5 text-[12px] font-semibold text-[var(--mac-text)]" htmlFor="login-password">
            <span>{t("密码")}</span>
            <input id="login-password" required maxLength={1024} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
          </label>
          {error && <p role="alert" className="rounded-[8px] border border-destructive/30 bg-destructive/10 p-3 text-[13px] text-destructive">{errorText(error)}</p>}
        </div>
        <footer className="flex shrink-0 flex-col gap-3 border-t border-[var(--mac-border-soft)] bg-[color-mix(in_srgb,var(--mac-row-hover)_45%,transparent)] px-5 py-4 sm:px-6">
          <Button type="submit" disabled={busy} size="lg" className="w-full"><LockKeyhole aria-hidden="true" />{busy ? t("正在登录…") : t("进入书房")}</Button>
          <p className="text-center text-[12px] text-[var(--mac-text-tertiary)]">{t("仅限本人访问 · 不开放注册")}</p>
        </footer>
      </form>
    </Dialog>
  );
}
