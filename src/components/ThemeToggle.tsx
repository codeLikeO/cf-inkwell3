import { useTheme } from "@/components/ThemeProvider";
import { t, useI18n } from "@/lib/i18n";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  useI18n();
  const { isDark, toggleTheme } = useTheme();
  const label = t(isDark ? "theme.switchLight" : "theme.switchDark");
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 min-w-8 rounded-[7px] text-[var(--mac-text-secondary)] hover:text-[var(--mac-text)]"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      {isDark ? <Sun aria-hidden="true" className="!size-[17px]" /> : <Moon aria-hidden="true" className="!size-[17px]" />}
    </Button>
  );
}
