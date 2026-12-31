import { useMemo, useSyncExternalStore } from 'react';
import zh from '@/locales/zh-CN.json';
import english from '@/locales/en.json';

export type Locale = 'zh-CN' | 'en';
export type MessageKey = keyof typeof zh;
const en: Record<MessageKey, string> = english;
const key = 'cf-inkwell:locale:v1';
const readLocale = (): Locale => {
  try { return localStorage.getItem(key) === 'en' ? 'en' : 'zh-CN'; } catch { return 'zh-CN'; }
};
let locale = readLocale();
const listeners = new Set<() => void>();
export const getLocale = () => locale;
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
function applyLocale(next: Locale) {
  locale = next;
  document.documentElement.lang = next;
  listeners.forEach(listener => listener());
}
export function setLocale(next: Locale) {
  try { localStorage.setItem(key, next); } catch { /* The current tab still switches if storage is unavailable. */ }
  applyLocale(next);
}
applyLocale(locale);
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) applyLocale(readLocale());
});
export function t(message: MessageKey, values: Record<string, string | number> = {}, language = locale): string {
  const template = (language === 'en' ? en : zh)[message];
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder));
}
export function useI18n() {
  const language = useSyncExternalStore(subscribe, getLocale);
  return useMemo(() => ({
    locale: language,
    setLocale,
    t: (message: MessageKey, values?: Record<string, string | number>) => t(message, values, language),
  }), [language]);
}
