import { LifeBuoy, Mail, ArrowRight } from 'lucide-react';
import { ActionLink } from '../components/ActionLink';
import { useContent } from '../lib/content';

export function InfoPage() {
  const { content } = useContent();
  const { info, site } = content;

  const scrollToSection = (index: number) => {
    document.getElementById(`info-section-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section className="page-hero">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">{info.eyebrow}</span>
          <h1>{info.title}</h1>
          <p>{info.intro}</p>
        </div>
      </section>

      <section className="section info-section">
        <div className="container info-layout">
          <aside className="info-toc">
            <div className="toc-card">
              <p className="toc-label">{info.tocTitle}</p>
              <nav aria-label="Information sections">
                {info.sections.map((section, index) => (
                  <button key={`${section.heading}-${index}`} type="button" onClick={() => scrollToSection(index)}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    {section.heading || `Section ${index + 1}`}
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
            {info.sections.map((section, index) => (
              <article key={`${section.heading}-${index}`} id={`info-section-${index}`} className="info-card">
                <span className="info-index">{String(index + 1).padStart(2, '0')}</span>
                <h2>{section.heading}</h2>
                <p>{section.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-tight">
        <div className="container">
          <div className="contact-panel">
            <div className="contact-copy">
              <span className="eyebrow">{info.contact.eyebrow}</span>
              <h2>{info.contact.title}</h2>
              <p>{info.contact.text}</p>
            </div>
            <div className="contact-actions">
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
    </>
  );
}
