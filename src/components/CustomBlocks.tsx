import { ArrowRight, Info, Quote } from 'lucide-react';
import type { CustomBlock, PageKey, PageLayout } from '../../shared/content';
import { isSafeImageUrl } from '../../shared/content';
import { ActionLink } from './ActionLink';

function toneClass(tone: CustomBlock['tone']): string {
  return `block-tone-${tone}`;
}

function BlockImage({ block }: { block: CustomBlock }) {
  if (!isSafeImageUrl(block.imageUrl)) return null;
  return (
    <figure className="custom-image-figure">
      <img src={block.imageUrl} alt={block.imageAlt || block.title || 'Website image'} loading="lazy" />
    </figure>
  );
}

export function CustomBlockSection({ block, page }: { block: CustomBlock; page: PageKey }) {
  const dataBlock = `custom:${block.id}`;
  const align = block.align === 'center' ? ' custom-block-center' : '';

  if (block.type === 'banner') {
    return (
      <section className={`section custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
        <div className="container">
          <div className={`cta-panel custom-banner${align}`}>
            <div className="cta-ring cta-ring-one" aria-hidden="true" />
            <div className="cta-ring cta-ring-two" aria-hidden="true" />
            <BlockImage block={block} />
            {block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}
            <h2>{block.title}</h2>
            {block.text && <p>{block.text}</p>}
            {block.buttonLabel && (
              <ActionLink href={block.buttonHref || '#'} className="btn btn-primary btn-lg">
                {block.buttonLabel}
                <ArrowRight size={18} aria-hidden="true" />
              </ActionLink>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'quote') {
    return (
      <section className={`section custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
        <div className="container">
          <figure className={`custom-quote${align}`}>
            <BlockImage block={block} />
            <Quote size={30} aria-hidden="true" className="custom-quote-icon" />
            {block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}
            <blockquote>{block.text}</blockquote>
            <figcaption>
              <strong>{block.title}</strong>
              {block.author && <span>{block.author}</span>}
            </figcaption>
          </figure>
        </div>
      </section>
    );
  }

  if (block.type === 'image') {
    return (
      <section className={`section custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
        <div className="container">
          <div className={`custom-image-block${align}`}>
            {isSafeImageUrl(block.imageUrl) ? (
              <BlockImage block={block} />
            ) : (
              <figure className="custom-image-figure custom-image-empty">
                <span>No image yet. Add an image link or upload a picture in the editor.</span>
              </figure>
            )}
            {block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}
            {block.title && <h2>{block.title}</h2>}
            {block.text && <p>{block.text}</p>}
            {block.buttonLabel && (
              <ActionLink href={block.buttonHref || '#'} className="btn btn-secondary">
                {block.buttonLabel}
                <ArrowRight size={16} aria-hidden="true" />
              </ActionLink>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'list') {
    const items = block.items ?? [];
    return (
      <section className={`section custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
        <div className="container">
          <div className={`custom-list-block${align}`}>
            {block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}
            {block.title && <h2>{block.title}</h2>}
            {block.text && <p>{block.text}</p>}
            {items.length > 0 && (
              <ol className="custom-list">
                {items.map((item, index) => (
                  <li key={`${item.label}-${index}`} className="custom-list-row">
                    <span className="custom-list-value">{item.value || String(index + 1).padStart(2, '0')}</span>
                    <span className="custom-list-label">{item.label}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'stats') {
    return (
      <section className={`section custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
        <div className="container">
          {(block.eyebrow || block.title) && (
            <div className={`section-heading section-heading-left custom-block-head${align}`}>
              {block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}
              {block.title && <h2>{block.title}</h2>}
              {block.text && <p>{block.text}</p>}
            </div>
          )}
          <div className="custom-stats-grid">
            {block.items.map((item, index) => (
              <div key={`${item.label}-${index}`} className="custom-stat-card">
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'notice') {
    return (
      <section className={`section section-tight custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
        <div className="container">
          <div className={`custom-notice${align}`} role="note">
            <span className="custom-notice-icon">
              <Info size={20} aria-hidden="true" />
            </span>
            <div>
              {block.title && <h3>{block.title}</h3>}
              {block.text && <p>{block.text}</p>}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`section custom-block ${toneClass(block.tone)}`} data-block={dataBlock}>
      <div className="container">
        <div className={`custom-text-block${align}`}>
          <BlockImage block={block} />
          {block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}
          {block.title && <h2>{block.title}</h2>}
          {block.text && <p>{block.text}</p>}
          {block.buttonLabel && (
            <ActionLink href={block.buttonHref || '#'} className="btn btn-secondary">
              {block.buttonLabel}
              <ArrowRight size={16} aria-hidden="true" />
            </ActionLink>
          )}
        </div>
      </div>
    </section>
  );
}

export function CustomBlocks({ page, layout }: { page: PageKey; layout: PageLayout }) {
  if (layout.custom.length === 0) return null;
  return (
    <>
      {layout.custom.map((block) => (
        <CustomBlockSection key={block.id} block={block} page={page} />
      ))}
    </>
  );
}
