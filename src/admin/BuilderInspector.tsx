import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Palette,
  PencilLine,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { imageFileToDataUrl } from '../lib/image';
import {
  CUSTOM_BLOCK_TYPES,
  DEFAULT_CONTENT,
  DEFAULT_DESIGN,
  FONT_CHOICES,
  MAX_CUSTOM_STATS,
  THEME_PRESETS,
  resolvePageLayout,
  type BlockTone,
  type ContentMap,
  type CustomBlock,
  type CustomBlockType,
  type PageKey,
  type SectionSetting,
} from '../../shared/content';

/* ------------------------------------------------------------------ */
/* Schema types                                                        */
/* ------------------------------------------------------------------ */

type FieldKind = 'text' | 'textarea' | 'select' | 'toggle' | 'color' | 'range' | 'image';

interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  max?: number;
  rows?: number;
  options?: { value: string; label: string }[];
  min?: number;
  maxValue?: number;
  step?: number;
  unit?: string;
}

interface FieldsSection {
  type: 'fields';
  title?: string;
  hint?: string;
  root: string;
  fields: FieldDef[];
}

interface ListSection {
  type: 'list';
  title: string;
  hint?: string;
  root: string;
  max: number;
  addLabel?: string;
  create?: () => Record<string, unknown>;
  itemLabel: (item: Record<string, unknown>, index: number) => string;
  fields: FieldDef[];
  canMove?: boolean;
  canRemove?: boolean;
}

type InspectorSection = FieldsSection | ListSection;

interface BlockSpec {
  title: string;
  hint: string;
  titleKey?: string;
  sections: InspectorSection[];
}

/* ------------------------------------------------------------------ */
/* Field helpers                                                       */
/* ------------------------------------------------------------------ */

const f = (key: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  key,
  label,
  kind: 'text',
  ...extra,
});

const area = (key: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  key,
  label,
  kind: 'textarea',
  rows: 3,
  ...extra,
});

const toggle = (key: string, label: string, hint: string): FieldDef => ({
  key,
  label,
  kind: 'toggle',
  hint,
});

const select = (key: string, label: string, options: { value: string; label: string }[], hint?: string): FieldDef => ({
  key,
  label,
  kind: 'select',
  options,
  hint,
});

const color = (key: string, label: string, hint?: string): FieldDef => ({
  key,
  label,
  kind: 'color',
  hint,
});

const image = (key: string, label: string, hint?: string): FieldDef => ({
  key,
  label,
  kind: 'image',
  hint: hint ?? 'Paste an image link, or upload a picture from your device. Uploads are shrunk to fit.',
});

const ICON_OPTIONS = [
  { value: 'messages', label: 'Chat bubbles' },
  { value: 'life-buoy', label: 'Life buoy' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'waves', label: 'Waves' },
  { value: 'shield', label: 'Shield' },
  { value: 'book-open', label: 'Open book' },
];

const TONE_OPTIONS: { value: BlockTone; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'soft', label: 'Soft panel' },
  { value: 'accent', label: 'Accent glow' },
  { value: 'plain', label: 'Plain' },
];

const ALIGN_OPTIONS = [
  { value: 'left', label: 'Left aligned' },
  { value: 'center', label: 'Centered' },
];

export function getAtPath(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (value === null || value === undefined) return undefined;
    return (value as Record<string, unknown>)[key];
  }, source);
}

export function setAtPath(root: unknown, path: string, value: unknown): void {
  const keys = path.split('.');
  let current = root as Record<string, unknown>;
  for (let index = 0; index < keys.length - 1; index += 1) {
    const key = keys[index];
    const nextKey = keys[index + 1];
    if (current[key] === null || current[key] === undefined) {
      current[key] = /^\d+$/.test(nextKey) ? [] : {};
    }
    current = current[key] as Record<string, unknown>;
  }
  current[keys[keys.length - 1]] = value;
}

function joinPath(root: string, key: string): string {
  return root ? `${root}.${key}` : key;
}

/* ------------------------------------------------------------------ */
/* Inspector content for each core block                               */
/* ------------------------------------------------------------------ */

