import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  CONTENT_KEYS,
  cloneContent,
  DEFAULT_CONTENT,
  DEFAULT_DESIGN,
  FONT_CHOICES,
  mergeAllContent,
} from '../../shared/content';
import type { ContentKey, ContentMap, DesignSettings } from '../../shared/content';
import { api } from './api';

interface ContentContextValue {
  content: ContentMap;
  loading: boolean;
  updatedAt: string | null;
  refresh: () => Promise<void>;
}

const ContentContext = createContext<ContentContextValue | null>(null);

/* ------------------------------------------------------------------ */
/* Design helpers                                                      */
/* ------------------------------------------------------------------ */

const FONT_STACKS: Record<string, string> = {
  'Space Grotesk': "'Space Grotesk Variable', 'Space Grotesk', system-ui, sans-serif",
  Manrope: "'Manrope Variable', 'Manrope', system-ui, -apple-system, sans-serif",
  Georgia: "Georgia, 'Times New Roman', serif",
  System: "system-ui, -apple-system, 'Segoe UI', sans-serif",
};

export const SECTION_PADDING: Record<DesignSettings['density'], string> = {
  compact: '56px',
  comfortable: '88px',
  roomy: '116px',
};

function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function safeHex(value: unknown, fallback: string): string {
  return isHex(value) ? value.toLowerCase() : fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(a: string, b: string, amount: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * amount).toString(16).padStart(2, '0');
  return `#${mix(ar, br)}${mix(ag, bg)}${mix(ab, bb)}`;
}

function contrastInk(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#04211e' : '#ffffff';
}

function fontStack(name: unknown, fallback: string): string {
  if (typeof name !== 'string') return FONT_STACKS[fallback];
  return FONT_STACKS[name] ?? FONT_STACKS[fallback] ?? FONT_STACKS.System;
}

/**
 * CSS custom properties for a design. Used on the live site (document root)
 * and inside the visual builder preview so both always match.
 */
export function designCssVars(designInput: DesignSettings | undefined, accentInput: string): Record<string, string> {
  const design: DesignSettings = { ...DEFAULT_DESIGN, ...(designInput ?? {}) };
  const colors = { ...DEFAULT_DESIGN.colors, ...(design.colors ?? {}) };
  const background = safeHex(colors.background, DEFAULT_DESIGN.colors.background);
  const backgroundDeep = safeHex(colors.backgroundDeep, DEFAULT_DESIGN.colors.backgroundDeep);
  const surface = safeHex(colors.surface, DEFAULT_DESIGN.colors.surface);
  const surface2 = safeHex(colors.surface2, DEFAULT_DESIGN.colors.surface2);
  const text = safeHex(colors.text, DEFAULT_DESIGN.colors.text);
  const muted = safeHex(colors.muted, DEFAULT_DESIGN.colors.muted);
  const secondary = safeHex(colors.secondary, DEFAULT_DESIGN.colors.secondary);
  const accent = safeHex(accentInput, DEFAULT_CONTENT.site.brand.accent);

  const radius = Math.min(40, Math.max(0, Number(design.radius) || DEFAULT_DESIGN.radius));
  const width = Math.min(1440, Math.max(940, Number(design.containerWidth) || DEFAULT_DESIGN.containerWidth));
  const density = design.density in SECTION_PADDING ? design.density : 'comfortable';
  const buttonRadius =
    design.buttonStyle === 'square' ? '4px' : design.buttonStyle === 'rounded' ? '12px' : '999px';

  return {
    '--bg': background,
    '--bg-deep': backgroundDeep,
    '--surface': surface,
    '--surface-2': surface2,
    '--surface-3': mixHex(surface2, '#ffffff', 0.09),
    '--text': text,
    '--text-soft': rgba(text, 0.84),
    '--muted': muted,
    '--line': rgba(text, 0.14),
    '--line-strong': rgba(text, 0.27),
    '--accent': accent,
    '--accent-ink': contrastInk(accent),
    '--accent-2': secondary,
    '--display': fontStack(design.headingFont, 'Space Grotesk'),
    '--body': fontStack(design.bodyFont, 'Manrope'),
    '--radius': `${radius}px`,
    '--container-max': `${width}px`,
    '--section-pad': SECTION_PADDING[density],
    '--btn-radius': buttonRadius,
  };
}

/** Apply design settings to the real page (header, footer, background, fonts). */
export function applyDesignToDocument(designInput: DesignSettings | undefined, accentInput: string): void {
  const design: DesignSettings = { ...DEFAULT_DESIGN, ...(designInput ?? {}) };
  const root = document.documentElement;
  const vars = designCssVars(design, accentInput);
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.dataset.bgStyle = ['aurora', 'plain', 'grid', 'waves'].includes(design.backgroundStyle)
    ? design.backgroundStyle
    : 'aurora';
  root.dataset.sectionStyle = ['cards', 'flat', 'outline'].includes(design.sectionStyle)
    ? design.sectionStyle
    : 'cards';
}

export function useDesignStyle(): Record<string, string> {
  const { content } = useContent();
  return useMemo(
    () => designCssVars(content.design, content.site.brand.accent),
    [content.design, content.site.brand.accent],
  );
}

/* ------------------------------------------------------------------ */
/* Providers                                                           */
/* ------------------------------------------------------------------ */

export function ContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ContentMap>(() => mergeAllContent({}));
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ content: Partial<Record<ContentKey, unknown>>; updatedAt: string }>('/content');
      const merged = mergeAllContent(data.content);
      setContent(merged);
      setUpdatedAt(data.updatedAt);
    } catch {
      // Keep the last good content (or the built-in defaults) if the server is unreachable.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Update the tab title, theme colours, fonts, and background whenever they change.
  const brand = content.site.brand;
  useEffect(() => {
    document.title = brand.name || DEFAULT_CONTENT.site.brand.name;
    applyDesignToDocument(content.design, brand.accent);
  }, [brand.name, brand.accent, content.design]);

  return (
    <ContentContext.Provider value={{ content, loading, updatedAt, refresh }}>
      {children}
    </ContentContext.Provider>
  );
}

/** Lets the builder preview render real pages with the unsaved draft content. */
export function DraftContentProvider({ value, children }: { value: ContentMap; children: ReactNode }) {
  const refresh = useCallback(async () => {}, []);
  const contextValue = useMemo<ContentContextValue>(
    () => ({ content: value, loading: false, updatedAt: null, refresh }),
    [value, refresh],
  );
  return <ContentContext.Provider value={contextValue}>{children}</ContentContext.Provider>;
}

export function useContent(): ContentContextValue {
  const context = useContext(ContentContext);
  if (!context) throw new Error('useContent must be used inside ContentProvider');
  return context;
}

export { CONTENT_KEYS, DEFAULT_CONTENT, cloneContent, FONT_CHOICES };
export type { ContentKey, ContentMap };
