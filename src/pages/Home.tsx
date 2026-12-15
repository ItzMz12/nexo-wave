import { Fragment } from 'react';
import {
  ArrowRight,
  BookOpen,
  LifeBuoy,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { ActionLink } from '../components/ActionLink';
import { CustomBlocks } from '../components/CustomBlocks';
import { useContent } from '../lib/content';
import { resolvePageLayout, type SectionSetting } from '../../shared/content';

const FEATURE_ICONS: Record<string, LucideIcon> = {
  messages: MessagesSquare,
  'life-buoy': LifeBuoy,
  sparkles: Sparkles,
  waves: Waves,
  shield: ShieldCheck,
  'book-open': BookOpen,
};

export function HomePage() {
  const { content } = useContent();
  const { brand, hero, stats, featuresIntro, features, stepsIntro, steps, cta, design } = {
    ...content.home,
    brand: content.site.brand,
    design: content.design,
  };

  const pageLayout = resolvePageLayout(content.layout, 'home');
  const visibleSections = pageLayout.sections.filter((section) => section.visible);
  const mark = (brand.mark || brand.name.charAt(0) || 'N').slice(0, 2);
  const floating = features.slice(0, 3);
  const tone = (section: SectionSetting) => `block-tone-${section.tone || 'default'}`;

  const renderSection = (section: SectionSetting) => {
    switch (section.id) {
      case 'hero':
        return (
          <section
            key="hero"
            className={`hero${design.heroLayout === 'centered' ? ' hero-layout-centered' : ''}`}
            data-block="home:hero"
          >
            <div className="hero-aurora hero-aurora-one" aria-hidden="true" />
            <div className="hero-aurora hero-aurora-two" aria-hidden="true" />
            <div className="hero-grid-lines" aria-hidden="true" />

            <div className="container hero-grid">
              <div className="hero-copy">
                <span className="eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  {hero.eyebrow}
                </span>
                <h1 className="hero-title">
                  {hero.title}{' '}
                  {hero.highlight && <span className="text-gradient">{hero.highlight}</span>}
                </h1>
                <p className="hero-sub">{hero.subtitle}</p>
                <div className="hero-actions">
                  {hero.primaryLabel && (
                    <ActionLink href={hero.primaryHref} className="btn btn-primary btn-lg">
                      {hero.primaryLabel}
                      <ArrowRight size={18} aria-hidden="true" />
                    </ActionLink>
                  )}
                  {hero.secondaryLabel && (
                    <ActionLink href={hero.secondaryHref} className="btn btn-secondary btn-lg">
                      {hero.secondaryLabel}
                    </ActionLink>
                  )}
                </div>
                <div className="hero-trust">
                  <span className="hero-trust-avatars" aria-hidden="true">
                    {['N', 'W', 'C'].map((letter, index) => (
                      <span key={letter} className={`trust-bubble trust-bubble-${index}`}>
                        {letter}
                      </span>
                    ))}
                  </span>
                  <span>{hero.trustText}</span>
                </div>
              </div>

              <div className="hero-stage" aria-hidden="true">
                <div className="stage-halo" />
                <div className="stage-orbit stage-orbit-one" />
                <div className="stage-orbit stage-orbit-two" />
                <div className="stage-core">
                  <span className="stage-mark">{mark}</span>
                  <strong className="stage-name">{brand.name}</strong>
                  <p>{brand.tagline}</p>
                </div>
                {floating.map((feature, index) => {
                  const Icon = FEATURE_ICONS[feature.icon] ?? MessagesSquare;
                  return (
                    <div key={`${feature.title}-${index}`} className={`stage-chip stage-chip-${index}`}>
                      <span className="stage-chip-icon">
                        <Icon size={16} />
                      </span>
                      <span>{feature.title}</span>
                    </div>
                  );
                })}
                <svg className="stage-wave" viewBox="0 0 520 100" preserveAspectRatio="none">
                  <path
                    d="M0,55 C80,10 150,90 240,48 C320,10 400,80 520,34 L520,100 L0,100 Z"
                    fill="url(#waveFill)"
                    opacity="0.7"
                  />
                  <path
                    d="M0,68 C90,28 170,95 260,60 C350,26 430,88 520,52"
                    fill="none"
                    stroke="rgba(255,255,255,0.35)"
                    strokeWidth="2"
                  />
                  <defs>
                    <linearGradient id="waveFill" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.1" />
                      <stop offset="55%" stopColor="var(--accent)" stopOpacity="0.55" />
                      <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0.18" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>
          </section>
        );

      case 'stats':
        if (stats.length === 0) return null;
        return (
          <section key="stats" className={`stats-band ${tone(section)}`} data-block="home:stats">
            <div className="container stats-grid">
              {stats.map((stat, index) => (
                <div key={`${stat.label}-${index}`} className="stat-item">
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>
          </section>
        );

      case 'features':
        return (
          <section key="features" className={`section ${tone(section)}`} data-block="home:features">
            <div className="container">
              <div className="section-heading">
                <span className="eyebrow">{featuresIntro.eyebrow}</span>
                <h2>{featuresIntro.title}</h2>
                <p>{featuresIntro.subtitle}</p>
              </div>
              <div className="features-grid">
                {features.map((feature, index) => {
                  const Icon = FEATURE_ICONS[feature.icon] ?? MessagesSquare;
                  return (
                    <article key={`${feature.title}-${index}`} className="feature-card">
                      <span className="feature-icon">
                        <Icon size={23} aria-hidden="true" />
                      </span>
                      <h3>{feature.title}</h3>
                      <p>{feature.text}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'steps':
        return (
          <section key="steps" className={`section section-tight ${tone(section)}`} data-block="home:steps">
            <div className="container">
              <div className="section-heading section-heading-left">
                <span className="eyebrow">{stepsIntro.eyebrow}</span>
                <h2>{stepsIntro.title}</h2>
              </div>
              <div className="steps-grid">
                {steps.map((step, index) => (
                  <article key={`${step.title}-${index}`} className="step-card">
                    <span className="step-number">{String(index + 1).padStart(2, '0')}</span>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );

      case 'cta':
        return (
          <section key="cta" className={`section ${tone(section)}`} data-block="home:cta">
            <div className="container">
              <div className="cta-panel">
                <div className="cta-ring cta-ring-one" aria-hidden="true" />
                <div className="cta-ring cta-ring-two" aria-hidden="true" />
                <span className="eyebrow">{cta.eyebrow}</span>
                <h2>{cta.title}</h2>
                <p>{cta.text}</p>
                {cta.primaryLabel && (
                  <ActionLink href={cta.primaryHref} className="btn btn-primary btn-lg">
                    {cta.primaryLabel}
                    <ArrowRight size={18} aria-hidden="true" />
                  </ActionLink>
                )}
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
      <CustomBlocks page="home" layout={pageLayout} />
    </>
  );
}
