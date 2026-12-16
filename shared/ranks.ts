/** The 10 assignable member ranks. Only the owner can give a rank. */

export interface RankPreset {
  id: string;
  label: string;
  tone: 'accent' | 'violet' | 'info' | 'ok' | 'warn' | 'neutral';
}

export const RANK_PRESETS: RankPreset[] = [
  { id: 'owner', label: 'Owner', tone: 'accent' },
  { id: 'co-owner', label: 'Co-Owner', tone: 'violet' },
  { id: 'admin', label: 'Admin', tone: 'violet' },
  { id: 'staff', label: 'Staff', tone: 'ok' },
  { id: 'developer', label: 'Developer', tone: 'info' },
  { id: 'thumbnail-designer', label: 'Thumbnail Designer', tone: 'warn' },
  { id: 'animator', label: 'Animator', tone: 'violet' },
  { id: 'og', label: 'OG', tone: 'accent' },
  { id: 'vip', label: 'VIP', tone: 'accent' },
  { id: 'members', label: 'Members', tone: 'neutral' },
];

export const RANK_MAX_LENGTH = 30;

/** Return a clean rank label, or '' when the rank is empty. */
export function cleanRank(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, RANK_MAX_LENGTH);
}

/** Return the official label for a rank, or '' when it is not one of the 10 ranks. */
export function canonicalRank(value: unknown): string {
  const clean = cleanRank(value).toLowerCase();
  if (!clean) return '';
  return RANK_PRESETS.find((preset) => preset.label.toLowerCase() === clean)?.label ?? '';
}

export function rankTone(label: string): RankPreset['tone'] {
  const found = RANK_PRESETS.find((preset) => preset.label.toLowerCase() === label.trim().toLowerCase());
  return found?.tone ?? 'accent';
}
