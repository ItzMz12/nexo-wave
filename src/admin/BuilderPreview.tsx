import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import {
  ArrowRight,
  Hash,
  Info,
  LifeBuoy,
  LockKeyhole,
  Menu,
  Send,
} from 'lucide-react';
import type { PageKey } from '../../shared/content';
import { resolvePageLayout } from '../../shared/content';
import type { ContentMap } from '../lib/content';
import { DraftContentProvider, designCssVars } from '../lib/content';
import { HomePage } from '../pages/Home';
import { InfoPage } from '../pages/Info';
import { CustomBlocks } from '../components/CustomBlocks';

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

const DEVICE_WIDTHS: Record<PreviewDevice, number> = {
  desktop: 1180,
  tablet: 768,
  mobile: 390,
};

export const PREVIEW_PATHS: Record<PageKey, string> = {
  home: '/',
  info: '/info',
  support: '/support',
  chat: '/chat',
};

function toneOf(draft: ContentMap, page: PageKey, id: string): string {
  const section = resolvePageLayout(draft.layout, page).sections.find((entry) => entry.id === id);
  return `block-tone-${section?.tone || 'default'}`;
}

export function BuilderPreview({
  draft,
  page,
  device,
  selected,
  onSelect,
}: {
  draft: ContentMap;
  page: PageKey;
  device: PreviewDevice;
  selected: string;
  onSelect: (key: string) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(620);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const update = () => setAvailable(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = frameRef.current;
    if (!root) return;
    const all = Array.from(root.querySelectorAll<HTMLElement>('[data-block]'));
    for (const element of all) {
      element.classList.toggle('is-builder-selected', selected !== 'theme' && element.getAttribute('data-block') === selected);
    }
  }, [selected, draft, page, device, available]);

  const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    // The preview is for editing, not navigating or submitting.
    event.preventDefault();
    event.stopPropagation();
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-block]');
    if (!target) return;
    const key = target.getAttribute('data-block');
    if (key) onSelect(key);
  };

  const width = DEVICE_WIDTHS[device];
  const scale = Math.max(0.28, Math.min(1, (available - 32) / width));
  const zoomStyle = { width, zoom: scale } as CSSProperties;
  const previewStyle = designCssVars(draft.design, draft.site.brand.accent) as CSSProperties;

  const brand = draft.site.brand;
  const nav = draft.site.nav;
  const footer = draft.site.footer;
  const mark = (brand.mark || brand.name.charAt(0) || 'N').slice(0, 2);
  const links: { to: string; label: string; page: PageKey }[] = [
    { to: '/', label: nav.home, page: 'home' },
    { to: '/info', label: nav.info, page: 'info' },
    { to: '/support', label: nav.support, page: 'support' },
    { to: '/chat', label: nav.chat, page: 'chat' },
  ];

  return (
    <div
      ref={viewportRef}
      className={`builder-viewport device-${device}`}
      onClickCapture={handleClickCapture}
    >
      <div ref={frameRef} className="builder-zoom" style={zoomStyle}>
        <div
          className={`site-preview preview-${device}`}
          style={previewStyle}
          data-bg-style={draft.design.backgroundStyle}
          data-section-style={draft.design.sectionStyle}
        >
          <div className="app-shell">
            {brand.announcementEnabled && brand.announcement.trim() && (
              <div className="announcement" data-block="site:header">
                <div className="container announcement-inner">
                  <span className="announcement-dot" aria-hidden="true" />
                  <span>{brand.announcement}</span>
                </div>
              </div>
            )}

            <header className="site-header" data-block="site:header">
              <div className="container header-inner">
                <a className="brand" href="#/" aria-label={`${brand.name} home`}>
                  <span className="brand-mark">{mark}</span>
                  <span className="brand-text">
                    <span className="brand-name">{brand.name}</span>
                    <span className="brand-tiny">{brand.kicker}</span>
                  </span>
                </a>

                <nav className="desktop-nav" aria-label="Main navigation">
                  {links.map((link) => (
                    <span key={link.to} className={`nav-link${link.page === page ? ' active' : ''}`}>
                      {link.label}
                    </span>
                  ))}
                </nav>

                <div className="header-actions">
                  <span className="btn btn-ghost btn-sm">{nav.login}</span>
                  <span className="btn btn-primary btn-sm">
                    {nav.register}
                    <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </div>

                <span className="icon-btn menu-btn" aria-hidden="true">
                  <Menu size={21} />
                </span>
              </div>
            </header>

            <main className="site-main">
              <DraftContentProvider value={draft}>
                {page === 'home' && <HomePage />}
                {page === 'info' && <InfoPage />}
                {page === 'support' && <SupportPreview draft={draft} />}
                {page === 'chat' && <ChatPreview draft={draft} />}
              </DraftContentProvider>
            </main>

            <footer className="site-footer" data-block="site:footer">
              <div className="container footer-grid">
                <div className="footer-brand">
                  <a className="brand" href="#/">
                    <span className="brand-mark">{mark}</span>
                    <span className="brand-name">{brand.name}</span>
                  </a>
                  <p>{brand.tagline}</p>
                  {brand.discordUrl && (
                    <a className="footer-mail" href={brand.discordUrl}>
                      {brand.discordLabel || 'Join our Discord'}
                    </a>
                  )}
                  {brand.supportEmail && (
                    <a className="footer-mail" href={`mailto:${brand.supportEmail}`}>
                      {brand.supportEmail}
                    </a>
                  )}
                </div>
                <div className="footer-col">
                  <h3>{footer.exploreTitle}</h3>
                  <a href="#/">{nav.home}</a>
                  <a href="#/info">{nav.info}</a>
                  <a href="#/support">{nav.support}</a>
                  <a href="#/chat">{nav.chat}</a>
                </div>
                <div className="footer-col">
                  <h3>{footer.spaceTitle}</h3>
                  <a href="#/login">{nav.login}</a>
                  <a href="#/register">{nav.register}</a>
                </div>
              </div>
              <div className="container footer-bottom">
                <span>{brand.footerText}</span>
                <span className="footer-badge">{footer.badge}</span>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Static previews for pages that need an account or live data        */
/* ------------------------------------------------------------------ */

function SupportPreview({ draft }: { draft: ContentMap }) {
  const support = draft.support;
  const layout = resolvePageLayout(draft.layout, 'support');
  const visible = (id: string) => layout.sections.some((section) => section.id === id && section.visible);
  const orderOf = (id: string) => {
    const index = layout.sections.findIndex((section) => section.id === id);
    return index < 0 ? 90 : index;
  };

  return (
    <div className="page-section-stack">
      {visible('hero') && (
        <section className="page-hero" style={{ order: orderOf('hero') }} data-block="support:hero">
          <div className="page-hero-glow" aria-hidden="true" />
          <div className="container">
            <span className="eyebrow">{support.eyebrow}</span>
            <h1>{support.title}</h1>
            <p>{support.intro}</p>
          </div>
        </section>
      )}

      {visible('faq') && (
        <section
          className={`section section-tight ${toneOf(draft, 'support', 'faq')}`}
          style={{ order: orderOf('faq') }}
          data-block="support:faq"
        >
          <div className="container">
            <div className="section-heading section-heading-left support-faq-head">
              <span className="eyebrow">{support.faqEyebrow}</span>
              <h2>{support.faqTitle}</h2>
              <p>{support.faqSubtitle}</p>
            </div>
            <div className="faq-list">
              {support.faqs.map((faq, index) => (
                <details key={`${faq.q}-${index}`} className="faq-item" open={index === 0}>
                  <summary>
                    <span>{faq.q}</span>
                    <span aria-hidden="true">⌄</span>
                  </summary>
                  <div className="faq-answer">
                    <p>{faq.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {visible('tickets') && (
        <section
          className={`section section-tight ${toneOf(draft, 'support', 'tickets')}`}
          style={{ order: orderOf('tickets') }}
          data-block="support:tickets"
        >
          <div className="container">
            <div className="section-heading section-heading-left support-ticket-head">
              <span className="eyebrow">{support.ticketsEyebrow}</span>
              <h2>{support.ticketsHeading}</h2>
              <p>{support.ticketsSubheading}</p>
            </div>
            <div className="signin-gate">
              <span className="signin-gate-icon">
                <LockKeyhole size={26} aria-hidden="true" />
              </span>
              <div>
                <h3>{support.signinTitle}</h3>
                <p>{support.signinText}</p>
              </div>
              <div className="signin-gate-actions">
                <span className="btn btn-secondary">{draft.site.nav.login}</span>
                <span className="btn btn-primary">
                  {draft.site.nav.register} <ArrowRight size={16} aria-hidden="true" />
                </span>
              </div>
              <LifeBuoy className="signin-gate-deco" size={140} aria-hidden="true" />
            </div>
          </div>
        </section>
      )}

      <div className="custom-blocks-wrap">
        <CustomBlocks page="support" layout={layout} />
      </div>
    </div>
  );
}

function ChatPreview({ draft }: { draft: ContentMap }) {
  const chat = draft.chat;
  const layout = resolvePageLayout(draft.layout, 'chat');
  const visible = (id: string) => layout.sections.some((section) => section.id === id && section.visible);
  const orderOf = (id: string) => {
    const index = layout.sections.findIndex((section) => section.id === id);
    return index < 0 ? 90 : index;
  };
  const rooms = chat.rooms;
  const firstRoom = rooms[0];

  return (
    <div className="page-section-stack">
      {visible('hero') && (
        <section
          className="page-hero page-hero-compact"
          style={{ order: orderOf('hero') }}
          data-block="chat:hero"
        >
          <div className="page-hero-glow" aria-hidden="true" />
          <div className="container">
            <span className="eyebrow">{chat.eyebrow}</span>
            <h1>{chat.title}</h1>
            <p>{chat.intro}</p>
          </div>
        </section>
      )}

      {visible('room') && (
        <section
          className={`section section-tight chat-section ${toneOf(draft, 'chat', 'room')}`}
          style={{ order: orderOf('room') }}
          data-block="chat:room"
        >
          <div className="container">
            <div className="notice notice-info chat-notice">
              <Info size={16} aria-hidden="true" />
              <span>{chat.notice}</span>
            </div>

            <div className="chat-shell preview-chat-shell">
              <aside className="chat-rooms" aria-label="Chat rooms">
                <div className="chat-rooms-head">
                  <span>{chat.roomsLabel}</span>
                  <span className="badge badge-neutral">{rooms.length}</span>
                </div>
                <div className="room-list">
                  {rooms.map((room, index) => (
                    <span key={room.id} className={`room-btn${index === 0 ? ' active' : ''}`}>
                      <span className="room-icon">
                        <Hash size={16} aria-hidden="true" />
                      </span>
                      <span className="room-text">
                        <strong>{room.name}</strong>
                        <small>{room.description}</small>
                      </span>
                    </span>
                  ))}
                </div>
                <div className="chat-user-card">
                  <span className="avatar avatar-sm preview-avatar">NW</span>
                  <div>
                    <strong>Guest</strong>
                    <small>Member</small>
                  </div>
                </div>
              </aside>

              <section className="chat-main" aria-label="Conversation preview">
                <header className="chat-head">
                  <div className="chat-head-title">
                    <span className="chat-hash">
                      <Hash size={19} aria-hidden="true" />
                    </span>
                    <div>
                      <h2>{firstRoom?.name ?? 'Community chat'}</h2>
                      <p>{firstRoom?.description ?? 'Pick a room to start reading.'}</p>
                    </div>
                  </div>
                </header>

                <div className="chat-messages preview-chat-messages">
                  <div className="chat-day">
                    <span>Today</span>
                  </div>
                  <div className="chat-msg">
                    <span className="avatar avatar-sm preview-avatar">NW</span>
                    <div className="chat-msg-main">
                      <div className="chat-msg-meta">
                        <strong>Nova</strong>
                        <span className="chat-role-tag">Staff</span>
                        <time>Just now</time>
                      </div>
                      <div className="chat-bubble-wrap">
                        <p className="chat-bubble">Welcome to {draft.site.brand.name}. Say hello in the lounge!</p>
                      </div>
                    </div>
                  </div>
                  <div className="chat-msg">
                    <span className="avatar avatar-sm preview-avatar preview-avatar-alt">RI</span>
                    <div className="chat-msg-main">
                      <div className="chat-msg-meta">
                        <strong>Riley</strong>
                        <time>Just now</time>
                      </div>
                      <div className="chat-bubble-wrap">
                        <p className="chat-bubble">Happy to be here. This place feels calm and friendly.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="chat-composer preview-composer">
                  <span className="preview-placeholder">{chat.composerPlaceholder}</span>
                  <span className="btn btn-primary composer-send">
                    <Send size={16} aria-hidden="true" />
                    <span>Send</span>
                  </span>
                </div>
              </section>
            </div>
          </div>
        </section>
      )}

      <div className="custom-blocks-wrap">
        <CustomBlocks page="chat" layout={layout} />
      </div>
    </div>
  );
}
