import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Home,
  Image as ImageIcon,
  Info as InfoIcon,
  Layers,
  ListChecks,
  LayoutTemplate,
  LifeBuoy,
  Megaphone,
  MessagesSquare,
  Monitor,
  Palette,
  Plus,
  Quote,
  Redo2,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import {
  CUSTOM_BLOCK_LIMIT,
  CUSTOM_BLOCK_TYPES,
  createCustomBlock,
  resolvePageLayout,
  type CustomBlockType,
  type PageKey,
} from '../../shared/content';
import { api, errorMessage } from '../lib/api';
import { cloneContent, CONTENT_KEYS, useContent, type ContentMap } from '../lib/content';
import { useToast } from '../components/Toast';
import { Notice, Spinner } from '../components/ui';
import { BuilderInspector } from './BuilderInspector';
import { BuilderPreview, PREVIEW_PATHS, type PreviewDevice } from './BuilderPreview';

const PAGES: { key: PageKey; label: string; icon: LucideIcon }[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'info', label: 'Information', icon: BookOpen },
  { key: 'support', label: 'Support', icon: LifeBuoy },
  { key: 'chat', label: 'Chat', icon: MessagesSquare },
];

const DEVICES: { key: PreviewDevice; label: string; width: number; icon: LucideIcon }[] = [
  { key: 'desktop', label: 'Desktop', width: 1180, icon: Monitor },
  { key: 'tablet', label: 'Tablet', width: 768, icon: Tablet },
  { key: 'mobile', label: 'Mobile', width: 390, icon: Smartphone },
];

const BLOCK_ICONS: Record<string, LucideIcon> = {
  type: Type,
  text: Type,
  megaphone: Megaphone,
  banner: Megaphone,
  quote: Quote,
  'bar-chart': BarChart3,
  stats: BarChart3,
  info: InfoIcon,
  notice: InfoIcon,
  image: ImageIcon,
  list: ListChecks,
};

function newBlockId(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `blk-${Date.now().toString(36)}-${random}`;
}

function dragPayload(event: DragEvent): string {
  try {
    return event.dataTransfer.getData('text/plain');
  } catch {
    return '';
  }
}

