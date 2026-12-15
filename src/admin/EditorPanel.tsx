import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Home,
  LayoutTemplate,
  LifeBuoy,
  MessagesSquare,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import {
  cloneContent,
  CONTENT_KEYS,
  useContent,
  type ContentKey,
  type ContentMap,
} from '../lib/content';
import { useToast } from '../components/Toast';
import { Notice, Spinner } from '../components/ui';

const TABS: {
  key: ContentKey;
  label: string;
  shortLabel: string;
  hint: string;
  preview: string;
  icon: LucideIcon;
}[] = [
  {
    key: 'site',
    label: 'Brand & navigation',
    shortLabel: 'brand',
    hint: 'Name, logo mark, accent colour, announcement bar, footer, and menu labels.',
    preview: '/',
    icon: LayoutTemplate,
  },
  {
    key: 'home',
    label: 'Home page',
    shortLabel: 'home page',
    hint: 'Hero, stats, features, steps, and the closing call to action.',
    preview: '/',
    icon: Home,
  },
  {
    key: 'info',
    label: 'Information page',
    shortLabel: 'info page',
    hint: 'Intro, side notes, information sections, and the contact panel.',
    preview: '/info',
    icon: BookOpen,
  },
  {
    key: 'support',
    label: 'Support page',
    shortLabel: 'support page',
    hint: 'Headings, FAQ entries, ticket wording, and sign-in prompt.',
    preview: '/support',
    icon: LifeBuoy,
  },
  {
    key: 'chat',
    label: 'Chat page',
    shortLabel: 'chat page',
    hint: 'Titles, room names and descriptions, house rules, and composer text.',
    preview: '/chat',
    icon: MessagesSquare,
  },
];

const NAV_FIELDS: { key: keyof ContentMap['site']['nav']; label: string }[] = [
  { key: 'home', label: 'Home link' },
  { key: 'info', label: 'Information link' },
  { key: 'support', label: 'Support link' },
  { key: 'chat', label: 'Chat link' },
  { key: 'account', label: 'Account link' },
  { key: 'admin', label: 'Admin link' },
  { key: 'login', label: 'Sign-in button' },
  { key: 'register', label: 'Join button' },
  { key: 'logout', label: 'Sign-out button' },
];

const FEATURE_ICON_OPTIONS = [
  { value: 'messages', label: 'Chat bubbles' },
  { value: 'life-buoy', label: 'Life buoy' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'waves', label: 'Waves' },
  { value: 'shield', label: 'Shield' },
  { value: 'book-open', label: 'Open book' },
];

/* ------------------------------------------------------------------ */
/* Small field helpers                                                 */
/* ------------------------------------------------------------------ */

function EditorField({
  label,
  value,
  onChange,
  hint,
  placeholder,
  maxLength,
  textarea = false,
  rows = 3,
  optional = false,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  placeholder?: string;
  maxLength?: number;
  textarea?: boolean;
  rows?: number;
  optional?: boolean;
  className?: string;
}) {
  return (
    <label className={`editor-field ${className}`}>
      <span className="editor-label">
        {label}
        {optional && <span className="optional"> (optional)</span>}
      </span>
      {textarea ? (
        <textarea
          className="textarea-control"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={rows}
          maxLength={maxLength}
        />
      ) : (
        <input
          className="text-control"
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
        />
      )}
      {hint && <span className="editor-hint">{hint}</span>}
    </label>
  );
}

function EditorSelect({
  label,
  value,
  options,
  onChange,
  hint,
  className = '',
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`editor-field ${className}`}>
      <span className="editor-label">{label}</span>
      <select className="select-control" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <span className="editor-hint">{hint}</span>}
    </label>
  );
}

function EditorGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="editor-group">
      <div className="editor-group-head">
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      <div className="editor-grid">{children}</div>
    </section>
  );
}

