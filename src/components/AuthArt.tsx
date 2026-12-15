import { Link } from 'react-router-dom';
import {
  BookOpen,
  LifeBuoy,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { useContent } from '../lib/content';

const ICONS: Record<string, LucideIcon> = {
  messages: MessagesSquare,
  'life-buoy': LifeBuoy,
  sparkles: Sparkles,
  waves: Waves,
  shield: ShieldCheck,
  'book-open': BookOpen,
};

export function AuthArt() {
  const { content } = useContent();
  const brand = content.site.brand;
  const hero = content.home.hero;
  const mark = (brand.mark || brand.name.charAt(0) || 'N').slice(0, 2);

  return (
    <div className="auth-art">
      <div className="auth-art-glow" aria-hidden="true" />
      <div className="auth-art-rings" aria-hidden="true" />
      <Link to="/" className="brand auth-art-brand">
        <span className="brand-mark">{mark}</span>
        <span className="brand-name">{brand.name}</span>
      </Link>
      <div className="auth-art-copy">
        <span className="eyebrow">{hero.eyebrow}</span>
        <h2>
          {hero.title} {hero.highlight && <span className="text-gradient">{hero.highlight}</span>}
        </h2>
        <p>{brand.tagline}</p>
      </div>
      <ul className="auth-art-list">
        {content.home.features.slice(0, 3).map((feature, index) => {
          const Icon = ICONS[feature.icon] ?? Sparkles;
          return (
            <li key={`${feature.title}-${index}`}>
              <span>
                <Icon size={16} aria-hidden="true" />
              </span>
              {feature.title}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
