import { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { ArrowLeft, ChevronsUpDown, Ellipsis, Search, FileText, Plus, Upload, Sparkles, Trash2, Loader2 } from 'lucide-react';
import { useKnowledge, type ContextualizerFactory } from '../../hooks/useKnowledge';
import { DEFAULT_LIBRARY_ID } from '../../data/db';
import { Modal } from '../ui/Modal';
import { LibraryPickerModal } from './LibraryPickerModal';
import { ActiveLibraryBar } from './ActiveLibraryBar';
import { LibraryList } from './LibraryList';
import { DocumentDetail } from './DocumentDetail';
import { NewLibraryModal } from './NewLibraryModal';
import { AddDocumentsModal } from './AddDocumentsModal';
import { EmbeddingProgress } from './EmbeddingProgress';
import { SemanticSearch } from './SemanticSearch';
import { EmbeddingModelModal } from './EmbeddingModelSelector';
import { getEmbeddingProvider } from '../../providers/registry';

type Tab = 'search' | 'documents';

/**
 * Top-level Knowledge page — replaces the flat-list prototype. Two tabs:
 *
 *   - Global search: semantic + BM25 across the active library
 *   - Documents:     3-column layout (libraries | docs | preview)
 *
 * Libraries are first-class; every document belongs to one. The active
 * library's pinned embedding model drives embedding and search.
 */
export function KnowledgePage({
  phone = false,
  getContextualizer,
}: {
  phone?: boolean;
  /** D8 Part B — App wires this from the currently active chat
   *  provider/model. Returns null when no chat model is available;
   *  embed pipeline then falls back to vanilla (with a console warning
   *  if the library opted into contextual retrieval). */
  getContextualizer?: ContextualizerFactory;
} = {}) {
  const knowledge = useKnowledge({
    ...(getContextualizer ? { getContextualizer } : {}),
  });

  const [tab, setTab] = useState<Tab>('search');
  const [newLibraryOpen, setNewLibraryOpen] = useState(false);
  const [addDocsOpen, setAddDocsOpen] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<Tab>('documents');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [libraryPickerOpen, setLibraryPickerOpen] = useState(false);
  const [libraryActionsOpen, setLibraryActionsOpen] = useState(false);
  const [confirmLibraryRemoval, setConfirmLibraryRemoval] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [actionError, setActionError] = useState('');
  const phoneList = useRef<HTMLDivElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const previewBack = useRef<HTMLButtonElement>(null);
  const previewOrigin = useRef<{ scrollTop: number; opener: HTMLButtonElement | null } | null>(null);

  useLayoutEffect(() => {
    if (!phone) return;
    if (previewId) {
      previewBack.current?.focus({ preventScroll: true });
      return;
    }
    const origin = previewOrigin.current;
    if (!origin || !phoneList.current) return;
    phoneList.current.scrollTop = origin.scrollTop;
    (origin.opener?.isConnected ? origin.opener : listHeading.current)?.focus({ preventScroll: true });
    previewOrigin.current = null;
  }, [previewId, phone]);


  const activeLibrary = knowledge.activeLibrary;

  // Default selection: first doc in the active library, reset on library change.
  const selectedDoc = useMemo(() => {
    if (knowledge.docs.length === 0) return null;
    return (
      knowledge.docs.find((d) => d.doc.id === selectedDocId) ?? knowledge.docs[0] ?? null
    );
  }, [knowledge.docs, selectedDocId]);

  const ragReady =
    Boolean(activeLibrary?.embeddingModelId) &&
    knowledge.docs.some((d) => d.status === 'full' || d.status === 'partial');

  // Handle library model rebinding from the inline "change" affordance.
  const handlePickLibraryModel = async (providerId: string, modelId: string) => {
    if (!activeLibrary) return;
    await knowledge.editLibrary(activeLibrary.id, {
      embeddingProviderId: providerId,
      embeddingModelId: modelId,
    });
    setModelPickerOpen(false);
  };

  const phoneDocs = phone
    ? knowledge.docs.filter(({ doc }) => doc.libraryId === knowledge.activeLibraryId)
    : [];
  const phonePreview = phoneDocs.find(({ doc }) => doc.id === previewId);
  const closePreview = () => {
    setPreviewId(null);
    setActionError('');
  };
  const switchLibrary = (id: string) => {
    knowledge.setActiveLibraryId(id);
    setSelectedDocId(null);
    closePreview();
    if (phoneList.current) phoneList.current.scrollTop = 0;
  };
  const closeLibraryActions = () => {
    setLibraryActionsOpen(false);
    setConfirmLibraryRemoval(false);
    setActionError('');
  };
  const removeOnPhone = async (action: () => Promise<void>, finish: () => void) => {
    if (removing) return;
    setRemoving(true);
    setActionError('');
    try {
      await action();
      finish();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not remove the item.');
    } finally {
      setRemoving(false);
    }
  };

  const search = (
    <SearchPane
      providerId={activeLibrary?.embeddingProviderId ?? null}
      modelId={activeLibrary?.embeddingModelId ?? null}
      libraries={knowledge.libraries}
      activeLibraryId={knowledge.activeLibraryId}
      ready={ragReady}
    />
  );

  return (
    <div className={phone ? 'phone-knowledge flex-1 min-h-0 min-w-0 grid-bg flex flex-col' : 'flex-1 grid-bg flex flex-col min-h-0'}>
      {phone ? (
        <>
          <div ref={phoneList} className={phonePreview ? 'hidden' : 'flex-1 min-h-0 min-w-0 overflow-y-auto px-3 py-3 space-y-3'}>
            <h1 ref={listHeading} tabIndex={-1} className="font-mono text-base">Your documents</h1>
            <div className="flex items-center gap-2 min-w-0">
              <button type="button" className="phone-min-height min-w-0 flex-1 flex items-center justify-between gap-2 border border-line px-3 py-1 text-left"
                aria-label="Switch library" onClick={() => setLibraryPickerOpen(true)}>
                <span className="min-w-0">
                  <span className="block truncate font-mono text-sm">{activeLibrary?.name ?? 'Choose a library'}</span>
                  {activeLibrary && <span className="block truncate font-mono text-[11px] text-mute">
                    {activeLibrary.embeddingModelId || 'No embedding model'}
                  </span>}
                </span>
                <ChevronsUpDown size={15} className="shrink-0 text-mute" aria-hidden="true" />
              </button>
              <button type="button" className="phone-hit border border-line" aria-label="Library actions" aria-haspopup="dialog"
                onClick={() => { setActionError(''); setLibraryActionsOpen(true); }}>
                <Ellipsis size={18} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <TabButton icon={<FileText size={13} />} label="Documents" active={phoneTab === 'documents'} onClick={() => setPhoneTab('documents')} />
              <TabButton icon={<Search size={13} />} label="Search" active={phoneTab === 'search'} onClick={() => setPhoneTab('search')} />
              <button type="button" className="phone-min-height ml-auto flex items-center gap-1 border border-accent/60 px-2.5 text-xs text-accent"
                onClick={() => setAddDocsOpen(true)}><Upload size={14} /> Add documents</button>
            </div>
            <EmbeddingProgress progress={knowledge.progress} />
            {knowledge.ingestProgress && <div role="status" className="flex flex-wrap items-center gap-2 text-xs">
              <span>{knowledge.ingestProgress}</span>
              <button className="phone-min-height" onClick={knowledge.cancelUpload}>Cancel upload</button>
            </div>}
            {knowledge.error && <p role="alert" className="break-words text-xs text-err">{knowledge.error}</p>}
            {phoneTab === 'search' ? search : (
              <DocumentsColumn
                phone
                docs={phoneDocs}
                busyDocIds={knowledge.busyDocIds}
                progressDocId={knowledge.progress?.documentId ?? null}
                selectedDocId={null}
                onSelect={(id, opener) => {
                  previewOrigin.current = { scrollTop: phoneList.current?.scrollTop ?? 0, opener };
                  setPreviewId(id);
                }}
                onAdd={() => setAddDocsOpen(true)}
                onEmbed={knowledge.embedOne}
                onRemove={knowledge.removeDoc}
                modelPinned={Boolean(activeLibrary?.embeddingModelId)}
              />
            )}
          </div>
          {phonePreview && (
            <section className="flex flex-1 flex-col min-h-0 min-w-0" aria-label="Document preview">
              <button ref={previewBack} type="button" className="phone-drawer-link self-start" onClick={closePreview}>
                <ArrowLeft size={16} /> Back to documents
              </button>
              {actionError && <p role="alert" className="px-3 text-sm text-err">{actionError}</p>}
              <DocumentDetail
                selected={phonePreview}
                busy={removing || knowledge.busyDocIds.has(phonePreview.doc.id)}
                modelPinned={Boolean(activeLibrary?.embeddingModelId)}
                onEmbed={() => knowledge.embedOne(phonePreview.doc.id)}
                onRemove={() => void removeOnPhone(() => knowledge.removeDoc(phonePreview.doc.id), () => {
                  if (previewOrigin.current) previewOrigin.current.opener = null;
                  closePreview();
                })}
              />
            </section>
          )}
          <LibraryPickerModal open={libraryPickerOpen} onClose={() => setLibraryPickerOpen(false)}
            libraries={knowledge.libraries} activeLibraryId={knowledge.activeLibraryId}
            onSelect={(id) => { if (id) switchLibrary(id); }}
            onNewLibrary={() => setNewLibraryOpen(true)} />
          <Modal open={libraryActionsOpen} title="Library actions" onClose={closeLibraryActions}>
            <div className="p-3 space-y-2">
              {actionError && <p role="alert" className="text-sm text-err">{actionError}</p>}
              {confirmLibraryRemoval && activeLibrary ? (
                <>
                  <p className="break-words text-sm">Remove {activeLibrary.name} and all its documents?</p>
                  <button className="phone-drawer-link border border-line" disabled={removing} onClick={() => setConfirmLibraryRemoval(false)}>Cancel</button>
                  <button className="phone-drawer-link border border-err/60 text-err" disabled={removing}
                    onClick={() => void removeOnPhone(() => knowledge.removeLibrary(activeLibrary.id), closeLibraryActions)}>Remove library</button>
                </>
              ) : (
                <>
                  <button className="phone-drawer-link w-full" onClick={() => { closeLibraryActions(); setNewLibraryOpen(true); }}>New library</button>
                  {activeLibrary && (
                    <>
                      <button className="phone-drawer-link w-full" onClick={() => { closeLibraryActions(); setModelPickerOpen(true); }}>
                        {activeLibrary.embeddingModelId ? 'Change embedding model' : 'Pin embedding model'}
                      </button>
                      <button className="phone-drawer-link w-full" disabled={!activeLibrary.embeddingModelId || !!knowledge.progress}
                        onClick={() => { closeLibraryActions(); void knowledge.embedAll(); }}>Embed all</button>
                      {activeLibrary.id !== DEFAULT_LIBRARY_ID && (
                        <button className="phone-drawer-link w-full text-err" disabled={!!knowledge.progress}
                          onClick={() => setConfirmLibraryRemoval(true)}>Remove library</button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </Modal>
        </>
      ) : (
        <>
          {/* Non-scrolling top region — header + status bar + tabs stay
              anchored while the body scrolls underneath. Header collapsed
              to a single row to reclaim vertical for the 3-column body —
              the nav rail already identifies the page. */}
          <div className="max-w-7xl mx-auto w-full px-6 pt-5 pb-3 space-y-3 shrink-0">
            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="font-mono text-base font-medium tracking-tight">Your documents</h1>
              <p className="font-mono text-[10px] text-mute uppercase tracking-widest">
                semantic search · per-file inspection · RAG context
              </p>
            </div>

            {/* Active library bar — brutalist manifest header, status + actions. */}
            {activeLibrary && (
              <ActiveLibraryBar
                libraries={knowledge.libraries}
                activeLibraryId={knowledge.activeLibraryId}
                onSelectLibrary={(id) => {
                  knowledge.setActiveLibraryId(id);
                  setSelectedDocId(null);
                }}
                onNewLibrary={() => setNewLibraryOpen(true)}
                onChangeModel={() => setModelPickerOpen(true)}
              />
            )}

            {/* Tabs + actions row — actions are always visible across both
                tabs so the user can add docs from the search view too. */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-1.5">
                <TabButton
                  icon={<Search size={13} />}
                  label="Global search"
                  active={tab === 'search'}
                  onClick={() => setTab('search')}
                />
                <TabButton
                  icon={<FileText size={13} />}
                  label="Documents"
                  active={tab === 'documents'}
                  onClick={() => setTab('documents')}
                />
              </div>
              <div className="flex items-center gap-2">
                {tab === 'documents' &&
                  activeLibrary &&
                  activeLibrary.embeddingModelId && (
                    <button
                      onClick={knowledge.embedAll}
                      disabled={knowledge.progress !== null}
                      className={`flex items-center gap-1 font-mono text-[11px] px-2.5 py-1.5 border transition-colors disabled:cursor-not-allowed ${
                        knowledge.progress
                          ? 'border-accent/60 text-accent bg-accent/5'
                          : 'border-line text-mute hover:text-accent hover:border-accent/40'
                      }`}
                    >
                      {knowledge.progress ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          embedding · {knowledge.progress.embedded}/{knowledge.progress.total}
                        </>
                      ) : (
                        <>
                          <Sparkles size={12} /> embed all
                        </>
                      )}
                    </button>
                  )}
                <button
                  onClick={() => setNewLibraryOpen(true)}
                  className="flex items-center gap-1 font-mono text-[11px] px-2.5 py-1.5 border border-line text-mute hover:text-accent hover:border-accent/40"
                >
                  <Plus size={12} /> New library
                </button>
                <button
                  onClick={() => setAddDocsOpen(true)}
                  className="flex items-center gap-1 font-mono text-[11px] px-2.5 py-1.5 border border-accent/60 text-accent hover:bg-accent/10"
                >
                  <Upload size={12} /> Add documents
                </button>
              </div>
            </div>

            {/* Embedding progress + error banner — visible across both tabs. */}
            <EmbeddingProgress progress={knowledge.progress} />
            {knowledge.ingestProgress && <div role="status" className="text-xs flex gap-3"><span>{knowledge.ingestProgress}</span><button onClick={knowledge.cancelUpload}>Cancel upload</button></div>}
            {knowledge.error && (
              <div className="font-mono text-[10px] text-err border border-err/40 bg-err/5 px-3 py-2">
                {knowledge.error}
              </div>
            )}
          </div>

          {/* Tab body — owns the remaining vertical so internal columns
              (libraries / docs / preview) scroll independently of the page
              header. flex-1 + min-h-0 is the canonical "fill the rest" recipe
              for a flex-column parent. */}
          <div className="max-w-7xl mx-auto w-full px-6 pb-8 flex-1 min-h-0 flex flex-col">
            {tab === 'search' ? search : (
              <div className="flex border border-line bg-surface/30 flex-1 min-h-[480px] min-w-0">
                <LibraryList
                  libraries={knowledge.libraries}
                  activeLibraryId={knowledge.activeLibraryId}
                  busyLibraryId={knowledge.busyLibraryId}
                  onSelect={(id) => {
                    knowledge.setActiveLibraryId(id);
                    setSelectedDocId(null);
                  }}
                  onNew={() => setNewLibraryOpen(true)}
                  onRemove={(id) => knowledge.removeLibrary(id)}
                  onEmbedAll={(id) => knowledge.embedAllForLibrary(id)}
                />
                <DocumentsColumn
                  docs={knowledge.docs}
                  busyDocIds={knowledge.busyDocIds}
                  progressDocId={knowledge.progress?.documentId ?? null}
                  selectedDocId={selectedDoc?.doc.id ?? null}
                  onSelect={(id) => setSelectedDocId(id)}
                  onAdd={() => setAddDocsOpen(true)}
                  onEmbed={(id) => knowledge.embedOne(id)}
                  onRemove={(id) => {
                    knowledge.removeDoc(id);
                    if (selectedDoc?.doc.id === id) setSelectedDocId(null);
                  }}
                  modelPinned={Boolean(activeLibrary?.embeddingModelId)}
                />
                <DocumentDetail
                  selected={selectedDoc}
                  busy={selectedDoc ? knowledge.busyDocIds.has(selectedDoc.doc.id) : false}
                  modelPinned={Boolean(activeLibrary?.embeddingModelId)}
                  onEmbed={() => selectedDoc && knowledge.embedOne(selectedDoc.doc.id)}
                  onRemove={() => {
                    if (!selectedDoc) return;
                    knowledge.removeDoc(selectedDoc.doc.id);
                    setSelectedDocId(null);
                  }}
                />
              </div>
            )}
          </div>

        </>
      )}

      <NewLibraryModal
        open={newLibraryOpen}
        onClose={() => setNewLibraryOpen(false)}
        defaultProviderId={null}
        defaultModelId={null}
        onCreate={(input) => knowledge.createLibrary(input)}
      />

      <AddDocumentsModal
        open={addDocsOpen}
        onClose={() => setAddDocsOpen(false)}
        libraries={knowledge.libraries}
        defaultLibraryId={knowledge.activeLibraryId}
        onUpload={knowledge.uploadFiles}
        onCancel={knowledge.cancelUpload}
        progress={knowledge.ingestProgress}
      />

      <EmbeddingModelModal
        open={modelPickerOpen}
        onClose={() => setModelPickerOpen(false)}
        activeProviderId={activeLibrary?.embeddingProviderId ?? null}
        activeModelId={activeLibrary?.embeddingModelId ?? null}
        onSelect={handlePickLibraryModel}
      />
    </div>
  );
}

function TabButton({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`phone-min-height flex items-center gap-1.5 px-3 py-1.5 border text-[12px] transition-colors ${
        active
          ? 'border-accent/60 bg-accent/10 text-text'
          : 'border-line text-mute hover:text-text'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

/**
 * Middle column — list of docs in the active library. Adding files
 * happens through the AddDocumentsModal, so this column stays focused
 * on browsing/selection. The header gets a small `+` shortcut to open
 * the modal pre-targeted to the active library.
 */
function DocumentsColumn({
  phone = false,
  docs,
  busyDocIds,
  progressDocId,
  selectedDocId,
  onSelect,
  onAdd,
  onEmbed,
  onRemove,
  modelPinned,
}: {
  phone?: boolean;
  docs: ReturnType<typeof useKnowledge>['docs'];
  busyDocIds: Set<string>;
  /** Document currently being embedded; gets a row-level spinner. */
  progressDocId: string | null;
  selectedDocId: string | null;
  onSelect: (id: string, opener: HTMLButtonElement) => void;
  onAdd: () => void;
  onEmbed: (id: string) => void;
  onRemove: (id: string) => void;
  /** Library has a model pinned; gates the per-row embed action. */
  modelPinned: boolean;
}) {
  return (
    <div className={phone ? 'flex flex-col min-w-0 border border-line' : 'flex flex-col border-r border-line min-w-[260px] w-[300px]'}>
      <div className="px-3 py-2 border-b border-line flex items-center justify-between">
        <span className="font-mono text-[10px] text-mute uppercase tracking-widest">
          documents · {docs.length}
        </span>
        {!phone && <button
          onClick={onAdd}
          title="Add documents to this library"
          className="text-mute hover:text-accent"
        >
          <Plus size={12} />
        </button>}
      </div>
      <div className={phone ? 'min-w-0' : 'flex-1 overflow-y-auto'}>
        {docs.length === 0 ? (
          <button
            onClick={onAdd}
            className="w-full px-3 py-6 font-mono text-[10px] text-mute text-center hover:bg-surface2/50 hover:text-text transition-colors"
          >
            {phone ? 'empty — tap to add documents' : 'empty — click to add documents'}
          </button>
        ) : (
          docs.map(({ doc, status, embeddedChunks }) => {
            const selected = doc.id === selectedDocId;
            const busy = busyDocIds.has(doc.id) || progressDocId === doc.id;
            const subtitle =
              status === 'partial'
                ? `${embeddedChunks}/${doc.chunkCount} embedded`
                : status === 'full'
                  ? 'embedded'
                  : status === 'none'
                    ? 'not embedded'
                    : status;
            const showEmbedAction =
              modelPinned && (status === 'none' || status === 'partial') && !busy;
            return (
              <div
                key={doc.id}
                className={`group relative border-l-2 ${
                  selected
                    ? 'border-accent bg-surface2'
                    : 'border-transparent hover:bg-surface2/50'
                }`}
              >
                <button
                  onClick={(event) => onSelect(doc.id, event.currentTarget)}
                  className="phone-min-height w-full text-left px-3 py-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0 pr-6">
                    <FileText size={12} className="text-mute shrink-0" />
                    <span className="text-[12px] text-text truncate">{doc.filename}</span>
                  </div>
                  <div className="font-mono text-[10px] text-mute mt-0.5 flex items-center gap-1">
                    <span>
                      {doc.chunkCount} chunks · {subtitle}
                    </span>
                    {busy && (
                      <Loader2 size={9} className="animate-spin text-accent" />
                    )}
                  </div>
                </button>
                {/* Hover-revealed row actions — embed (when applicable)
                    + delete. Same gesture as the library row to keep the
                    interactions consistent. */}
                {!phone && <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  {showEmbedAction && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEmbed(doc.id);
                      }}
                      title="Embed this document"
                      className="p-1 text-mute/70 hover:text-accent"
                    >
                      <Sparkles size={11} />
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(doc.id);
                    }}
                    title="Remove document"
                    disabled={busy}
                    className="p-1 text-mute/60 hover:text-err disabled:opacity-30"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/** Search tab — owns the EmbeddingProvider resolution and forwards
 *  libraries down so SemanticSearch can render scope chips. */
function SearchPane({
  providerId,
  modelId,
  libraries,
  activeLibraryId,
  ready,
}: {
  providerId: string | null;
  modelId: string | null;
  libraries: ReturnType<typeof useKnowledge>['libraries'];
  activeLibraryId: string;
  ready: boolean;
}) {
  const provider = providerId ? getEmbeddingProvider(providerId) ?? null : null;
  return (
    <SemanticSearch
      provider={provider}
      modelId={modelId}
      libraries={libraries}
      activeLibraryId={activeLibraryId}
      ready={ready}
    />
  );
}
