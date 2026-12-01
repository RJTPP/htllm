import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { countWorkspaceFiles } from '../../data/workspace';
import type { Folder, Thread } from '../../providers/types';

export type DrawerItem = { thread: Thread } | { folder: Folder };

type Action = 'menu' | 'move' | 'rename' | 'delete';

export function DrawerItemActions({ item, folders, locked, onBack, onMove, onRename, onDelete }: {
  item: DrawerItem;
  folders: Folder[];
  locked: boolean;
  onBack: () => void;
  onMove: (id: string, folder: string | null) => void | Promise<void>;
  onRename: (id: string, title: string) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const thread = 'thread' in item ? item.thread : null;
  const id = 'thread' in item ? item.thread.id : item.folder.id;
  const title = 'thread' in item ? item.thread.title || 'New thread' : item.folder.name;
  const workspace = thread?.mode === 'workspace';
  const [action, setAction] = useState<Action>('menu');
  const [draft, setDraft] = useState(title);
  const [fileCount, setFileCount] = useState<number | 'unavailable' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (action === 'rename') input.current?.focus();
    else heading.current?.focus();
  }, [action]);

  useEffect(() => {
    if (!workspace || action !== 'delete') return;
    let active = true;
    countWorkspaceFiles(id).then(
      (count) => { if (active) setFileCount(count); },
      () => { if (active) setFileCount('unavailable'); },
    );
    return () => { active = false; };
  }, [action, id, workspace]);

  const apply = async (operation: () => void | Promise<void>) => {
    if (busy || (thread && locked)) return;
    setBusy(true);
    setError('');
    try {
      await operation();
      onBack();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The change could not be saved.');
      setBusy(false);
    }
  };

  const show = (next: Action) => {
    setError('');
    setAction(next);
  };

  return (
    <section className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2" aria-label={thread ? 'Chat actions' : 'Folder actions'}>
      <button className="phone-drawer-link" disabled={busy} onClick={() => action === 'menu' ? onBack() : show('menu')}>
        <ArrowLeft size={16} /> {action === 'menu' ? 'Back to chats' : 'Back to actions'}
      </button>
      <h2 ref={heading} tabIndex={-1} className="px-3 font-mono text-sm break-words">{title}</h2>
      {error && <p role="alert" className="px-3 text-sm text-err">{error}</p>}
      {action === 'menu' && (
        <div className="grid">
          {thread && <button className="phone-drawer-link" disabled={locked} onClick={() => show('move')}>Move to folder</button>}
          <button className="phone-drawer-link" disabled={Boolean(thread && locked)} onClick={() => show('rename')}>Rename</button>
          <button className="phone-drawer-link text-err" disabled={Boolean(thread && locked)} onClick={() => show('delete')}>Delete</button>
        </div>
      )}
      {action === 'move' && thread && (
        <div className="grid">
          <button className="phone-drawer-link" disabled={busy || locked || !thread.folderId} onClick={() => void apply(() => onMove(id, null))}>Ungrouped</button>
          {folders.map((folder) => (
            <button key={folder.id} className="phone-drawer-link break-all" disabled={busy || locked || thread.folderId === folder.id}
              onClick={() => void apply(() => onMove(id, folder.id))}>{folder.name}</button>
          ))}
          {!folders.length && <p className="px-3 text-sm text-mute">Create a folder from the chat list.</p>}
        </div>
      )}
      {action === 'rename' && (
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim()) void apply(() => onRename(id, draft.trim()));
        }}>
          <label className="block text-sm" htmlFor="drawer-item-name">{thread ? 'Chat name' : 'Folder name'}</label>
          <input id="drawer-item-name" ref={input} className="w-full border border-line bg-bg p-2 text-base"
            value={draft} onChange={(event) => setDraft(event.target.value)} />
          <button className="phone-drawer-link border border-line" disabled={!draft.trim() || busy || Boolean(thread && locked)}>Save name</button>
        </form>
      )}
      {action === 'delete' && (
        <div className="space-y-2">
          <p className="px-3 text-sm">
            {thread ? 'Delete this chat?' : 'Delete this folder? Its chats will become ungrouped.'}
            {workspace && (
              fileCount === null ? ' Checking Workspace files…' :
                typeof fileCount === 'number' ? ` This also deletes ${fileCount} Workspace file${fileCount === 1 ? '' : 's'}.` :
                  ' This also deletes its Workspace files.'
            )}
          </p>
          <button className="phone-drawer-link border border-err/60 text-err"
            disabled={busy || Boolean(thread && locked) || (workspace && fileCount === null)}
            onClick={() => void apply(() => onDelete(id))}>
            {thread ? 'Delete chat' : 'Delete folder'}
          </button>
        </div>
      )}
    </section>
  );
}
