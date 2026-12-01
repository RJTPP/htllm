import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Database, HardDrive, MessageCircle, Settings, X } from 'lucide-react';
import type { NavPage } from './NavRail';
import { RepositoryLink } from '../ui/RepositoryLink';

// A browser can skip transitionend when a transition gets interrupted.
const EXIT_FALLBACK_MS = 200;

export function MobileDrawer({ page, onNavigate, onSettings, onClose, children }: {
  page: NavPage;
  onNavigate: (page: NavPage) => void;
  onSettings: () => void;
  onClose: () => void;
  children: (dismiss: (after: () => void) => void) => ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const finishRef = useRef<(() => void) | null>(null);
  const exitTimer = useRef<number | undefined>(undefined);

  const dismiss = (after?: () => void) => {
    if (finishRef.current) return;
    const finish = () => {
      window.clearTimeout(exitTimer.current);
      finishRef.current = null;
      onClose();
      after?.();
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    finishRef.current = finish;
    setVisible(false);
    exitTimer.current = window.setTimeout(finish, EXIT_FALLBACK_MS);
  };

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    if (!dialog) return;
    dialog.showModal();
    closeRef.current?.focus();
    // Commit the offscreen style after showModal makes the dialog renderable.
    panelRef.current?.getBoundingClientRect();
    setVisible(true);
    return () => {
      window.clearTimeout(exitTimer.current);
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id="mobile-navigation"
      aria-label="App navigation"
      className="phone-drawer"
      data-visible={visible || undefined}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onTransitionEnd={(event) => {
        if (!visible && event.target === panelRef.current && event.propertyName === 'transform') finishRef.current?.();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]')]
          .filter((element) => element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable.at(-1);
        if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      onClickCapture={(event) => {
        if (finishRef.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <div aria-hidden="true" className="phone-drawer-backdrop" onClick={() => dismiss()} />
      <div ref={panelRef} className="phone-drawer-body">
        <header className="flex items-center justify-between border-b border-line px-3">
          <span className="font-mono text-sm">ht<span className="text-accent">&lt;llm&gt;</span></span>
          <button ref={closeRef} type="button" aria-label="Close navigation" className="phone-hit" onClick={() => dismiss()}>
            <X size={18} />
          </button>
        </header>
        <button className="phone-drawer-link" aria-current={page === 'chat' ? 'page' : undefined} onClick={() => dismiss(() => onNavigate('chat'))}>
          <MessageCircle size={16} /> Chat
        </button>
        <button className="phone-drawer-link" aria-current={page === 'knowledge' ? 'page' : undefined} onClick={() => dismiss(() => onNavigate('knowledge'))}>
          <Database size={16} /> Knowledge
        </button>
        {children(dismiss)}
        <nav aria-label="Utilities" className="shrink-0 border-t border-line flex flex-wrap">
          <RepositoryLink className="phone-drawer-link w-full border-b border-line" />
          <button className="phone-drawer-link flex-1" aria-current={page === 'storage' ? 'page' : undefined} onClick={() => dismiss(() => onNavigate('storage'))}>
            <HardDrive size={16} /> Storage
          </button>
          <button className="phone-drawer-link flex-1" onClick={() => dismiss(onSettings)}><Settings size={16} /> Settings</button>
        </nav>
      </div>
    </dialog>
  );
}
