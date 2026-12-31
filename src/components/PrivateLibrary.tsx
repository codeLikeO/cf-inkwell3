import { LoginDialog } from "@/components/LoginDialog";
import { t, useI18n } from "@/lib/i18n";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  errorText,
  api,
  clearCloudLibrary,
  cloudMode,
  cloudSnapshot,
  exportDrafts,
  flushCloud,
  hasPendingCloud,
  loadCloudLibrary,
  subscribeCloud,
} from "@/lib/cloud";

export interface LibraryAuth {
  cloudMode: boolean;
  ready: boolean;
  checking: boolean;
  busy: boolean;
  error: Error | null;
  openLogin: () => void;
  logout: () => Promise<void>;
}

const localAuth: LibraryAuth = {
  cloudMode: false,
  ready: true,
  checking: false,
  busy: false,
  error: null,
  openLogin: () => {},
  logout: async () => {},
};

const LibraryAuthContext = createContext<LibraryAuth>(localAuth);
export const useLibraryAuth = () => useContext(LibraryAuthContext);

export function PrivateLibrary({ children }: { children: React.ReactNode }) {
  useI18n();
  const [ready, setReady] = useState(!cloudMode);
  const [checking, setChecking] = useState(cloudMode);
  const [loginOpen, setLoginOpen] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const sync = useSyncExternalStore(subscribeCloud, cloudSnapshot);

  useEffect(() => {
    if (!cloudMode) return;
    let active = true;
    api("session")
      .then(() => loadCloudLibrary())
      .then(() => { if (active) setReady(true); })
      .catch((caught: Error) => {
        if (!active) return;
        // 首次打开且尚未登录时，直接弹出导航栏上的登录弹窗。
        if (caught instanceof ApiError && caught.code === "UNAUTHENTICATED") setLoginOpen(true);
        else setError(caught);
      })
      .finally(() => { if (active) setChecking(false); });
    const leave = (event: BeforeUnloadEvent) => {
      if (hasPendingCloud()) { event.preventDefault(); event.returnValue = ""; }
    };
    const hide = () => { if (document.visibilityState === "hidden") void flushCloud(); };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      active = false;
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  if (!cloudMode) return <>{children}</>;

  const login = async (username: string, password: string) => {
    await api("login", { method: "POST", body: JSON.stringify({ username, password }) });
    await loadCloudLibrary();
    setError(null);
    setReady(true);
    setLoginOpen(false);
  };

  const logout = async () => {
    setBusy(true);
    try {
      await flushCloud();
      if (hasPendingCloud()) return;
      await api("logout", { method: "POST" });
      clearCloudLibrary();
      setError(null);
      setLoginOpen(false);
      setReady(false);
    } catch (caught) {
      setError(caught as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <LibraryAuthContext.Provider value={{ cloudMode: true, ready, checking, busy, error, openLogin: () => setLoginOpen(true), logout }}>
      {children}
      {ready && sync.state === "error" && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-[90] flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center gap-3 rounded-[12px] border border-destructive/40 bg-[var(--mac-panel-raised)] p-3 text-[13px] shadow-[var(--mac-shadow-popover)]">
          <p className="min-w-0 flex-1 text-destructive">{t("cloud.unsaved", { message: errorText(sync.error) })}</p>
          <Button size="sm" variant="outline" onClick={exportDrafts}>{t("下载当前稿件")}</Button>
          <Button size="sm" onClick={() => void flushCloud()}>{t("重试保存")}</Button>
        </div>
      )}
      {ready && error && <div role="alert" className="fixed bottom-4 right-4 z-[90] rounded-[10px] border border-destructive bg-[var(--mac-panel-raised)] p-3 text-[13px] text-destructive shadow-[var(--mac-shadow-popover)]">{errorText(error)}</div>}
      {loginOpen && !ready && <LoginDialog onLogin={login} onClose={() => setLoginOpen(false)} />}
    </LibraryAuthContext.Provider>
  );
}
