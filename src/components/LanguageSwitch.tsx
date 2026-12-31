import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return <Button type="button" variant="ghost" size="icon" className={cn('h-8 w-8 shrink-0 rounded-[7px] text-[12px] font-semibold text-current', className)}
    aria-label={t('language.switch')} title={t('language.current')}
    onClick={() => setLocale(locale === 'en' ? 'zh-CN' : 'en')}>
    <span aria-hidden="true">{locale === 'en' ? '中' : 'EN'}</span>
  </Button>;
}
