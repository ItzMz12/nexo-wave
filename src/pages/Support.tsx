import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, LifeBuoy, LockKeyhole } from 'lucide-react';
import { TicketBoard } from '../components/TicketBoard';
import { CustomBlocks } from '../components/CustomBlocks';
import { useAuth } from '../lib/auth';
import { useContent } from '../lib/content';
import { resolvePageLayout } from '../../shared/content';

export function SupportPage() {
  const { content } = useContent();
  const { user } = useAuth();
  const support = content.support;
  const pageLayout = resolvePageLayout(content.layout, 'support');

  const visible = (id: string) => pageLayout.sections.some((section) => section.id === id && section.visible);
  const orderOf = (id: string) => {
    const index = pageLayout.sections.findIndex((section) => section.id === id);
    return index < 0 ? 90 : index;
  };
  const toneOf = (id: string) => {
    const section = pageLayout.sections.find((entry) => entry.id === id);
    return `block-tone-${section?.tone || 'default'}`;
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
          className={`section section-tight ${toneOf('faq')}`}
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
                    <ChevronDown size={19} aria-hidden="true" />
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
          className={`section section-tight ${toneOf('tickets')}`}
          id="tickets"
          style={{ order: orderOf('tickets') }}
          data-block="support:tickets"
        >
          <div className="container">
            <div className="section-heading section-heading-left support-ticket-head">
              <span className="eyebrow">{support.ticketsEyebrow}</span>
              <h2>{support.ticketsHeading}</h2>
              <p>{support.ticketsSubheading}</p>
            </div>

            {user ? (
              <TicketBoard />
            ) : (
              <div className="signin-gate">
                <span className="signin-gate-icon">
                  <LockKeyhole size={26} aria-hidden="true" />
                </span>
                <div>
                  <h3>{support.signinTitle}</h3>
                  <p>{support.signinText}</p>
                </div>
                <div className="signin-gate-actions">
                  <Link to="/login?next=%2Fsupport" className="btn btn-secondary">
                    {content.site.nav.login}
                  </Link>
                  <Link to="/register?next=%2Fsupport" className="btn btn-primary">
                    {content.site.nav.register} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
                <LifeBuoy className="signin-gate-deco" size={140} aria-hidden="true" />
              </div>
            )}
          </div>
        </section>
      )}

      <div className="custom-blocks-wrap">
        <CustomBlocks page="support" layout={pageLayout} />
      </div>
    </div>
  );
}
