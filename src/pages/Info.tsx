import { Fragment } from 'react';
import { LifeBuoy, Mail, ArrowRight, MessagesSquare } from 'lucide-react';
import { ActionLink } from '../components/ActionLink';
import { CustomBlocks } from '../components/CustomBlocks';
import { useContent } from '../lib/content';
import { resolvePageLayout, type SectionSetting } from '../../shared/content';

export function InfoPage() {
  const { content } = useContent();
  const { info } = content;
  const brand = content.site.brand;
  const pageLayout = resolvePageLayout(content.layout, 'info');
  const visibleSections = pageLayout.sections.filter((section) => section.visible);
  const tone = (section: SectionSetting) => `block-tone-${section.tone || 'default'}`;

  const scrollToSection = (index: number) => {
    document.getElementById(`info-section-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderSection = (section: SectionSetting) => {
    switch (section.id) {
      case 'hero':
        return (
          <section key="hero" className="page-hero" data-block="info:hero">
            <div className="page-hero-glow" aria-hidden="true" />
            <div className="container">
              <span className="eyebrow">{info.eyebrow}</span>
              <h1>{info.title}</h1>
              <p>{info.intro}</p>
            </div>
          </section>
        );

      case 'sections':
        return (
          <section
            key="sections"
            className={`section info-section ${tone(section)}`}
            data-block="info:sections"
          >
            <div className="container info-layout">
              <aside className="info-toc">
                <div className="toc-card">
                  <p className="toc-label">{info.tocTitle}</p>
                  <nav aria-label="Information sections">
                    {info.sections.map((item, index) => (
                      <button
                        key={`${item.heading}-${index}`}
                        type="button"
                        onClick={() => scrollToSection(index)}
                      >
                        <span>{String(index + 1).padStart(2, '0')}</span>
                        {item.heading || `Section ${index + 1}`}
                      </button>
                    ))}
                  </nav>
                </div>
                <div className="toc-help">
                  <LifeBuoy size={22} aria-hidden="true" />
                  <strong>{info.helpTitle}</strong>
                  <p>{info.helpText}</p>
                  <a href="/support">
                    {info.helpLink}
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </div>
              </aside>

              <div className="info-content">
                {info.sections.map((item, index) => (
                  <article
                    key={`${item.heading}-${index}`}
                    id={`info-section-${index}`}
                    className="info-card"
                  >
                    <span className="info-index">{String(index + 1).padStart(2, '0')}</span>
                    <h2>{item.heading}</h2>
                    <p className="info-body">{item.body}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );

      case 'contact':
        return (
          <section
            key="contact"
            className={`section section-tight ${tone(section)}`}
            data-block="info:contact"
          >
            <div className="container">
              <div className="contact-panel">
                <div className="contact-copy">
                  <span className="eyebrow">{info.contact.eyebrow}</span>
                  <h2>{info.contact.title}</h2>
                  <p>{info.contact.text}</p>
                </div>
                <div className="contact-actions">
                  {brand.discordUrl && (
                    <a className="contact-mail" href={brand.discordUrl} target="_blank" rel="noreferrer">
                      <MessagesSquare size={17} aria-hidden="true" />
                      {brand.discordLabel || 'Join our Discord'}
                    </a>
                  )}
                  {info.contact.email && (
                    <a className="contact-mail" href={`mailto:${info.contact.email}`}>
                      <Mail size={17} aria-hidden="true" />
                      {info.contact.email}
                    </a>
                  )}
                  <ActionLink href="/support" className="btn btn-primary">
                    {info.contact.buttonLabel}
                    <ArrowRight size={16} aria-hidden="true" />
                  </ActionLink>
                </div>
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <>
      {visibleSections.map((section) => (
        <Fragment key={section.id}>{renderSection(section)}</Fragment>
      ))}
      <CustomBlocks page="info" layout={pageLayout} />
    </>
  );
}
