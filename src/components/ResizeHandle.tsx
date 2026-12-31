import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { useI18n } from '@/lib/i18n';

interface ResizeHandleProps {
  label: string;
  controls: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  onReset: () => void;
}

export function ResizeHandle({ label, controls, value, min, max, onChange, onReset }: ResizeHandleProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; value: number; moved: boolean } | null>(null);
  const wasDrag = useRef(false);
  const change = (next: number) => onChange(Math.min(max, Math.max(min, next)));

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return <div ref={root} className="relative z-20 w-2 shrink-0"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); handle.current?.focus(); event.stopPropagation(); }
    }}>
    <div ref={handle} role="separator" tabIndex={0} aria-orientation="vertical"
      aria-label={label} aria-controls={controls}
      aria-valuemin={Math.round(min)} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)}
      aria-valuetext={t('layout.width', { width: Math.round(value) })}
      title={t('layout.resizeHint')}
      className={`group flex h-full w-1.5 touch-none cursor-col-resize select-none items-center justify-center outline-none transition-colors focus-visible:bg-[color-mix(in_srgb,var(--mac-accent)_20%,transparent)] ${dragging ? 'bg-[color-mix(in_srgb,var(--mac-accent)_28%,transparent)]' : 'bg-transparent hover:bg-[color-mix(in_srgb,var(--mac-accent)_16%,transparent)]'}`}
      onPointerDown={event => {
        if (event.button !== 0) return;
        event.preventDefault(); event.currentTarget.focus(); setOpen(false);
        drag.current = { x: event.clientX, value, moved: false };
        wasDrag.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        if (!drag.current) return;
        const delta = event.clientX - drag.current.x;
        if (Math.abs(delta) > 3) drag.current.moved = true;
        if (drag.current.moved) { setDragging(true); change(drag.current.value + delta); }
      }}
      onPointerUp={event => {
        wasDrag.current = drag.current?.moved ?? false;
        drag.current = null; setDragging(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => {
        if (drag.current) change(drag.current.value);
        drag.current = null; wasDrag.current = true; setDragging(false);
      }}
      onLostPointerCapture={() => { drag.current = null; setDragging(false); }}
      onClick={() => { if (!wasDrag.current) setOpen(old => !old); }}
      onDoubleClick={() => { onReset(); setOpen(false); }}
      onKeyDown={event => {
        const step = event.shiftKey ? 40 : 16;
        if (event.key === 'ArrowLeft') change(value - step);
        else if (event.key === 'ArrowRight') change(value + step);
        else if (event.key === 'Home') change(min);
        else if (event.key === 'End') change(max);
        else if (event.key === 'Enter' || event.key === ' ') setOpen(old => !old);
        else return;
        event.preventDefault();
      }}>
      <span aria-hidden="true" className="h-8 w-[3px] rounded-full bg-[var(--mac-border)] group-hover:bg-[var(--mac-accent)] group-focus-visible:bg-[var(--mac-accent)]" />
    </div>
    {open && <div role="group" aria-label={label} className="absolute left-full top-1/2 ml-2 w-52 -translate-y-1/2 rounded-[10px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel-raised)] p-3 text-[13px] text-[var(--mac-text)] shadow-[var(--mac-shadow-popover)]">
      <p className="mb-2 text-xs text-muted-foreground">{label}</p>
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="icon" aria-label={t('layout.narrower')} disabled={value <= min} onClick={() => change(value - 32)}><Minus /></Button>
        <span className="tabular-nums">{t('layout.width', { width: Math.round(value) })}</span>
        <Button variant="outline" size="icon" aria-label={t('layout.wider')} disabled={value >= max} onClick={() => change(value + 32)}><Plus /></Button>
      </div>
      <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={onReset}><RotateCcw />{t('layout.reset')}</Button>
    </div>}
  </div>;
}
