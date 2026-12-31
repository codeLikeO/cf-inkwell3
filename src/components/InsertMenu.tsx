import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Minus, Quote, Sparkles } from 'lucide-react';
import { Button } from './ui/button';
import { useI18n } from '@/lib/i18n';

export function InsertMenu({ onInsert }: { onInsert: (before: string, after?: string) => void }) {
  const { t } = useI18n();
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const initialFocus = useRef(0);
  const actions = [
    { label: t('插入文学直角引号'), icon: Quote, before: '「', after: '」' },
    { label: t('插入破折号'), icon: Minus, before: '——' },
    { label: t('插入场景分隔星标'), icon: Sparkles, before: '\n\n* * *\n\n' },
  ];

  useEffect(() => {
    if (!open) return;
    items.current[initialFocus.current]?.focus();
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return <div ref={root} className="relative"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <Button ref={trigger} variant="ghost" size="sm" className="h-11 gap-1.5"
      aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => { initialFocus.current = 0; setOpen(value => !value); }}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); initialFocus.current = event.key === 'ArrowUp' ? actions.length - 1 : 0; setOpen(true);
        }
      }}>
      <Quote aria-hidden="true" />{t('editor.insert')}<ChevronDown aria-hidden="true" className="h-3 w-3" />
    </Button>
    {open && <div id={id} role="menu" aria-label={t('editor.insert')} className="absolute right-0 top-full z-50 mt-1.5 min-w-56 rounded-[10px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel-raised)] p-1 shadow-[var(--mac-shadow-popover)]"
      onKeyDown={event => {
        const index = items.current.indexOf(document.activeElement as HTMLButtonElement);
        let next: number;
        if (event.key === 'ArrowDown') next = (index + 1) % actions.length;
        else if (event.key === 'ArrowUp') next = (index - 1 + actions.length) % actions.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = actions.length - 1;
        else if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); event.preventDefault(); return; }
        else return;
        event.preventDefault(); items.current[next]?.focus();
      }}>
      {actions.map((action, index) => <button key={action.before} role="menuitem" type="button" tabIndex={-1}
        ref={element => { items.current[index] = element; }}
        className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2.5 text-left text-[13px] text-[var(--mac-text)] outline-none hover:bg-[var(--mac-accent)] hover:text-[var(--mac-on-accent)] focus:bg-[var(--mac-accent)] focus:text-[var(--mac-on-accent)] focus-visible:outline-none"
        onClick={() => { setOpen(false); onInsert(action.before, action.after); }}>
        <action.icon aria-hidden="true" className="h-3.5 w-3.5" />{action.label}
      </button>)}
    </div>}
  </div>;
}
