import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, LifeBuoy, LockKeyhole } from 'lucide-react';
import { TicketBoard } from '../components/TicketBoard';
import { useAuth } from '../lib/auth';
import { useContent } from '../lib/content';

export function SupportPage() {
  const { content } = useContent();
  const { user } = useAuth();
  const support = content.support;

  return (
    <>
      <section className="page-hero">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">{support.eyebrow}</span>
          <h1>{support.title}</h1>
          <p>{support.intro}</p>
        </div>
      </section>

      <section className="section section-tight">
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

      <section className="section section-tight" id="tickets">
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
                  Sign in
                </Link>
                <Link to="/register?next=%2Fsupport" className="btn btn-primary">
                  Create account <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <LifeBuoy className="signin-gate-deco" size={140} aria-hidden="true" />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