const SPECS: Record<string, BlockSpec> = {
  'site:header': {
    title: 'Header & menu',
    hint: 'The brand, the announcement bar, and every link in the header, mobile menu, and footer.',
    sections: [
      {
        type: 'fields',
        title: 'Brand identity',
        root: 'site',
        fields: [
          f('brand.name', 'Site name', { max: 40 }),
          f('brand.mark', 'Logo mark', {
            max: 2,
            hint: 'One or two characters, like N or NW. Shown inside the logo square.',
          }),
          f('brand.kicker', 'Small header label', {
            max: 30,
            hint: 'The tiny line beside the site name in the header.',
          }),
          area('brand.tagline', 'Tagline', {
            rows: 2,
            max: 180,
            hint: 'Used in the footer, the hero visual, and the sign-in screen.',
          }),
          toggle('brand.announcementEnabled', 'Show the announcement bar', 'Turn this off to hide the strip without deleting its text.'),
          area('brand.announcement', 'Announcement text', { rows: 2, max: 200 }),
          f('brand.discordUrl', 'Discord invite link', {
            max: 200,
            hint: 'Shown in the footer and on the Information page. Leave empty to hide the Discord link.',
          }),
          f('brand.discordLabel', 'Discord link label', { max: 40 }),
        ],
      },
      {
        type: 'fields',
        title: 'Menu labels',
        hint: 'Rename every link and button in the header, mobile menu, and footer.',
        root: 'site',
        fields: [
          f('nav.home', 'Home link', { max: 24 }),
          f('nav.info', 'Information link', { max: 24 }),
          f('nav.support', 'Support link', { max: 24 }),
          f('nav.chat', 'Chat link', { max: 24 }),
          f('nav.account', 'Account link', { max: 24 }),
          f('nav.admin', 'Admin link', { max: 24 }),
          f('nav.login', 'Sign-in button', { max: 24 }),
          f('nav.register', 'Join button', { max: 24 }),
          f('nav.logout', 'Sign-out button', { max: 24 }),
        ],
      },
    ],
  },
  'site:footer': {
    title: 'Footer',
    hint: 'The brand block, contact email, column headings, and small badge at the bottom of every page.',
    sections: [
      {
        type: 'fields',
        root: 'site',
        fields: [
          f('brand.supportEmail', 'Support email', { max: 160, hint: 'Shown as an email link in the footer.' }),
          area('brand.footerText', 'Footer text', { rows: 2, max: 200, hint: 'The small line at the very bottom of every page.' }),
          f('footer.exploreTitle', 'First column heading', { max: 30 }),
          f('footer.spaceTitle', 'Second column heading', { max: 30 }),
          f('footer.badge', 'Footer badge', { max: 60 }),
        ],
      },
    ],
  },
  'home:hero': {
    title: 'Hero',
    hint: 'The first thing visitors read. The highlighted phrase uses the accent colour.',
    sections: [
      {
        type: 'fields',
        root: 'home',
        fields: [
          f('hero.eyebrow', 'Eyebrow line', { max: 80 }),
          f('hero.title', 'Headline', { max: 80 }),
          f('hero.highlight', 'Highlighted phrase', { max: 80 }),
          area('hero.subtitle', 'Subtitle', { rows: 3, max: 320 }),
          f('hero.primaryLabel', 'Primary button label', { max: 40 }),
          f('hero.primaryHref', 'Primary button link', {
            max: 200,
            hint: 'A path like /register, /support, or /info. Full https:// links open in a new tab.',
          }),
          f('hero.secondaryLabel', 'Secondary button label', { max: 40 }),
          f('hero.secondaryHref', 'Secondary button link', { max: 200, hint: 'Leave the label empty to hide that button.' }),
          f('hero.trustText', 'Small note under the buttons', { max: 140 }),
        ],
      },
    ],
  },
  'home:stats': {
    title: 'Stats band',
    hint: 'Short proof points under the hero. Add up to four. The circles next to the note are decorative.',
    sections: [
      {
        type: 'list',
        title: 'Stats',
        root: 'home.stats',
        max: 4,
        addLabel: 'Add stat',
        create: () => ({ value: 'New stat', label: 'Describe it' }),
        itemLabel: (_item, index) => `Stat ${index + 1}`,
        fields: [
          f('value', 'Value', { max: 24 }),
          f('label', 'Label', { max: 90 }),
        ],
      },
    ],
  },
  'home:features': {
    title: 'Features',
    hint: 'The heading above the feature cards and the cards themselves. The first three also appear around the hero visual.',
    sections: [
      {
        type: 'fields',
        title: 'Section heading',
        root: 'home',
        fields: [
          f('featuresIntro.eyebrow', 'Eyebrow line', { max: 80 }),
          f('featuresIntro.title', 'Heading', { max: 100 }),
          area('featuresIntro.subtitle', 'Subtitle', { rows: 2, max: 260 }),
        ],
      },
      {
        type: 'list',
        title: 'Feature cards',
        root: 'home.features',
        max: 6,
        addLabel: 'Add feature',
        create: () => ({ icon: 'sparkles', title: 'New feature', text: 'Describe what makes this special.' }),
        itemLabel: (_item, index) => `Feature ${index + 1}`,
        fields: [
          select('icon', 'Icon', ICON_OPTIONS),
          f('title', 'Title', { max: 50 }),
          area('text', 'Text', { rows: 3, max: 220 }),
        ],
      },
    ],
  },
  'home:steps': {
    title: 'Steps',
    hint: 'The heading and the numbered steps under it. Numbers count from top to bottom.',
    sections: [
      {
        type: 'fields',
        title: 'Section heading',
        root: 'home',
        fields: [
          f('stepsIntro.eyebrow', 'Eyebrow line', { max: 80 }),
          f('stepsIntro.title', 'Heading', { max: 100 }),
        ],
      },
      {
        type: 'list',
        title: 'Steps',
        root: 'home.steps',
        max: 5,
        addLabel: 'Add step',
        create: () => ({ title: 'New step', text: 'Explain this step.' }),
        itemLabel: (_item, index) => `Step ${index + 1}`,
        fields: [
          f('title', 'Title', { max: 60 }),
          area('text', 'Text', { rows: 3, max: 240 }),
        ],
      },
    ],
  },
  'home:cta': {
    title: 'Closing banner',
    hint: 'The large banner at the bottom of the home page.',
    sections: [
      {
        type: 'fields',
        root: 'home',
        fields: [
          f('cta.eyebrow', 'Eyebrow line', { max: 80 }),
          f('cta.primaryLabel', 'Button label', { max: 40 }),
          f('cta.title', 'Heading', { max: 110 }),
          area('cta.text', 'Text', { rows: 2, max: 260 }),
          f('cta.primaryHref', 'Button link', { max: 200, hint: 'A path like /register or /support.' }),
        ],
      },
    ],
  },
  'info:hero': {
    title: 'Page header',
    hint: 'The top of the information page.',
    sections: [
      {
        type: 'fields',
        root: 'info',
        fields: [
          f('eyebrow', 'Eyebrow line', { max: 60 }),
          f('title', 'Title', { max: 110 }),
          area('intro', 'Intro', { rows: 3, max: 360 }),
        ],
      },
    ],
  },
  'info:sections': {
    title: 'Information sections',
    hint: 'The contents card, help card, and every information card on the page.',
    sections: [
      {
        type: 'fields',
        title: 'Side notes',
        root: 'info',
        fields: [
          f('tocTitle', 'Contents heading', { max: 40 }),
          f('helpTitle', 'Help card title', { max: 60 }),
          f('helpLink', 'Help link label', { max: 40 }),
          area('helpText', 'Help card text', { rows: 2, max: 180 }),
        ],
      },
      {
        type: 'list',
        title: 'Information sections',
        hint: 'Each section becomes a card and a link in the contents list.',
        root: 'info.sections',
        max: 8,
        addLabel: 'Add section',
        create: () => ({ heading: 'New section', body: 'Write the details here.' }),
        itemLabel: (_item, index) => `Section ${index + 1}`,
        fields: [
          f('heading', 'Heading', { max: 90 }),
          area('body', 'Body', { rows: 5, max: 1600, hint: 'Line breaks are kept.' }),
        ],
      },
    ],
  },
  'info:contact': {
    title: 'Contact panel',
    hint: 'The panel at the bottom of the information page.',
    sections: [
      {
        type: 'fields',
        root: 'info',
        fields: [
          f('contact.eyebrow', 'Eyebrow line', { max: 60 }),
          f('contact.title', 'Heading', { max: 90 }),
          area('contact.text', 'Text', { rows: 3, max: 300 }),
          f('contact.email', 'Email address', { max: 160 }),
          f('contact.buttonLabel', 'Button label', { max: 40, hint: 'This button always opens the support page.' }),
        ],
      },
    ],
  },
  'support:hero': {
    title: 'Page header',
    hint: 'The top of the support page.',
    sections: [
      {
        type: 'fields',
        root: 'support',
        fields: [
          f('eyebrow', 'Eyebrow line', { max: 60 }),
          f('title', 'Title', { max: 110 }),
          area('intro', 'Intro', { rows: 3, max: 320 }),
        ],
      },
    ],
  },
  'support:faq': {
    title: 'Quick answers',
    hint: 'The FAQ heading and the questions visitors can open.',
    sections: [
      {
        type: 'fields',
        title: 'FAQ heading',
        root: 'support',
        fields: [
          f('faqEyebrow', 'Eyebrow line', { max: 60 }),
          f('faqTitle', 'Heading', { max: 100 }),
          f('faqSubtitle', 'Subtitle', { max: 180 }),
        ],
      },
      {
        type: 'list',
        title: 'FAQ entries',
        hint: 'The first entry starts open; visitors can open the rest.',
        root: 'support.faqs',
        max: 10,
        addLabel: 'Add question',
        create: () => ({ q: 'New question', a: 'Write a clear answer here.' }),
        itemLabel: (_item, index) => `Question ${index + 1}`,
        fields: [
          f('q', 'Question', { max: 140 }),
          area('a', 'Answer', { rows: 4, max: 1200, hint: 'Line breaks are kept.' }),
        ],
      },
    ],
  },
  'support:tickets': {
    title: 'Support tickets',
    hint: 'Headings, ticket list wording, and the prompt shown when a visitor is signed out.',
    sections: [
      {
        type: 'fields',
        title: 'Ticket area heading',
        root: 'support',
        fields: [
          f('ticketsEyebrow', 'Eyebrow line', { max: 60 }),
          f('ticketsHeading', 'Heading', { max: 100 }),
          area('ticketsSubheading', 'Subheading', { rows: 2, max: 260 }),
        ],
      },
      {
        type: 'fields',
        title: 'Ticket list wording',
        root: 'support',
        fields: [
          f('ticketTitle', 'Ticket list title', { max: 60 }),
          f('ticketText', 'Ticket list text', { max: 160 }),
          f('emptyTitle', 'Empty list title', { max: 60 }),
          f('emptyText', 'Empty list text', { max: 200 }),
        ],
      },
      {
        type: 'fields',
        title: 'Signed-out prompt',
        root: 'support',
        fields: [
          f('signinTitle', 'Heading', { max: 90 }),
          area('signinText', 'Text', { rows: 3, max: 320 }),
        ],
      },
    ],
  },
  'chat:hero': {
    title: 'Page header',
    hint: 'The top of the chat page and the house rules notice.',
    sections: [
      {
        type: 'fields',
        root: 'chat',
        fields: [
          f('eyebrow', 'Eyebrow line', { max: 60 }),
          f('title', 'Title', { max: 110 }),
          area('intro', 'Intro', { rows: 3, max: 340 }),
          f('roomsLabel', 'Room list label', { max: 30 }),
          area('notice', 'House rules notice', { rows: 3, max: 340 }),
        ],
      },
    ],
  },
  'chat:room': {
    title: 'Chat rooms',
    hint: 'Room names, descriptions, and wording inside the chat box.',
    sections: [
      {
        type: 'fields',
        title: 'Chat wording',
        root: 'chat',
        fields: [
          f('composerPlaceholder', 'Message box placeholder', { max: 100 }),
          f('staffOnlyNote', 'Staff-only room note', { max: 140 }),
          f('emptyTitle', 'Empty room title', { max: 60 }),
          f('emptyText', 'Empty room text', { max: 160 }),
        ],
      },
      {
        type: 'list',
        title: 'Chat rooms',
        hint: 'Room IDs stay fixed so existing messages keep their home. The Lounge is open to everyone; Announcements only lets staff post.',
        root: 'chat.rooms',
        max: 12,
        itemLabel: (item, index) => `Room ${index + 1} · ${String(item.id ?? '')}`,
        canMove: false,
        canRemove: false,
        fields: [
          f('name', 'Room name', { max: 40 }),
          f('description', 'Room description', { max: 140 }),
        ],
      },
    ],
  },
};