function ListHead({
  title,
  description,
  count,
  max,
  addLabel,
  onAdd,
}: {
  title: string;
  description?: string;
  count: number;
  max: number;
  addLabel: string;
  onAdd: () => void;
}) {
  return (
    <div className="editor-list-head">
      <div>
        <h3>
          {title}
          <span className="editor-count">
            {count} / {max}
          </span>
        </h3>
        {description && <p>{description}</p>}
      </div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onAdd} disabled={count >= max}>
        <Plus size={14} aria-hidden="true" />
        {addLabel}
      </button>
    </div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-btn icon-btn-sm remove-btn" onClick={onClick} aria-label={label} title={label}>
      <Trash2 size={15} aria-hidden="true" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Main editor                                                         */
/* ------------------------------------------------------------------ */

export function EditorPanel() {
  const { content, refresh } = useContent();
  const { notify } = useToast();

  const [draft, setDraft] = useState<ContentMap>(() => cloneContent(content));
  const [base, setBase] = useState<ContentMap>(() => cloneContent(content));
  const [tab, setTab] = useState<ContentKey>('site');
  const [saving, setSaving] = useState<ContentKey | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<ContentKey | null>(null);

  /* If no edits are pending, take the latest saved content (first load or refresh). */
  useEffect(() => {
    if (JSON.stringify(draft) === JSON.stringify(base)) {
      const fresh = cloneContent(content);
      setDraft(fresh);
      setBase(fresh);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  const dirtyKeys = useMemo(
    () => CONTENT_KEYS.filter((key) => JSON.stringify(draft[key]) !== JSON.stringify(base[key])),
    [draft, base],
  );
  const isDirty = dirtyKeys.includes(tab);
  const currentTab = TABS.find((item) => item.key === tab) ?? TABS[0];
  const d = draft;

  useEffect(() => {
    if (dirtyKeys.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirtyKeys.length]);

  const update = (fn: (next: ContentMap) => void) => {
    setJustSaved(null);
    setSaveError(null);
    setDraft((previous) => {
      const next = cloneContent(previous);
      fn(next);
      return next;
    });
  };

  const resetTab = () => {
    setDraft((previous) => {
      const next = cloneContent(previous);
      Object.assign(next, { [tab]: cloneContent(base[tab]) });
      return next;
    });
    setSaveError(null);
    setJustSaved(null);
  };

  const saveTab = async () => {
    if (!isDirty || saving) return;
    const key = tab;
    setSaving(key);
    setSaveError(null);
    try {
      const data = await api<{ message: string }>(`/admin/content/${key}`, {
        method: 'PUT',
        body: draft[key],
      });
      setBase((previous) => {
        const next = cloneContent(previous);
        Object.assign(next, { [key]: cloneContent(draft[key]) });
        return next;
      });
      setJustSaved(key);
      notify(data.message || 'Changes saved.');
      await refresh();
    } catch (err) {
      const message = errorMessage(err);
      setSaveError(message);
      notify(message, 'error');
    } finally {
      setSaving(null);
    }
  };

  const selectTab = (key: ContentKey) => {
    setTab(key);
    setSaveError(null);
  };

  const addFaq = () =>
    update((next) => {
      if (next.support.faqs.length < 10) {
        next.support.faqs.push({ q: 'New question', a: 'Write a clear answer here.' });
      }
    });

  return (
    <div className="editor-panel">
      <div className="panel-head editor-head">
        <div>
          <h2>Website editor</h2>
          <p>
            Change every word, the accent colour, and even the room names. Pick a section, edit it, then save that
            section. Unsaved edits stay while you move between these editor tabs.
          </p>
        </div>
        <div className="editor-head-actions">
          <a href={currentTab.preview} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
            <ExternalLink size={15} aria-hidden="true" /> Open live page
          </a>
        </div>
      </div>

      <div className="editor-tabs" role="tablist" aria-label="Website sections">
        {TABS.map((item) => {
          const Icon = item.icon;
          const dirty = dirtyKeys.includes(item.key);
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`editor-tab${tab === item.key ? ' active' : ''}`}
              onClick={() => selectTab(item.key)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{item.label}</span>
              {dirty && <span className="dirty-dot" title="Unsaved changes" aria-label="Unsaved changes" />}
            </button>
          );
        })}
      </div>

      <div className="editor-bar">
        <div>
          <strong>{currentTab.label}</strong>
          <p>{currentTab.hint}</p>
        </div>
        <div className="editor-bar-actions">
          {dirtyKeys.length > 0 && (
            <span className="dirty-pill">
              <span aria-hidden="true" />
              {dirtyKeys.length} unsaved {dirtyKeys.length === 1 ? 'section' : 'sections'}
            </span>
          )}
          {justSaved === tab && !isDirty && (
            <span className="saved-pill">
              <CheckCircle2 size={14} aria-hidden="true" /> Saved
            </span>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={resetTab} disabled={!isDirty || Boolean(saving)}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void saveTab()} disabled={!isDirty || Boolean(saving)}>
            {saving ? <Spinner size={15} /> : <Save size={15} aria-hidden="true" />}
            {saving ? 'Saving…' : `Save ${currentTab.shortLabel}`}
          </button>
        </div>
      </div>

      {saveError && (
        <Notice tone="danger" className="form-notice">
          {saveError}
        </Notice>
      )}

      <div className="editor-body" role="tabpanel">
        {tab === 'site' && (
          <>
            <EditorGroup title="Brand identity" description="The name, mark, tagline, and contact details used across the site.">
              <EditorField
                label="Site name"
                value={d.site.brand.name}
                onChange={(value) => update((next) => { next.site.brand.name = value; })}
                maxLength={40}
              />
              <EditorField
                label="Logo mark"
                value={d.site.brand.mark}
                onChange={(value) => update((next) => { next.site.brand.mark = value; })}
                maxLength={2}
                hint="One or two characters, like N or NW. This appears in the logo square."
              />
              <EditorField
                label="Small header label"
                value={d.site.brand.kicker}
                onChange={(value) => update((next) => { next.site.brand.kicker = value; })}
                maxLength={30}
                hint="The tiny line beside the site name in the header."
              />
              <EditorField
                label="Tagline"
                value={d.site.brand.tagline}
                onChange={(value) => update((next) => { next.site.brand.tagline = value; })}
                textarea
                rows={2}
                maxLength={180}
                hint="Used in the footer, the hero visual, and the sign-in screen."
              />
              <div className="editor-field">
                <span className="editor-label">Accent colour</span>
                <div className="color-input-row">
                  <input
                    type="color"
                    className="color-swatch"
                    value={/^#[0-9a-fA-F]{6}$/.test(d.site.brand.accent) ? d.site.brand.accent : '#18c4b0'}
                    onChange={(event) => update((next) => { next.site.brand.accent = event.target.value; })}
                    aria-label="Pick accent colour"
                  />
                  <input
                    type="text"
                    className="text-control"
                    value={d.site.brand.accent}
                    onChange={(event) => update((next) => { next.site.brand.accent = event.target.value; })}
                    maxLength={7}
                    placeholder="#18c4b0"
                    aria-label="Accent colour hex code"
                  />
                </div>
                <span className="editor-hint">
                  Used for buttons, highlights, and links. Use a six-digit hex code, like #18c4b0. Save, then refresh
                  the page to see it everywhere.
                </span>
              </div>
              <EditorField
                label="Support email"
                value={d.site.brand.supportEmail}
                onChange={(value) => update((next) => { next.site.brand.supportEmail = value; })}
                maxLength={160}
                hint="Shown as an email link in the footer."
              />
              <EditorField
                label="Footer text"
                value={d.site.brand.footerText}
                onChange={(value) => update((next) => { next.site.brand.footerText = value; })}
                maxLength={200}
                className="span-2"
                hint="The small line at the very bottom of every page."
              />
            </EditorGroup>

            <EditorGroup title="Announcement bar" description="The thin strip above the header on every page.">
              <label className="editor-toggle span-2">
                <input
                  type="checkbox"
                  checked={d.site.brand.announcementEnabled}
                  onChange={(event) => update((next) => { next.site.brand.announcementEnabled = event.target.checked; })}
                />
                <span className="switch-track" aria-hidden="true">
                  <span />
                </span>
                <span className="editor-toggle-text">
                  <strong>Show the announcement bar</strong>
                  <small>Turn this off to hide the strip without deleting its text.</small>
                </span>
              </label>
              <EditorField
                label="Announcement text"
                value={d.site.brand.announcement}
                onChange={(value) => update((next) => { next.site.brand.announcement = value; })}
                textarea
                rows={2}
                maxLength={200}
                className="span-2"
              />
            </EditorGroup>

            <EditorGroup title="Footer headings" description="The headings and small badge in the footer.">
              <EditorField
                label="First column heading"
                value={d.site.footer.exploreTitle}
                onChange={(value) => update((next) => { next.site.footer.exploreTitle = value; })}
                maxLength={30}
              />
              <EditorField
                label="Second column heading"
                value={d.site.footer.spaceTitle}
                onChange={(value) => update((next) => { next.site.footer.spaceTitle = value; })}
                maxLength={30}
              />
              <EditorField
                label="Footer badge"
                value={d.site.footer.badge}
                onChange={(value) => update((next) => { next.site.footer.badge = value; })}
                maxLength={60}
                className="span-2"
              />
            </EditorGroup>

            <EditorGroup title="Menu labels" description="Rename every link and button in the header, mobile menu, and footer.">
              {NAV_FIELDS.map((item) => (
                <EditorField
                  key={item.key}
                  label={item.label}
                  value={d.site.nav[item.key]}
                  onChange={(value) => update((next) => { next.site.nav[item.key] = value; })}
                  maxLength={24}
                />
              ))}
            </EditorGroup>
          </>
        )}

        {tab === 'home' && (
          <>
            <EditorGroup title="Hero" description="The first thing visitors read. The highlighted phrase uses the accent colour.">
              <EditorField
                label="Eyebrow line"
                value={d.home.hero.eyebrow}
                onChange={(value) => update((next) => { next.home.hero.eyebrow = value; })}
                maxLength={80}
                className="span-2"
              />
              <EditorField
                label="Headline"
                value={d.home.hero.title}
                onChange={(value) => update((next) => { next.home.hero.title = value; })}
                maxLength={80}
              />
              <EditorField
                label="Highlighted phrase"
                value={d.home.hero.highlight}
                onChange={(value) => update((next) => { next.home.hero.highlight = value; })}
                maxLength={80}
              />
              <EditorField
                label="Subtitle"
                value={d.home.hero.subtitle}
                onChange={(value) => update((next) => { next.home.hero.subtitle = value; })}
                textarea
                rows={3}
                maxLength={320}
                className="span-2"
              />
              <EditorField
                label="Primary button label"
                value={d.home.hero.primaryLabel}
                onChange={(value) => update((next) => { next.home.hero.primaryLabel = value; })}
                maxLength={40}
              />
              <EditorField
                label="Primary button link"
                value={d.home.hero.primaryHref}
                onChange={(value) => update((next) => { next.home.hero.primaryHref = value; })}
                maxLength={200}
                hint="A path like /register, /support, or /info. Full https:// links open in a new tab."
              />
              <EditorField
                label="Secondary button label"
                value={d.home.hero.secondaryLabel}
                onChange={(value) => update((next) => { next.home.hero.secondaryLabel = value; })}
                maxLength={40}
              />
              <EditorField
                label="Secondary button link"
                value={d.home.hero.secondaryHref}
                onChange={(value) => update((next) => { next.home.hero.secondaryHref = value; })}
                maxLength={200}
                hint="Leave a label empty to hide that button."
              />
              <EditorField
                label="Small note under the buttons"
                value={d.home.hero.trustText}
                onChange={(value) => update((next) => { next.home.hero.trustText = value; })}
                maxLength={140}
                className="span-2"
              />
            </EditorGroup>

            <section className="editor-group">
              <ListHead
                title="Stats band"
                description="Short proof points under the hero. The three circles next to the note are decorative."
                count={d.home.stats.length}
                max={4}
                addLabel="Add stat"
                onAdd={() =>
                  update((next) => {
                    if (next.home.stats.length < 4) next.home.stats.push({ value: 'New stat', label: 'Describe it' });
                  })
                }
              />
              {d.home.stats.length === 0 && <p className="editor-empty">No stats yet. Add one if you want this band to show.</p>}
              <div className="editor-list">
                {d.home.stats.map((stat, index) => (
                  <div key={index} className="editor-item">
                    <div className="editor-item-head">
                      <span className="editor-item-title">Stat {index + 1}</span>
                      <RemoveButton label={`Remove stat ${index + 1}`} onClick={() => update((next) => { next.home.stats.splice(index, 1); })} />
                    </div>
                    <div className="editor-grid">
                      <EditorField
                        label="Value"
                        value={stat.value}
                        onChange={(value) => update((next) => { next.home.stats[index].value = value; })}
                        maxLength={24}
                      />
                      <EditorField
                        label="Label"
                        value={stat.label}
                        onChange={(value) => update((next) => { next.home.stats[index].label = value; })}
                        maxLength={90}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <EditorGroup title="Features intro" description="The heading above the feature cards.">
              <EditorField
                label="Eyebrow line"
                value={d.home.featuresIntro.eyebrow}
                onChange={(value) => update((next) => { next.home.featuresIntro.eyebrow = value; })}
                maxLength={80}
              />
              <EditorField
                label="Heading"
                value={d.home.featuresIntro.title}
                onChange={(value) => update((next) => { next.home.featuresIntro.title = value; })}
                maxLength={100}
              />
              <EditorField
                label="Subtitle"
                value={d.home.featuresIntro.subtitle}
                onChange={(value) => update((next) => { next.home.featuresIntro.subtitle = value; })}
                textarea
                rows={2}
                maxLength={260}
                className="span-2"
              />
            </EditorGroup>

            <section className="editor-group">
              <ListHead
                title="Feature cards"
                description="The first three features also appear as chips around the hero visual."
                count={d.home.features.length}
                max={6}
                addLabel="Add feature"
                onAdd={() =>
                  update((next) => {
                    if (next.home.features.length < 6) {
                      next.home.features.push({
                        icon: 'sparkles',
                        title: 'New feature',
                        text: 'Describe what makes this special.',
                      });
                    }
                  })
                }
              />
              <div className="editor-list">
                {d.home.features.map((feature, index) => (
                  <div key={index} className="editor-item">
                    <div className="editor-item-head">
                      <span className="editor-item-title">Feature {index + 1}</span>
                      <RemoveButton label={`Remove feature ${index + 1}`} onClick={() => update((next) => { next.home.features.splice(index, 1); })} />
                    </div>
                    <div className="editor-grid">
                      <EditorSelect
                        label="Icon"
                        value={feature.icon}
                        options={FEATURE_ICON_OPTIONS}
                        onChange={(value) => update((next) => { next.home.features[index].icon = value; })}
                      />
                      <EditorField
                        label="Title"
                        value={feature.title}
                        onChange={(value) => update((next) => { next.home.features[index].title = value; })}
                        maxLength={50}
                      />
                      <EditorField
                        label="Text"
                        value={feature.text}
                        onChange={(value) => update((next) => { next.home.features[index].text = value; })}
                        textarea
                        rows={3}
                        maxLength={220}
                        className="span-2"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <EditorGroup title="Steps intro" description="The heading above the numbered steps.">
              <EditorField
                label="Eyebrow line"
                value={d.home.stepsIntro.eyebrow}
                onChange={(value) => update((next) => { next.home.stepsIntro.eyebrow = value; })}
                maxLength={80}
              />
              <EditorField
                label="Heading"
                value={d.home.stepsIntro.title}
                onChange={(value) => update((next) => { next.home.stepsIntro.title = value; })}
                maxLength={100}
              />
            </EditorGroup>

            <section className="editor-group">
              <ListHead
                title="Steps"
                description="Numbered automatically from top to bottom."
                count={d.home.steps.length}
                max={5}
                addLabel="Add step"
                onAdd={() =>
                  update((next) => {
                    if (next.home.steps.length < 5) next.home.steps.push({ title: 'New step', text: 'Explain this step.' });
                  })
                }
              />
              <div className="editor-list">
                {d.home.steps.map((step, index) => (
                  <div key={index} className="editor-item">
                    <div className="editor-item-head">
                      <span className="editor-item-title">Step {index + 1}</span>
                      <RemoveButton label={`Remove step ${index + 1}`} onClick={() => update((next) => { next.home.steps.splice(index, 1); })} />
                    </div>
                    <div className="editor-grid">
                      <EditorField
                        label="Title"
                        value={step.title}
                        onChange={(value) => update((next) => { next.home.steps[index].title = value; })}
                        maxLength={60}
                      />
                      <EditorField
                        label="Text"
                        value={step.text}
                        onChange={(value) => update((next) => { next.home.steps[index].text = value; })}
                        textarea
                        rows={3}
                        maxLength={240}
                        className="span-2"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <EditorGroup title="Closing call to action" description="The large banner at the bottom of the home page.">
              <EditorField
                label="Eyebrow line"
                value={d.home.cta.eyebrow}
                onChange={(value) => update((next) => { next.home.cta.eyebrow = value; })}
                maxLength={80}
              />
              <EditorField
                label="Button label"
                value={d.home.cta.primaryLabel}
                onChange={(value) => update((next) => { next.home.cta.primaryLabel = value; })}
                maxLength={40}
              />
              <EditorField
                label="Heading"
                value={d.home.cta.title}
                onChange={(value) => update((next) => { next.home.cta.title = value; })}
                maxLength={110}
                className="span-2"
              />
              <EditorField
                label="Text"
                value={d.home.cta.text}
                onChange={(value) => update((next) => { next.home.cta.text = value; })}
                textarea
                rows={2}
                maxLength={260}
                className="span-2"
              />
              <EditorField
                label="Button link"
                value={d.home.cta.primaryHref}
                onChange={(value) => update((next) => { next.home.cta.primaryHref = value; })}
                maxLength={200}
                className="span-2"
                hint="A path like /register or /support."
              />
            </EditorGroup>
          </>
        )}

        {tab === 'info' && (
          <>
            <EditorGroup title="Page heading" description="The top of the information page.">
              <EditorField
                label="Eyebrow line"
                value={d.info.eyebrow}
                onChange={(value) => update((next) => { next.info.eyebrow = value; })}
                maxLength={60}
              />
              <EditorField
                label="Title"
                value={d.info.title}
                onChange={(value) => update((next) => { next.info.title = value; })}
                maxLength={110}
              />
              <EditorField
                label="Intro"
                value={d.info.intro}
                onChange={(value) => update((next) => { next.info.intro = value; })}
                textarea
                rows={3}
                maxLength={360}
                className="span-2"
              />
            </EditorGroup>

            <EditorGroup title="Side notes" description="The small contents card and help card beside the sections.">
              <EditorField
                label="Contents heading"
                value={d.info.tocTitle}
                onChange={(value) => update((next) => { next.info.tocTitle = value; })}
                maxLength={40}
              />
              <EditorField
                label="Help link label"
                value={d.info.helpLink}
                onChange={(value) => update((next) => { next.info.helpLink = value; })}
                maxLength={40}
              />
              <EditorField
                label="Help card title"
                value={d.info.helpTitle}
                onChange={(value) => update((next) => { next.info.helpTitle = value; })}
                maxLength={60}
              />
              <EditorField
                label="Help card text"
                value={d.info.helpText}
                onChange={(value) => update((next) => { next.info.helpText = value; })}
                textarea
                rows={2}
                maxLength={180}
              />
            </EditorGroup>

            <section className="editor-group">
              <ListHead
                title="Information sections"
                description="Each section becomes a card and a link in the contents list."
                count={d.info.sections.length}
                max={8}
                addLabel="Add section"
                onAdd={() =>
                  update((next) => {
                    if (next.info.sections.length < 8) {
                      next.info.sections.push({ heading: 'New section', body: 'Write the details here.' });
                    }
                  })
                }
              />
              <div className="editor-list">
                {d.info.sections.map((section, index) => (
                  <div key={index} className="editor-item">
                    <div className="editor-item-head">
                      <span className="editor-item-title">Section {index + 1}</span>
                      <RemoveButton label={`Remove section ${index + 1}`} onClick={() => update((next) => { next.info.sections.splice(index, 1); })} />
                    </div>
                    <div className="editor-grid">
                      <EditorField
                        label="Heading"
                        value={section.heading}
                        onChange={(value) => update((next) => { next.info.sections[index].heading = value; })}
                        maxLength={90}
                        className="span-2"
                      />
                      <EditorField
                        label="Body"
                        value={section.body}
                        onChange={(value) => update((next) => { next.info.sections[index].body = value; })}
                        textarea
                        rows={5}
                        maxLength={1600}
                        className="span-2"
                        hint="Line breaks are kept."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <EditorGroup title="Contact panel" description="The panel at the bottom of the information page.">
              <EditorField
                label="Eyebrow line"
                value={d.info.contact.eyebrow}
                onChange={(value) => update((next) => { next.info.contact.eyebrow = value; })}
                maxLength={60}
              />
              <EditorField
                label="Heading"
                value={d.info.contact.title}
                onChange={(value) => update((next) => { next.info.contact.title = value; })}
                maxLength={90}
              />
              <EditorField
                label="Text"
                value={d.info.contact.text}
                onChange={(value) => update((next) => { next.info.contact.text = value; })}
                textarea
                rows={3}
                maxLength={300}
                className="span-2"
              />
              <EditorField
                label="Email address"
                value={d.info.contact.email}
                onChange={(value) => update((next) => { next.info.contact.email = value; })}
                maxLength={160}
              />
              <EditorField
                label="Button label"
                value={d.info.contact.buttonLabel}
                onChange={(value) => update((next) => { next.info.contact.buttonLabel = value; })}
                maxLength={40}
                hint="This button always opens the support page."
              />
            </EditorGroup>
          </>
        )}

        {tab === 'support' && (
          <>
            <EditorGroup title="Page heading" description="The top of the support page.">
              <EditorField
                label="Eyebrow line"
                value={d.support.eyebrow}
                onChange={(value) => update((next) => { next.support.eyebrow = value; })}
                maxLength={60}
              />
              <EditorField
                label="Title"
                value={d.support.title}
                onChange={(value) => update((next) => { next.support.title = value; })}
                maxLength={110}
              />
              <EditorField
                label="Intro"
                value={d.support.intro}
                onChange={(value) => update((next) => { next.support.intro = value; })}
                textarea
                rows={3}
                maxLength={320}
                className="span-2"
              />
            </EditorGroup>

            <EditorGroup title="FAQ heading" description="The heading above the quick answers.">
              <EditorField
                label="Eyebrow line"
                value={d.support.faqEyebrow}
                onChange={(value) => update((next) => { next.support.faqEyebrow = value; })}
                maxLength={60}
              />
              <EditorField
                label="Heading"
                value={d.support.faqTitle}
                onChange={(value) => update((next) => { next.support.faqTitle = value; })}
                maxLength={100}
              />
              <EditorField
                label="Subtitle"
                value={d.support.faqSubtitle}
                onChange={(value) => update((next) => { next.support.faqSubtitle = value; })}
                maxLength={180}
                className="span-2"
              />
            </EditorGroup>

            <section className="editor-group">
              <ListHead
                title="FAQ entries"
                description="The first entry starts open; visitors can open the rest."
                count={d.support.faqs.length}
                max={10}
                addLabel="Add question"
                onAdd={addFaq}
              />
              <div className="editor-list">
                {d.support.faqs.map((faq, index) => (
                  <div key={index} className="editor-item">
                    <div className="editor-item-head">
                      <span className="editor-item-title">Question {index + 1}</span>
                      <RemoveButton label={`Remove question ${index + 1}`} onClick={() => update((next) => { next.support.faqs.splice(index, 1); })} />
                    </div>
                    <div className="editor-grid">
                      <EditorField
                        label="Question"
                        value={faq.q}
                        onChange={(value) => update((next) => { next.support.faqs[index].q = value; })}
                        maxLength={140}
                        className="span-2"
                      />
                      <EditorField
                        label="Answer"
                        value={faq.a}
                        onChange={(value) => update((next) => { next.support.faqs[index].a = value; })}
                        textarea
                        rows={4}
                        maxLength={1200}
                        className="span-2"
                        hint="Line breaks are kept."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <EditorGroup title="Ticket area heading" description="The heading above the ticket list.">
              <EditorField
                label="Eyebrow line"
                value={d.support.ticketsEyebrow}
                onChange={(value) => update((next) => { next.support.ticketsEyebrow = value; })}
                maxLength={60}
              />
              <EditorField
                label="Heading"
                value={d.support.ticketsHeading}
                onChange={(value) => update((next) => { next.support.ticketsHeading = value; })}
                maxLength={100}
              />
              <EditorField
                label="Subheading"
                value={d.support.ticketsSubheading}
                onChange={(value) => update((next) => { next.support.ticketsSubheading = value; })}
                textarea
                rows={2}
                maxLength={260}
                className="span-2"
              />
            </EditorGroup>

            <EditorGroup title="Ticket list wording" description="Shown inside the ticket board.">
              <EditorField
                label="Ticket list title"
                value={d.support.ticketTitle}
                onChange={(value) => update((next) => { next.support.ticketTitle = value; })}
                maxLength={60}
              />
              <EditorField
                label="Ticket list text"
                value={d.support.ticketText}
                onChange={(value) => update((next) => { next.support.ticketText = value; })}
                maxLength={160}
              />
              <EditorField
                label="Empty list title"
                value={d.support.emptyTitle}
                onChange={(value) => update((next) => { next.support.emptyTitle = value; })}
                maxLength={60}
              />
              <EditorField
                label="Empty list text"
                value={d.support.emptyText}
                onChange={(value) => update((next) => { next.support.emptyText = value; })}
                maxLength={200}
              />
            </EditorGroup>

            <EditorGroup title="Signed-out prompt" description="Shown on the support page when a visitor is not signed in.">
              <EditorField
                label="Heading"
                value={d.support.signinTitle}
                onChange={(value) => update((next) => { next.support.signinTitle = value; })}
                maxLength={90}
                className="span-2"
              />
              <EditorField
                label="Text"
                value={d.support.signinText}
                onChange={(value) => update((next) => { next.support.signinText = value; })}
                textarea
                rows={3}
                maxLength={320}
                className="span-2"
              />
            </EditorGroup>
          </>
        )}

        {tab === 'chat' && (
          <>
            <EditorGroup title="Page heading" description="The top of the chat page.">
              <EditorField
                label="Eyebrow line"
                value={d.chat.eyebrow}
                onChange={(value) => update((next) => { next.chat.eyebrow = value; })}
                maxLength={60}
              />
              <EditorField
                label="Title"
                value={d.chat.title}
                onChange={(value) => update((next) => { next.chat.title = value; })}
                maxLength={110}
              />
              <EditorField
                label="Intro"
                value={d.chat.intro}
                onChange={(value) => update((next) => { next.chat.intro = value; })}
                textarea
                rows={3}
                maxLength={340}
                className="span-2"
              />
              <EditorField
                label="Room list label"
                value={d.chat.roomsLabel}
                onChange={(value) => update((next) => { next.chat.roomsLabel = value; })}
                maxLength={30}
              />
            </EditorGroup>

            <EditorGroup title="House rules and composer" description="The notice above the chat, the message box, and the empty-room wording.">
              <EditorField
                label="House rules notice"
                value={d.chat.notice}
                onChange={(value) => update((next) => { next.chat.notice = value; })}
                textarea
                rows={3}
                maxLength={340}
                className="span-2"
              />
              <EditorField
                label="Message box placeholder"
                value={d.chat.composerPlaceholder}
                onChange={(value) => update((next) => { next.chat.composerPlaceholder = value; })}
                maxLength={100}
              />
              <EditorField
                label="Staff-only room note"
                value={d.chat.staffOnlyNote}
                onChange={(value) => update((next) => { next.chat.staffOnlyNote = value; })}
                maxLength={140}
              />
              <EditorField
                label="Empty room title"
                value={d.chat.emptyTitle}
                onChange={(value) => update((next) => { next.chat.emptyTitle = value; })}
                maxLength={60}
              />
              <EditorField
                label="Empty room text"
                value={d.chat.emptyText}
                onChange={(value) => update((next) => { next.chat.emptyText = value; })}
                maxLength={160}
              />
            </EditorGroup>

            <section className="editor-group">
              <div className="editor-list-head">
                <div>
                  <h3>Chat rooms</h3>
                  <p>
                    Rename the rooms and change their descriptions. The Lounge is open to everyone; Announcements only
                    lets staff post. Room IDs stay fixed so existing messages keep their home.
                  </p>
                </div>
              </div>
              <div className="editor-list">
                {d.chat.rooms.map((room, index) => (
                  <div key={room.id} className="editor-item">
                    <div className="editor-item-head">
                      <span className="editor-item-title">
                        Room {index + 1}
                        <code className="room-id-pill">{room.id}</code>
                      </span>
                      <span className="editor-room-kind">{room.id === 'announcements' ? 'Staff posts only' : 'Everyone can post'}</span>
                    </div>
                    <div className="editor-grid">
                      <EditorField
                        label="Room name"
                        value={room.name}
                        onChange={(value) => update((next) => { next.chat.rooms[index].name = value; })}
                        maxLength={40}
                      />
                      <EditorField
                        label="Room description"
                        value={room.description}
                        onChange={(value) => update((next) => { next.chat.rooms[index].description = value; })}
                        maxLength={140}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
