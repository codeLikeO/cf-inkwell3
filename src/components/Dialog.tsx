import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export function Dialog({ children, labelledBy, describedBy, onClose, className }: {
  children: ReactNode;
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef(document.activeElement as HTMLElement | null);
  const pointerOnBackdrop = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const app = document.getElementById('root');
    const focusTarget = previousFocus.current;
    const wasInert = app?.inert ?? false;
    const ariaHidden = app?.getAttribute('aria-hidden');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-dialog-autofocus]')?.focus();
    if (app) { app.inert = true; app.setAttribute('aria-hidden', 'true'); }
    return () => {
      dialog.close();
      if (app) {
        app.inert = wasInert;
        if (ariaHidden === null || ariaHidden === undefined) app.removeAttribute('aria-hidden');
        else app.setAttribute('aria-hidden', ariaHidden);
      }
      document.body.style.overflow = overflow;
      if (focusTarget?.isConnected) focusTarget.focus();
    };
  }, []);
  return createPortal(<dialog ref={ref} aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy}
    className={cn('studio-dialog m-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-[14px] border border-[var(--mac-border-soft)] bg-[var(--mac-panel-raised)] p-0 text-[var(--mac-text)] shadow-[var(--mac-shadow-popover)] outline-none', className)}
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]'
      )).filter(element => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onPointerDown={event => { pointerOnBackdrop.current = event.target === event.currentTarget; }}
    onClick={event => {
      if (pointerOnBackdrop.current && event.target === event.currentTarget) onClose();
      pointerOnBackdrop.current = false;
    }}>
    {children}
  </dialog>, document.body);
}