/* ------------------------------------------------------------------ */
/* Field and list controls                                             */
/* ------------------------------------------------------------------ */

function ImageField({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const text = typeof value === 'string' ? value : '';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await imageFileToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that image.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="editor-field builder-field builder-image-field">
      <span className="editor-label">{field.label}</span>
      <div className="builder-image-preview">
        {text ? (
          <img src={text} alt="" />
        ) : (
          <span className="builder-image-placeholder">
            <ImageIcon size={22} aria-hidden="true" />
            No image yet
          </span>
        )}
      </div>
      <div className="builder-image-row">
        <input
          className="text-control"
          type="text"
          value={text.startsWith('data:') ? '' : text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={text.startsWith('data:') ? 'Uploaded image' : 'https://example.com/picture.png'}
          aria-label={`${field.label} link`}
        />
        <label className="btn btn-secondary btn-sm builder-upload-btn">
          {busy ? 'Working…' : <Upload size={14} aria-hidden="true" />}
          {busy ? '' : 'Upload'}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void handleFile(file);
            }}
          />
        </label>
        {text && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}>
            Remove
          </button>
        )}
      </div>
      {error && <span className="editor-hint builder-image-error">{error}</span>}
      {field.hint && !error && <span className="editor-hint">{field.hint}</span>}
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const text = typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);

  if (field.kind === 'image') {
    return <ImageField field={field} value={value} onChange={onChange} />;
  }

  if (field.kind === 'toggle') {
    return (
      <label className="editor-toggle builder-toggle">
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
        <span className="switch-track" aria-hidden="true">
          <span />
        </span>
        <span className="editor-toggle-text">
          <strong>{field.label}</strong>
          {field.hint && <small>{field.hint}</small>}
        </span>
      </label>
    );
  }

  return (
    <label className={`editor-field builder-field${field.kind === 'color' ? ' builder-color-field' : ''}`}>
      <span className="editor-label">{field.label}</span>
      {field.kind === 'textarea' && (
        <textarea
          className="textarea-control"
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          rows={field.rows ?? 3}
          maxLength={field.max}
        />
      )}
      {field.kind === 'text' && (
        <input
          className="text-control"
          type="text"
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          maxLength={field.max}
        />
      )}
      {field.kind === 'select' && (
        <select className="select-control" value={text} onChange={(event) => onChange(event.target.value)}>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      {field.kind === 'color' && (
        <div className="color-input-row">
          <input
            type="color"
            className="color-swatch"
            value={/^#[0-9a-fA-F]{6}$/.test(text) ? text : '#000000'}
            onChange={(event) => onChange(event.target.value)}
            aria-label={`Pick ${field.label}`}
          />
          <input
            type="text"
            className="text-control"
            value={text}
            onChange={(event) => onChange(event.target.value)}
            maxLength={7}
            placeholder="#18c4b0"
            aria-label={`${field.label} hex code`}
          />
        </div>
      )}
      {field.kind === 'range' && (
        <div className="builder-range-row">
          <input
            type="range"
            className="builder-range"
            min={field.min}
            max={field.maxValue}
            step={field.step ?? 1}
            value={Number(value) || 0}
            onChange={(event) => onChange(Number(event.target.value))}
            aria-label={field.label}
          />
          <output className="builder-range-value">
            {text}
            {field.unit ?? ''}
          </output>
        </div>
      )}
      {field.hint && <span className="editor-hint">{field.hint}</span>}
    </label>
  );
}

function FieldsGroup({
  title,
  hint,
  root,
  fields,
  draft,
  update,
}: {
  title?: string;
  hint?: string;
  root: string;
  fields: FieldDef[];
  draft: ContentMap;
  update: (fn: (next: ContentMap) => void, options?: { mergeKey?: string }) => void;
}) {
  return (
    <section className="builder-inspector-group">
      {(title || hint) && (
        <div className="builder-group-head">
          {title && <h4>{title}</h4>}
          {hint && <p>{hint}</p>}
        </div>
      )}
      <div className="builder-field-grid">
        {fields.map((field) => {
          const path = joinPath(root, field.key);
          const span = field.kind === 'toggle' || field.kind === 'textarea' || field.kind === 'color' || field.kind === 'image';
          return (
            <div key={field.key} className={span ? 'builder-span-2' : undefined}>
              <FieldInput
                field={field}
                value={getAtPath(draft, path)}
                onChange={(value) => update((next) => setAtPath(next, path, value), { mergeKey: path })}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ListGroup({
  section,
  draft,
  update,
}: {
  section: ListSection;
  draft: ContentMap;
  update: (fn: (next: ContentMap) => void, options?: { mergeKey?: string }) => void;
}) {
  const raw = getAtPath(draft, section.root);
  const items = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
  const canAdd = Boolean(section.create) && items.length < section.max;

  const add = () => {
    if (!section.create) return;
    update((next) => {
      const list = getAtPath(next, section.root);
      if (Array.isArray(list) && list.length < section.max) list.push(section.create!());
    });
  };

  const remove = (index: number) => {
    update((next) => {
      const list = getAtPath(next, section.root);
      if (Array.isArray(list)) list.splice(index, 1);
    });
  };

  const move = (index: number, direction: -1 | 1) => {
    update((next) => {
      const list = getAtPath(next, section.root);
      if (!Array.isArray(list)) return;
      const target = index + direction;
      if (target < 0 || target >= list.length) return;
      const [item] = list.splice(index, 1);
      list.splice(target, 0, item);
    });
  };

  return (
    <section className="builder-inspector-group">
      <div className="builder-list-head">
        <div>
          <h4>
            {section.title}
            <span className="editor-count">
              {items.length} / {section.max}
            </span>
          </h4>
          {section.hint && <p>{section.hint}</p>}
        </div>
        {section.create && section.addLabel && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={add} disabled={!canAdd}>
            <Plus size={14} aria-hidden="true" />
            {section.addLabel}
          </button>
        )}
      </div>

      {items.length === 0 && <p className="editor-empty">Nothing here yet.</p>}

      <div className="builder-list">
        {items.map((item, index) => (
          <div key={index} className="builder-list-item">
            <div className="builder-list-item-head">
              <span className="builder-item-index">{section.itemLabel(item, index)}</span>
              <div className="builder-item-actions">
                {section.canMove !== false && (
                  <>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${section.itemLabel(item, index)} up`}
                      title="Move up"
                    >
                      <ChevronUp size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      onClick={() => move(index, 1)}
                      disabled={index === items.length - 1}
                      aria-label={`Move ${section.itemLabel(item, index)} down`}
                      title="Move down"
                    >
                      <ChevronDown size={14} aria-hidden="true" />
                    </button>
                  </>
                )}
                {section.canRemove !== false && (
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm remove-btn"
                    onClick={() => remove(index)}
                    aria-label={`Remove ${section.itemLabel(item, index)}`}
                    title="Remove"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <div className="builder-field-grid">
              {section.fields.map((field) => {
                const path = `${section.root}.${index}.${field.key}`;
                return (
                  <div
                    key={field.key}
                    className={
                      field.kind === 'textarea' || field.kind === 'toggle' || field.kind === 'color' || field.kind === 'image'
                        ? 'builder-span-2'
                        : undefined
                    }
                  >
                    <FieldInput
                      field={field}
                      value={getAtPath(draft, path)}
                      onChange={(value) => update((next) => setAtPath(next, path, value), { mergeKey: path })}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Theme panel                                                         */
/* ------------------------------------------------------------------ */

function ThemePanel({
  draft,
  update,
}: {
  draft: ContentMap;
  update: (fn: (next: ContentMap) => void, options?: { mergeKey?: string }) => void;
}) {
  const accent = draft.site.brand.accent;
  const colors = draft.design.colors;
  const activePreset = THEME_PRESETS.find(
    (preset) =>
      preset.accent.toLowerCase() === String(accent).toLowerCase() &&
      preset.colors.background.toLowerCase() === String(colors.background).toLowerCase() &&
      preset.colors.surface.toLowerCase() === String(colors.surface).toLowerCase(),
  );

  const applyPreset = (preset: (typeof THEME_PRESETS)[number]) => {
    update((next) => {
      next.site.brand.accent = preset.accent;
      next.design.colors = { ...preset.colors };
    });
  };

  const resetTheme = () => {
    update((next) => {
      next.design = JSON.parse(JSON.stringify(DEFAULT_DESIGN)) as typeof next.design;
      next.site.brand.accent = DEFAULT_CONTENT.site.brand.accent;
    });
  };

  return (
    <div className="inspector-inner">
      <div className="inspector-head">
        <span className="inspector-kicker">
          <Palette size={13} aria-hidden="true" /> Global style
        </span>
        <h3>Theme &amp; style</h3>
        <p>Change the palette, fonts, spacing, and layout for the whole website. Every change shows live in the preview.</p>
      </div>

      <section className="builder-inspector-group">
        <div className="builder-group-head">
          <h4>Theme presets</h4>
          <p>Pick a starting palette. You can fine-tune every colour below.</p>
        </div>
        <div className="theme-preset-grid">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`theme-preset${activePreset?.id === preset.id ? ' active' : ''}`}
              onClick={() => applyPreset(preset)}
              title={preset.description}
            >
              <span className="theme-swatches" aria-hidden="true">
                {[preset.colors.background, preset.colors.surface2, preset.accent, preset.colors.secondary].map(
                  (swatch) => (
                    <span key={swatch} style={{ background: swatch }} />
                  ),
                )}
              </span>
              <strong>{preset.name}</strong>
              <small>{preset.description}</small>
            </button>
          ))}
        </div>
      </section>

      <FieldsGroup
        title="Colours"
        hint="Dark, rich backgrounds work best. Accent is used for buttons, links, and highlights."
        root=""
        fields={[
          color('site.brand.accent', 'Brand accent'),
          color('design.colors.background', 'Page background'),
          color('design.colors.backgroundDeep', 'Deep background'),
          color('design.colors.surface', 'Card surface'),
          color('design.colors.surface2', 'Raised surface'),
          color('design.colors.text', 'Main text'),
          color('design.colors.muted', 'Soft text'),
          color('design.colors.secondary', 'Second accent'),
        ]}
        draft={draft}
        update={update}
      />

      <FieldsGroup
        title="Typography & shape"
        hint="Choose the fonts and how round buttons, cards, and content should feel."
        root="design"
        fields={[
          select('headingFont', 'Heading font', FONT_CHOICES),
          select('bodyFont', 'Body font', FONT_CHOICES),
          { key: 'radius', label: 'Corner roundness', kind: 'range', min: 0, maxValue: 40, step: 2, unit: 'px' },
          { key: 'containerWidth', label: 'Content width', kind: 'range', min: 940, maxValue: 1440, step: 20, unit: 'px' },
          select('density', 'Section spacing', [
            { value: 'compact', label: 'Compact — tighter sections' },
            { value: 'comfortable', label: 'Comfortable — balanced' },
            { value: 'roomy', label: 'Roomy — lots of air' },
          ]),
          select('buttonStyle', 'Button shape', [
            { value: 'pill', label: 'Pill — fully rounded' },
            { value: 'rounded', label: 'Rounded — soft corners' },
            { value: 'square', label: 'Square — sharp corners' },
          ]),
        ]}
        draft={draft}
        update={update}
      />

      <FieldsGroup
        title="Layout & atmosphere"
        hint="Set the hero layout, page background, and card style."
        root="design"
        fields={[
          select('heroLayout', 'Home hero layout', [
            { value: 'split', label: 'Split — text and visual side by side' },
            { value: 'centered', label: 'Centered — text in the middle' },
          ]),
          select('backgroundStyle', 'Page background', [
            { value: 'aurora', label: 'Aurora — soft coloured glows' },
            { value: 'plain', label: 'Plain — solid colour' },
            { value: 'grid', label: 'Grid — subtle technical lines' },
            { value: 'waves', label: 'Waves — layered colour waves' },
          ]),
          select('sectionStyle', 'Card style', [
            { value: 'cards', label: 'Cards — soft filled panels' },
            { value: 'flat', label: 'Flat — no card fills' },
            { value: 'outline', label: 'Outline — thin borders' },
          ]),
        ]}
        draft={draft}
        update={update}
      />

      <button type="button" className="btn btn-secondary btn-sm builder-reset-theme" onClick={resetTheme}>
        <RotateCcw size={14} aria-hidden="true" /> Reset theme to defaults
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Custom block inspector                                              */
/* ------------------------------------------------------------------ */

const CUSTOM_CONTENT_FIELDS: Record<CustomBlockType, FieldDef[]> = {
  text: [
    image('imageUrl', 'Image (optional)'),
    f('imageAlt', 'Image description', { max: 120, hint: 'Used by screen readers and when the image cannot load.' }),
    f('eyebrow', 'Eyebrow line', { max: 80 }),
    f('title', 'Heading', { max: 110 }),
    area('text', 'Text', { rows: 4, max: 900 }),
    f('buttonLabel', 'Button label', { max: 40, hint: 'Leave empty to hide the button.' }),
    f('buttonHref', 'Button link', { max: 200 }),
  ],
  banner: [
    image('imageUrl', 'Image (optional)'),
    f('imageAlt', 'Image description', { max: 120 }),
    f('eyebrow', 'Eyebrow line', { max: 80 }),
    f('title', 'Heading', { max: 110 }),
    area('text', 'Text', { rows: 3, max: 500 }),
    f('buttonLabel', 'Button label', { max: 40 }),
    f('buttonHref', 'Button link', { max: 200 }),
  ],
  quote: [
    image('imageUrl', 'Image (optional)'),
    f('imageAlt', 'Image description', { max: 120 }),
    f('eyebrow', 'Small line above', { max: 80 }),
    area('text', 'Quote', { rows: 3, max: 500 }),
    f('title', 'Name', { max: 80 }),
    f('author', 'Role or note', { max: 100 }),
  ],
  stats: [
    f('eyebrow', 'Eyebrow line', { max: 80 }),
    f('title', 'Heading', { max: 110 }),
    area('text', 'Intro text', { rows: 2, max: 400 }),
  ],
  notice: [f('title', 'Heading', { max: 110 }), area('text', 'Notice text', { rows: 3, max: 500 })],
  image: [
    image('imageUrl', 'Picture'),
    f('imageAlt', 'Image description', { max: 120, hint: 'Used by screen readers and when the image cannot load.' }),
    f('eyebrow', 'Eyebrow line', { max: 80 }),
    f('title', 'Heading', { max: 110 }),
    area('text', 'Text', { rows: 3, max: 600 }),
    f('buttonLabel', 'Button label', { max: 40, hint: 'Leave empty to hide the button.' }),
    f('buttonHref', 'Button link', { max: 200 }),
  ],
  list: [
    f('eyebrow', 'Eyebrow line', { max: 80 }),
    f('title', 'Heading', { max: 110 }),
    area('text', 'Intro text', { rows: 2, max: 400 }),
  ],
};

function CustomBlockInspector({
  block,
  index,
  page,
  draft,
  update,
  onSelect,
  makeId,
}: {
  block: CustomBlock;
  index: number;
  page: PageKey;
  draft: ContentMap;
  update: (fn: (next: ContentMap) => void, options?: { mergeKey?: string }) => void;
  onSelect: (key: string) => void;
  makeId: () => string;
}) {
  const layout = resolvePageLayout(draft.layout, page);
  const typeInfo = CUSTOM_BLOCK_TYPES.find((item) => item.type === block.type) ?? CUSTOM_BLOCK_TYPES[0];
  const custom = layout.custom;

  const setField = (key: keyof CustomBlock, value: unknown) => {
    update(
      (next) => {
        const target = next.layout[page].custom[index];
        if (target) (target as unknown as Record<string, unknown>)[key] = value;
      },
      { mergeKey: `layout.${page}.custom.${index}.${String(key)}` },
    );
  };

  const moveBlock = (direction: -1 | 1) => {
    update((next) => {
      const list = next.layout[page].custom;
      const target = index + direction;
      if (target < 0 || target >= list.length) return;
      const [item] = list.splice(index, 1);
      list.splice(target, 0, item);
    });
  };

  const duplicateBlock = () => {
    const copy: CustomBlock = {
      ...(JSON.parse(JSON.stringify(block)) as CustomBlock),
      id: makeId(),
      title: block.title ? `${block.title} (copy)` : 'Copy of block',
    };
    update((next) => {
      next.layout[page].custom.splice(index + 1, 0, copy);
    });
    onSelect(`custom:${copy.id}`);
  };

  const removeBlock = () => {
    update((next) => {
      next.layout[page].custom.splice(index, 1);
    });
    const fallback = layout.sections[0]?.id ?? 'hero';
    onSelect(`${page}:${fallback}`);
  };

  const items = block.items ?? [];
  const addItem = () => {
    update((next) => {
      const target = next.layout[page].custom[index];
      if (target && target.items.length < MAX_CUSTOM_STATS) {
        target.items.push({ value: 'New', label: 'Describe it' });
      }
    });
  };
  const removeItem = (itemIndex: number) => {
    update((next) => {
      next.layout[page].custom[index]?.items.splice(itemIndex, 1);
    });
  };
  const moveItem = (itemIndex: number, direction: -1 | 1) => {
    update((next) => {
      const list = next.layout[page].custom[index]?.items;
      if (!list) return;
      const target = itemIndex + direction;
      if (target < 0 || target >= list.length) return;
      const [item] = list.splice(itemIndex, 1);
      list.splice(target, 0, item);
    });
  };

  return (
    <div className="inspector-inner">
      <div className="inspector-head">
        <span className="inspector-kicker">
          <Sparkles size={13} aria-hidden="true" /> Custom block · {typeInfo.label}
        </span>
        <h3>{block.title || typeInfo.label}</h3>
        <p>Edit this block&apos;s content and style. It appears on the page right where you placed it.</p>
      </div>

      <div className="builder-block-toolbar">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => moveBlock(-1)} disabled={index === 0}>
          <ChevronUp size={14} aria-hidden="true" /> Move up
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => moveBlock(1)}
          disabled={index === custom.length - 1}
        >
          <ChevronDown size={14} aria-hidden="true" /> Move down
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={duplicateBlock}>
          <Copy size={14} aria-hidden="true" /> Duplicate
        </button>
        <button type="button" className="btn btn-danger-ghost btn-sm" onClick={removeBlock}>
          <Trash2 size={14} aria-hidden="true" /> Delete
        </button>
      </div>

      <FieldsGroup
        title="Content"
        root={`layout.${page}.custom.${index}`}
        fields={CUSTOM_CONTENT_FIELDS[block.type] ?? CUSTOM_CONTENT_FIELDS.text}
        draft={draft}
        update={update}
      />

      <FieldsGroup
        title="Style"
        root={`layout.${page}.custom.${index}`}
        fields={[
          select('tone', 'Block background', TONE_OPTIONS),
          select('align', 'Text alignment', ALIGN_OPTIONS),
        ]}
        draft={draft}
        update={update}
      />

      {(block.type === 'stats' || block.type === 'list') && (
        <section className="builder-inspector-group">
          <div className="builder-list-head">
            <div>
              <h4>
                {block.type === 'list' ? 'List items' : 'Stats'}
                <span className="editor-count">
                  {items.length} / {MAX_CUSTOM_STATS}
                </span>
              </h4>
              <p>
                {block.type === 'list'
                  ? 'Each row shows a short number or icon and the item name.'
                  : 'Short numbers or facts shown in a row.'}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={addItem}
              disabled={items.length >= MAX_CUSTOM_STATS}
            >
              <Plus size={14} aria-hidden="true" /> {block.type === 'list' ? 'Add item' : 'Add stat'}
            </button>
          </div>
          {items.length === 0 && (
            <p className="editor-empty">
              {block.type === 'list' ? 'No items yet. Add one to fill this list.' : 'No stats yet. Add one to fill this block.'}
            </p>
          )}
          <div className="builder-list">
            {items.map((item, itemIndex) => {
              const base = `layout.${page}.custom.${index}.items.${itemIndex}`;
              return (
                <div key={itemIndex} className="builder-list-item">
                  <div className="builder-list-item-head">
                    <span className="builder-item-index">
                      {block.type === 'list' ? 'Item' : 'Stat'} {itemIndex + 1}
                    </span>
                    <div className="builder-item-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        onClick={() => moveItem(itemIndex, -1)}
                        disabled={itemIndex === 0}
                        aria-label={`Move stat ${itemIndex + 1} up`}
                        title="Move up"
                      >
                        <ChevronUp size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        onClick={() => moveItem(itemIndex, 1)}
                        disabled={itemIndex === items.length - 1}
                        aria-label={`Move stat ${itemIndex + 1} down`}
                        title="Move down"
                      >
                        <ChevronDown size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm remove-btn"
                        onClick={() => removeItem(itemIndex)}
                        aria-label={`Remove stat ${itemIndex + 1}`}
                        title="Remove"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="builder-field-grid">
                    <div>
                      <FieldInput
                        field={f('value', block.type === 'list' ? 'Number or icon' : 'Value', { max: 24 })}
                        value={item.value}
                        onChange={(value) =>
                          update((next) => setAtPath(next, `${base}.value`, value), { mergeKey: `${base}.value` })
                        }
                      />
                    </div>
                    <div>
                      <FieldInput
                        field={f('label', 'Label', { max: 90 })}
                        value={item.label}
                        onChange={(value) =>
                          update((next) => setAtPath(next, `${base}.label`, value), { mergeKey: `${base}.label` })
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="inspector-tip">
        <Sparkles size={14} aria-hidden="true" />
        <span>
          Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save. Press <kbd>Ctrl</kbd> + <kbd>Z</kbd> to undo.
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main inspector                                                      */
/* ------------------------------------------------------------------ */

export interface BuilderInspectorProps {
  draft: ContentMap;
  page: PageKey;
  selected: string;
  update: (fn: (next: ContentMap) => void, options?: { mergeKey?: string }) => void;
  onSelect: (key: string) => void;
  makeId: () => string;
}

export function BuilderInspector({
  draft,
  page,
  selected,
  update,
  onSelect,
  makeId,
}: BuilderInspectorProps) {
  if (selected === 'theme') {
    return (
      <div className="builder-inspector-body">
        <ThemePanel draft={draft} update={update} />
      </div>
    );
  }

  if (selected.startsWith('custom:')) {
    const id = selected.slice('custom:'.length);
    const layout = resolvePageLayout(draft.layout, page);
    const index = layout.custom.findIndex((block) => block.id === id);
    const block = layout.custom[index];
    if (!block) {
      return (
        <div className="builder-inspector-body">
          <div className="inspector-empty">
            <p>This block was removed. Pick another block in the preview or add a new one.</p>
          </div>
        </div>
      );
    }
    return (
      <div className="builder-inspector-body">
        <CustomBlockInspector
          block={block}
          index={index}
          page={page}
          draft={draft}
          update={update}
          onSelect={onSelect}
          makeId={makeId}
        />
      </div>
    );
  }

  const spec = SPECS[selected];
  if (!spec) {
    return (
      <div className="builder-inspector-body">
        <div className="inspector-empty">
          <p>Select a section in the preview or from the list on the left to start editing.</p>
        </div>
      </div>
    );
  }

  const isChrome = selected.startsWith('site:');
  const [keyPage, sectionId] = selected.split(':');
  const selectedPage = (isChrome ? page : keyPage) as PageKey;
  const layout = isChrome ? null : resolvePageLayout(draft.layout, selectedPage);
  const sectionIndex = layout ? layout.sections.findIndex((entry) => entry.id === sectionId) : -1;
  const section = layout && sectionIndex >= 0 ? layout.sections[sectionIndex] : null;

  const mutateSection = (fn: (sections: SectionSetting[]) => void) => {
    update((next) => {
      const targetLayout = next.layout[selectedPage];
      fn(targetLayout.sections);
    });
  };

  return (
    <div className="builder-inspector-body">
      <div className="inspector-inner">
        <div className="inspector-head">
          <span className="inspector-kicker">
            {isChrome ? <Palette size={13} aria-hidden="true" /> : <PencilLine size={13} aria-hidden="true" />}
            {isChrome ? 'Site chrome' : `Editing ${selectedPage} page`}
          </span>
          <h3>{section?.label ?? spec.title}</h3>
          <p>{spec.hint}</p>
        </div>

        {section && layout && (
          <div className="inspector-controls">
            <div className="inspector-control">
              <span className="inspector-control-label">Visible on the site</span>
              <button
                type="button"
                className={`builder-visibility${section.visible ? ' on' : ''}`}
                aria-pressed={section.visible}
                onClick={() =>
                  mutateSection((sections) => {
                    const target = sections.find((entry) => entry.id === sectionId);
                    if (target) target.visible = !target.visible;
                  })
                }
              >
                {section.visible ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                {section.visible ? 'Visible' : 'Hidden'}
              </button>
            </div>

            {sectionId !== 'hero' && (
              <label className="inspector-control">
                <span className="inspector-control-label">Section background</span>
                <select
                  className="select-control"
                  value={section.tone}
                  onChange={(event) =>
                    update(
                      (next) => {
                        const target = next.layout[selectedPage].sections.find((entry) => entry.id === sectionId);
                        if (target) target.tone = event.target.value as BlockTone;
                      },
                      { mergeKey: `layout.${selectedPage}.sections.${sectionId}.tone` },
                    )
                  }
                >
                  {TONE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="inspector-control">
              <span className="inspector-control-label">Position on the page</span>
              <div className="builder-block-toolbar">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={sectionIndex <= 0}
                  onClick={() =>
                    mutateSection((sections) => {
                      const target = sections.findIndex((entry) => entry.id === sectionId);
                      if (target <= 0) return;
                      const [item] = sections.splice(target, 1);
                      sections.splice(target - 1, 0, item);
                    })
                  }
                >
                  <ChevronUp size={14} aria-hidden="true" /> Move up
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={sectionIndex >= layout.sections.length - 1}
                  onClick={() =>
                    mutateSection((sections) => {
                      const target = sections.findIndex((entry) => entry.id === sectionId);
                      if (target < 0 || target >= sections.length - 1) return;
                      const [item] = sections.splice(target, 1);
                      sections.splice(target + 1, 0, item);
                    })
                  }
                >
                  <ChevronDown size={14} aria-hidden="true" /> Move down
                </button>
              </div>
            </div>
          </div>
        )}

        {spec.sections.map((entry, index) =>
          entry.type === 'fields' ? (
            <FieldsGroup
              key={index}
              title={entry.title}
              hint={entry.hint}
              root={entry.root}
              fields={entry.fields}
              draft={draft}
              update={update}
            />
          ) : (
            <ListGroup key={index} section={entry} draft={draft} update={update} />
          ),
        )}

        <div className="inspector-tip">
          <Sparkles size={14} aria-hidden="true" />
          <span>
            Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save. Press <kbd>Ctrl</kbd> + <kbd>Z</kbd> to undo.
          </span>
        </div>
      </div>
    </div>
  );
}