export function EditorPanel() {
  const { content, refresh } = useContent();
  const { notify } = useToast();

  const [draft, setDraft] = useState<ContentMap>(() => cloneContent(content));
  const [base, setBase] = useState<ContentMap>(() => cloneContent(content));
  const draftRef = useRef(draft);
  const [history, setHistory] = useState<ContentMap[]>([]);
  const [future, setFuture] = useState<ContentMap[]>([]);
  const lastMergeRef = useRef<{ key: string; time: number } | null>(null);

  const [page, setPage] = useState<PageKey>('home');
  const [selected, setSelected] = useState<string>('home:hero');
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [dragItem, setDragItem] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState(false);

  /* Take the latest saved content when there are no local edits (first load or refresh). */
  useEffect(() => {
    if (JSON.stringify(draft) === JSON.stringify(base)) {
      const fresh = cloneContent(content);
      draftRef.current = fresh;
      setDraft(fresh);
      setBase(fresh);
      setHistory([]);
      setFuture([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  const dirtyKeys = useMemo(
    () => CONTENT_KEYS.filter((key) => JSON.stringify(draft[key]) !== JSON.stringify(base[key])),
    [draft, base],
  );
  const isDirty = dirtyKeys.length > 0;

  const pageLayout = useMemo(() => resolvePageLayout(draft.layout, page), [draft.layout, page]);

  const firstSectionKey = useCallback((pageKey: PageKey): string => {
    const layout = resolvePageLayout(draftRef.current.layout, pageKey);
    const first = layout.sections.find((section) => section.visible) ?? layout.sections[0];
    return `${pageKey}:${first?.id ?? 'hero'}`;
  }, []);

  /* ---------------------------------------------------------------- */
  /* Draft editing, history, undo / redo                              */
  /* ---------------------------------------------------------------- */

  const applyChange = useCallback(
    (fn: (next: ContentMap) => void, options?: { mergeKey?: string }) => {
      const previous = draftRef.current;
      const now = Date.now();
      const merge =
        Boolean(options?.mergeKey) &&
        lastMergeRef.current?.key === options?.mergeKey &&
        now - (lastMergeRef.current?.time ?? 0) < 900;

      if (!merge) {
        setHistory((items) => [...items.slice(-59), cloneContent(previous)]);
      }
      lastMergeRef.current = options?.mergeKey ? { key: options.mergeKey, time: now } : null;
      setFuture([]);

      const next = cloneContent(previous);
      fn(next);
      draftRef.current = next;
      setDraft(next);
      setJustSaved(false);
      setSaveError(null);
    },
    [],
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    const current = draftRef.current;
    setHistory(history.slice(0, -1));
    setFuture((items) => [cloneContent(current), ...items].slice(0, 60));
    const restored = cloneContent(previous);
    draftRef.current = restored;
    setDraft(restored);
    lastMergeRef.current = null;
    setJustSaved(false);
    setSaveError(null);
  }, [history]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    const current = draftRef.current;
    setFuture(future.slice(1));
    setHistory((items) => [...items.slice(-59), cloneContent(current)]);
    const restored = cloneContent(next);
    draftRef.current = restored;
    setDraft(restored);
    lastMergeRef.current = null;
    setJustSaved(false);
    setSaveError(null);
  }, [future]);

  const discard = useCallback(() => {
    if (!isDirty) return;
    if (!window.confirm('Discard all unsaved changes?')) return;
    const fresh = cloneContent(base);
    draftRef.current = fresh;
    setDraft(fresh);
    setHistory([]);
    setFuture([]);
    lastMergeRef.current = null;
    setJustSaved(false);
    setSaveError(null);
  }, [base, isDirty]);

  const saveAll = useCallback(async () => {
    if (saving || dirtyKeys.length === 0) return;
    setSaving(true);
    setSaveError(null);
    try {
      const snapshot = cloneContent(draftRef.current);
      const keys = [...dirtyKeys];
      for (const key of keys) {
        await api<{ message: string }>(`/admin/content/${key}`, { method: 'PUT', body: snapshot[key] });
      }
      setBase(snapshot);
      setHistory([]);
      setFuture([]);
      lastMergeRef.current = null;
      setJustSaved(true);
      notify(`Saved ${keys.length} ${keys.length === 1 ? 'part' : 'parts'} of your website.`);
      await refresh();
    } catch (err) {
      const message = errorMessage(err);
      setSaveError(message);
      notify(message, 'error');
    } finally {
      setSaving(false);
    }
  }, [dirtyKeys, notify, refresh, saving]);

  /* Unsaved changes guard + keyboard shortcuts. */
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      const target = event.target as HTMLElement | null;
      const editing = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
      if (key === 's') {
        event.preventDefault();
        void saveAll();
        return;
      }
      if (editing) return;
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (key === 'y') {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, saveAll, undo]);

  /* ---------------------------------------------------------------- */
  /* Navigation and selection                                         */
  /* ---------------------------------------------------------------- */

  const handleSelect = useCallback(
    (key: string) => {
      setSelected(key);
      const prefix = key.split(':')[0];
      if (prefix === 'home' || prefix === 'info' || prefix === 'support' || prefix === 'chat') {
        setPage((current) => (current === prefix ? current : (prefix as PageKey)));
      }
    },
    [],
  );

  const selectPage = (nextPage: PageKey) => {
    setPage(nextPage);
    setSelected(firstSectionKey(nextPage));
    setSaveError(null);
  };

  /* ---------------------------------------------------------------- */
  /* Layout actions                                                   */
  /* ---------------------------------------------------------------- */

  const toggleSection = (id: string) => {
    applyChange((next) => {
      const target = next.layout[page].sections.find((section) => section.id === id);
      if (target) target.visible = !target.visible;
    });
  };

  const reorderSections = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    applyChange((next) => {
      const list = next.layout[page].sections;
      const from = list.findIndex((section) => section.id === sourceId);
      const to = list.findIndex((section) => section.id === targetId);
      if (from < 0 || to < 0) return;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
    });
  };

  const reorderCustom = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    applyChange((next) => {
      const list = next.layout[page].custom;
      const from = list.findIndex((block) => block.id === sourceId);
      const to = list.findIndex((block) => block.id === targetId);
      if (from < 0 || to < 0) return;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
    });
  };

  const removeCustom = (id: string) => {
    applyChange((next) => {
      const list = next.layout[page].custom;
      const index = list.findIndex((block) => block.id === id);
      if (index >= 0) list.splice(index, 1);
    });
    if (selected === `custom:${id}`) setSelected(firstSectionKey(page));
  };

  const addBlock = (type: CustomBlockType) => {
    const layout = resolvePageLayout(draftRef.current.layout, page);
    if (layout.custom.length >= CUSTOM_BLOCK_LIMIT) {
      notify(`This page already has ${CUSTOM_BLOCK_LIMIT} custom blocks. Remove one before adding another.`, 'info');
      return;
    }
    const id = newBlockId();
    applyChange((next) => {
      next.layout[page].custom.push(createCustomBlock(type, id));
    });
    setSelected(`custom:${id}`);
    notify(`Added a new ${type === 'banner' ? 'call to action' : type} block.`);
  };

  /* Drag and drop: outline order and palette blocks. */
  const startDrag = (event: DragEvent<HTMLElement>, payload: string) => {
    setDragItem(payload);
    event.dataTransfer.effectAllowed = 'move';
    try {
      event.dataTransfer.setData('text/plain', payload);
    } catch {
      // Some browsers restrict dataTransfer during synthetic drags; dragItem still works.
    }
  };

  const dropOnSection = (event: DragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault();
    const payload = dragPayload(event) || dragItem || '';
    setDragItem(null);
    if (payload.startsWith('section:')) reorderSections(payload.slice('section:'.length), targetId);
  };

  const dropOnCustom = (event: DragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault();
    const payload = dragPayload(event) || dragItem || '';
    setDragItem(null);
    if (payload.startsWith('block:')) reorderCustom(payload.slice('block:'.length), targetId);
  };

  const dropOnStage = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    const payload = dragPayload(event) || dragItem || '';
    setDragItem(null);
    setDragOverStage(false);
    if (payload.startsWith('palette:')) addBlock(payload.slice('palette:'.length) as CustomBlockType);
  };

  const activeDevice = DEVICES.find((item) => item.key === device) ?? DEVICES[0];
  const selectedBlockOnPage =
    selected.startsWith('custom:') &&
    !pageLayout.custom.some((block) => block.id === selected.slice('custom:'.length));

  return (
    <div className="editor-panel builder-shell">
      <div className="builder-topbar">
        <div className="builder-heading">
          <span className="builder-eyebrow">
            <Sparkles size={13} aria-hidden="true" /> Live visual builder
          </span>
          <h2>Website builder</h2>
          <p>
            Click a block in the preview to edit it. Reorder or hide sections on the left, add new blocks, and change
            the whole look in <strong>Theme &amp; style</strong>.
          </p>
        </div>

        <div className="builder-toolbar">
          <div className="builder-status" aria-live="polite">
            {isDirty ? (
              <span className="dirty-pill">
                <span aria-hidden="true" />
                {dirtyKeys.length} unsaved {dirtyKeys.length === 1 ? 'part' : 'parts'}
              </span>
            ) : justSaved ? (
              <span className="saved-pill">
                <CheckCircle2 size={14} aria-hidden="true" /> Saved — your site is updated
              </span>
            ) : (
              <span className="saved-pill">
                <CheckCircle2 size={14} aria-hidden="true" /> All changes saved
              </span>
            )}
          </div>

          <div className="builder-toolbar-row">
            <div className="builder-device-toggle" role="group" aria-label="Preview size">
              {DEVICES.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={device === item.key ? 'active' : ''}
                    onClick={() => setDevice(item.key)}
                    aria-pressed={device === item.key}
                    aria-label={`${item.label} preview`}
                    title={`${item.label} preview`}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div className="builder-history" role="group" aria-label="Edit history">
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={undo}
                disabled={history.length === 0 || saving}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={redo}
                disabled={future.length === 0 || saving}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo2 size={16} aria-hidden="true" />
              </button>
            </div>

            <a href={PREVIEW_PATHS[page]} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              <ExternalLink size={15} aria-hidden="true" /> Open live page
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={discard}
              disabled={!isDirty || saving}
            >
              <RotateCcw size={15} aria-hidden="true" /> Discard
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm builder-save"
              onClick={() => void saveAll()}
              disabled={!isDirty || saving}
            >
              {saving ? <Spinner size={15} /> : <Save size={15} aria-hidden="true" />}
              {saving ? 'Saving…' : isDirty ? `Save changes (${dirtyKeys.length})` : 'Saved'}
            </button>
          </div>
        </div>
      </div>

      {saveError && (
        <Notice tone="danger" className="form-notice">
          {saveError}
        </Notice>
      )}

      <div className="builder-grid">
        <aside className="builder-sidebar" aria-label="Pages, sections, and blocks">
          <div className="builder-side-group">
            <p className="builder-side-label">Pages</p>
            <div className="builder-page-tabs">
              {PAGES.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`builder-page-tab${page === item.key ? ' active' : ''}`}
                    onClick={() => selectPage(item.key)}
                    aria-pressed={page === item.key}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="builder-side-group builder-outline-group">
            <div className="builder-side-head">
              <p className="builder-side-label">Sections on this page</p>
              <span className="builder-side-hint">Drag to reorder</span>
            </div>
            <div className="builder-outline">
              {pageLayout.sections.map((section, index) => {
                const key = `${page}:${section.id}`;
                return (
                  <div
                    key={section.id}
                    className={`builder-outline-row${selected === key ? ' active' : ''}${!section.visible ? ' is-hidden' : ''}`}
                    draggable
                    onDragStart={(event) => startDrag(event, `section:${section.id}`)}
                    onDragEnd={() => setDragItem(null)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => dropOnSection(event, section.id)}
                  >
                    <span className="builder-drag" title="Drag to reorder" aria-hidden="true">
                      <GripVertical size={14} />
                    </span>
                    <button
                      type="button"
                      className="builder-outline-main"
                      onClick={() => setSelected(key)}
                      aria-current={selected === key ? 'true' : undefined}
                    >
                      <span className="builder-outline-num">{String(index + 1).padStart(2, '0')}</span>
                      <span className="builder-outline-name">{section.label}</span>
                    </button>
                    <button
                      type="button"
                      className="builder-row-icon"
                      onClick={() => toggleSection(section.id)}
                      aria-label={section.visible ? `Hide ${section.label}` : `Show ${section.label}`}
                      title={section.visible ? 'Hide section' : 'Show section'}
                    >
                      {section.visible ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                    </button>
                  </div>
                );
              })}
            </div>

            {pageLayout.custom.length > 0 && (
              <>
                <p className="builder-side-label builder-side-sub">Your blocks</p>
                <div className="builder-outline">
                  {pageLayout.custom.map((block) => {
                    const info = CUSTOM_BLOCK_TYPES.find((item) => item.type === block.type);
                    const Icon = BLOCK_ICONS[block.type] ?? Type;
                    const key = `custom:${block.id}`;
                    return (
                      <div
                        key={block.id}
                        className={`builder-outline-row custom${selected === key ? ' active' : ''}`}
                        draggable
                        onDragStart={(event) => startDrag(event, `block:${block.id}`)}
                        onDragEnd={() => setDragItem(null)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => dropOnCustom(event, block.id)}
                      >
                        <span className="builder-drag" title="Drag to reorder" aria-hidden="true">
                          <GripVertical size={14} />
                        </span>
                        <button
                          type="button"
                          className="builder-outline-main"
                          onClick={() => setSelected(key)}
                          aria-current={selected === key ? 'true' : undefined}
                        >
                          <span className="builder-outline-block-icon">
                            <Icon size={14} aria-hidden="true" />
                          </span>
                          <span className="builder-outline-name">{block.title || info?.label || 'Custom block'}</span>
                        </button>
                        <button
                          type="button"
                          className="builder-row-icon danger"
                          onClick={() => removeCustom(block.id)}
                          aria-label={`Delete block ${block.title || info?.label || ''}`}
                          title="Delete block"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {selectedBlockOnPage && (
              <p className="builder-side-note">The selected block is no longer on this page. Pick another block.</p>
            )}
          </div>

          <div className="builder-side-group">
            <div className="builder-side-head">
              <p className="builder-side-label">Add a block</p>
              <span className="builder-side-hint">
                {pageLayout.custom.length}/{CUSTOM_BLOCK_LIMIT}
              </span>
            </div>
            <div className="builder-snippets">
              {CUSTOM_BLOCK_TYPES.map((item) => {
                const Icon = BLOCK_ICONS[item.icon] ?? Type;
                const disabled = pageLayout.custom.length >= CUSTOM_BLOCK_LIMIT;
                return (
                  <button
                    key={item.type}
                    type="button"
                    className="builder-snippet"
                    onClick={() => addBlock(item.type)}
                    disabled={disabled}
                    draggable={!disabled}
                    onDragStart={(event) => startDrag(event, `palette:${item.type}`)}
                    onDragEnd={() => setDragItem(null)}
                    title={`${item.description} Click to add, or drag it onto the preview.`}
                  >
                    <span className="builder-snippet-icon">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{item.label}</strong>
                      <small>{item.description}</small>
                    </span>
                    <Plus size={14} className="builder-snippet-plus" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            <p className="builder-side-note">Click a block to add it, or drag it onto the preview.</p>
          </div>

          <div className="builder-side-group">
            <p className="builder-side-label">Site &amp; style</p>
            <div className="builder-site-links">
              <button
                type="button"
                className={`builder-side-link${selected === 'theme' ? ' active' : ''}`}
                onClick={() => setSelected('theme')}
              >
                <Palette size={15} aria-hidden="true" />
                <span>
                  <strong>Theme &amp; style</strong>
                  <small>Colours, fonts, layout</small>
                </span>
              </button>
              <button
                type="button"
                className={`builder-side-link${selected === 'site:header' ? ' active' : ''}`}
                onClick={() => setSelected('site:header')}
              >
                <LayoutTemplate size={15} aria-hidden="true" />
                <span>
                  <strong>Header &amp; menu</strong>
                  <small>Brand, links, announcement</small>
                </span>
              </button>
              <button
                type="button"
                className={`builder-side-link${selected === 'site:footer' ? ' active' : ''}`}
                onClick={() => setSelected('site:footer')}
              >
                <Layers size={15} aria-hidden="true" />
                <span>
                  <strong>Footer</strong>
                  <small>Email, headings, badge</small>
                </span>
              </button>
            </div>
          </div>
        </aside>

        <section
          className={`builder-stage${dragOverStage ? ' drop-ready' : ''}`}
          aria-label="Live website preview"
          onDragOver={(event) => {
            if ((dragItem ?? '').startsWith('palette:')) {
              event.preventDefault();
              setDragOverStage(true);
            }
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverStage(false);
          }}
          onDrop={dropOnStage}
        >
          <div className="builder-browser-bar">
            <span className="builder-browser-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="builder-url">{PREVIEW_PATHS[page]}</span>
            <span className="builder-device-tag">
              {activeDevice.label} · {activeDevice.width}px
            </span>
          </div>
          <BuilderPreview
            draft={draft}
            page={page}
            device={device}
            selected={selected}
            onSelect={handleSelect}
          />
          {dragOverStage && (
            <div className="builder-drop-hint" aria-hidden="true">
              <Plus size={18} /> Drop to add this block to the page
            </div>
          )}
        </section>

        <aside className="builder-inspector" aria-label="Block settings">
          <BuilderInspector
            draft={draft}
            page={page}
            selected={selected}
            update={applyChange}
            onSelect={handleSelect}
            makeId={newBlockId}
          />
        </aside>
      </div>
    </div>
  );
}

