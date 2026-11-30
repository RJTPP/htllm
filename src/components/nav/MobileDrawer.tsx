import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, Database, HardDrive, Settings, X } from 'lucide-react';
import type { NavPage } from './NavRail';

export function MobileDrawer({ page, onNavigate, onSettings, onClose, children }: {
  page: NavPage;
  onNavigate: (page: NavPage) => void;
  onSettings: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    if (!dialog) return;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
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
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')]
          .filter((element) => element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable.at(-1);
        if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="phone-drawer-body">
        <header className="flex items-center justify-between border-b border-line px-3">
          <span className="font-mono text-sm">ht<span className="text-accent">&lt;llm&gt;</span></span>
          <button ref={closeRef} type="button" aria-label="Close navigation" className="phone-hit" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {page !== 'chat' && (
          <button className="phone-drawer-link" onClick={() => onNavigate('chat')}><ArrowLeft size={16} /> Back to chat</button>
        )}
        <button className="phone-drawer-link" aria-current={page === 'knowledge' ? 'page' : undefined} onClick={() => onNavigate('knowledge')}>
          <Database size={16} /> Knowledge
        </button>
        {children}
        <nav aria-label="Utilities" className="shrink-0 border-t border-line flex flex-wrap">
          <button className="phone-drawer-link flex-1" aria-current={page === 'storage' ? 'page' : undefined} onClick={() => onNavigate('storage')}>
            <HardDrive size={16} /> Storage
          </button>
          <button className="phone-drawer-link flex-1" onClick={onSettings}><Settings size={16} /> Settings</button>
        </nav>
      </div>
    </dialog>
  );
}
