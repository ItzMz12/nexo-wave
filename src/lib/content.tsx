import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { CONTENT_KEYS, cloneContent, DEFAULT_CONTENT, mergeAllContent } from '../../shared/content';
import type { ContentKey, ContentMap } from '../../shared/content';
import { api } from './api';

interface ContentContextValue {
  content: ContentMap;
  loading: boolean;
  updatedAt: string | null;
  refresh: () => Promise<void>;
}

const ContentContext = createContext<ContentContextValue | null>(null);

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

  // Update the tab title and accent colour whenever the brand content changes.
  const brand = content.site.brand;
  useEffect(() => {
    document.title = brand.name || DEFAULT_CONTENT.site.brand.name;
    const accent = /^#[0-9a-fA-F]{6}$/.test(brand.accent) ? brand.accent : DEFAULT_CONTENT.site.brand.accent;
    const root = document.documentElement;
    root.style.setProperty('--accent', accent);
    const red = parseInt(accent.slice(1, 3), 16);
    const green = parseInt(accent.slice(3, 5), 16);
    const blue = parseInt(accent.slice(5, 7), 16);
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
    root.style.setProperty('--accent-ink', luminance > 0.58 ? '#04211e' : '#ffffff');
  }, [brand.name, brand.accent]);

  return (
    <ContentContext.Provider value={{ content, loading, updatedAt, refresh }}>
      {children}
    </ContentContext.Provider>
  );
}

export function useContent(): ContentContextValue {
  const context = useContext(ContentContext);
  if (!context) throw new Error('useContent must be used inside ContentProvider');
  return context;
}

export { CONTENT_KEYS, DEFAULT_CONTENT, cloneContent };
export type { ContentKey, ContentMap };
