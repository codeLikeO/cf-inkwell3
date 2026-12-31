import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "@/components/ThemeProvider";
import { useLibraryAuth } from "@/components/PrivateLibrary";
import { Button } from "@/components/ui/button";
import { t, useI18n } from "@/lib/i18n";
import { cloudMode, errorText } from "@/lib/cloud";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { Bookshelf } from "./pages/Bookshelf";
import { Feather, LockKeyhole, LogOut } from "lucide-react";

// 编辑器与阅读器只在进入对应页面时加载（含 page-flip 翻页引擎与分页排版代码）。
const Editor = lazy(() => import("./pages/Editor").then((module) => ({ default: module.Editor })));
const Reader = lazy(() => import("./pages/Reader").then((module) => ({ default: module.Reader })));

const Navigation = ({ alwaysVisible = false }: { alwaysVisible?: boolean }) => {
  useI18n();
  const location = useLocation();
  const auth = useLibraryAuth();

  if (!alwaysVisible && (location.pathname.startsWith("/read/") || location.pathname.startsWith("/editor/"))) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <nav
        aria-label={t("主导航")}
        className="mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-4 rounded-[14px] border border-[var(--mac-border-soft)] bg-[color-mix(in_srgb,var(--mac-window)_78%,transparent)] px-3 shadow-[0_1px_2px_rgba(24,24,28,0.06),0_8px_24px_rgba(24,24,28,0.05)] backdrop-blur-2xl backdrop-saturate-150 transition-colors sm:px-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="flex min-h-9 shrink-0 items-center gap-2.5 rounded-[8px] text-[var(--mac-text)] focus-visible:outline-none"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[var(--mac-accent)] text-[var(--mac-on-accent)] shadow-[0_1px_3px_rgba(40,32,20,0.28)]">
              <Feather aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="-tracking-[0.01em] text-[14px] font-semibold">CF-Inkwell</span>
          </Link>

          <span aria-hidden="true" className="hidden h-4 w-px bg-[var(--mac-border-soft)] sm:block" />
          <span className="hidden items-center gap-1.5 text-[12px] text-[var(--mac-text-secondary)] sm:inline-flex">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--mac-green)]" />
            {cloudMode ? t("私人书房 · 云端存档") : t("本地书房 · 自动存档")}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <ThemeToggle />
          <LanguageSwitch className="h-8 w-8 min-w-8 rounded-[7px]" />
          {auth.cloudMode && (auth.ready ? (
            <Button
              size="sm"
              variant="ghost"
              className="ml-1 rounded-[7px] px-2.5 text-[12px] text-[var(--mac-text-secondary)] hover:text-[var(--mac-text)]"
              onClick={() => void auth.logout()}
              disabled={auth.busy}
              title={t("保存后退出登录")}
            >
              <LogOut aria-hidden="true" />
              {t("退出")}
            </Button>
          ) : (
            <Button
              size="sm"
              className="ml-1 rounded-[7px] px-3 text-[12px]"
              onClick={auth.openLogin}
              disabled={auth.checking}
            >
              <LockKeyhole aria-hidden="true" />
              {t("登录")}
            </Button>
          ))}
        </div>
      </nav>
    </header>
  );
};

const LoginGate = () => {
  useI18n();
  const auth = useLibraryAuth();

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-6xl items-center justify-center px-4 py-10 sm:px-6">
      <section className="w-full max-w-md rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel)] p-6 text-center shadow-[var(--mac-shadow-panel)] sm:p-8">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--mac-accent-soft)] text-[var(--mac-accent-text)]">
          <Feather aria-hidden="true" className="h-5 w-5" />
        </span>
        <p className="mt-4 text-[12px] font-semibold text-[var(--mac-accent-text)]">CF-Inkwell</p>
        <h1 className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[var(--mac-text)]">{t("login.title")}</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--mac-text-secondary)]">{t("你的私人书房。登录后，继续写下故事。")}</p>
        {auth.checking ? (
          <p role="status" className="mt-6 rounded-[8px] bg-[var(--mac-row-hover)] p-3 text-[13px] text-[var(--mac-text-secondary)]">{t("正在连接书房…")}</p>
        ) : (
          <>
            {auth.error && <p role="alert" className="mt-5 rounded-[8px] border border-destructive/30 bg-destructive/10 p-3 text-[13px] text-destructive">{errorText(auth.error)}</p>}
            <Button size="lg" className="mt-6 w-full" onClick={auth.openLogin}>
              <LockKeyhole aria-hidden="true" />
              {t("登录")}
            </Button>
          </>
        )}
        <p className="mt-4 text-[12px] text-[var(--mac-text-tertiary)]">{t("仅限本人访问 · 不开放注册")}</p>
      </section>
    </main>
  );
};

const App = () => {
  useI18n();
  const { isDark } = useTheme();
  const auth = useLibraryAuth();
  const locked = auth.cloudMode && !auth.ready;

  return (
    <div className="min-h-screen bg-[var(--mac-canvas)] text-[var(--mac-text)] transition-colors duration-300">
      <BrowserRouter>
        {locked ? (
          <>
            <Navigation alwaysVisible />
            <LoginGate />
          </>
        ) : (
          <>
            <Navigation />
            <Suspense fallback={
              <div role="status" className="flex min-h-[calc(100dvh-64px)] items-center justify-center text-sm text-muted-foreground">
                {t("正在加载稿件…")}
              </div>
            }>
              <Routes>
                <Route path="/" element={<Bookshelf />} />
                <Route path="/editor/:id" element={<Editor dark={isDark} />} />
                <Route path="/read/:id" element={<Reader />} />
              </Routes>
            </Suspense>
          </>
        )}
      </BrowserRouter>
    </div>
  );
};

export default App;
