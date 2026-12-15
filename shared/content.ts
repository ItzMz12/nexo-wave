/**
 * Every piece of website copy lives here as the default content.
 * The owner and admins can change all of it from Admin → Website editor.
 */

export type PageKey = 'home' | 'info' | 'support' | 'chat';
export type BlockTone = 'default' | 'soft' | 'accent' | 'plain';
export type CustomBlockType = 'text' | 'banner' | 'quote' | 'stats' | 'notice';

export interface SectionSetting {
  id: string;
  label: string;
  visible: boolean;
  tone: BlockTone;
}

export interface CustomBlock {
  id: string;
  type: CustomBlockType;
  eyebrow: string;
  title: string;
  text: string;
  buttonLabel: string;
  buttonHref: string;
  author: string;
  items: { value: string; label: string }[];
  tone: BlockTone;
  align: 'left' | 'center';
}

export interface PageLayout {
  sections: SectionSetting[];
  custom: CustomBlock[];
}

export type PageLayouts = Record<PageKey, PageLayout>;

export interface DesignColors {
  background: string;
  backgroundDeep: string;
  surface: string;
  surface2: string;
  text: string;
  muted: string;
  secondary: string;
}

export interface DesignSettings {
  colors: DesignColors;
  headingFont: string;
  bodyFont: string;
  radius: number;
  containerWidth: number;
  density: 'compact' | 'comfortable' | 'roomy';
  buttonStyle: 'pill' | 'rounded' | 'square';
  heroLayout: 'split' | 'centered';
  backgroundStyle: 'aurora' | 'plain' | 'grid' | 'waves';
  sectionStyle: 'cards' | 'flat' | 'outline';
}

export const DEFAULT_DESIGN: DesignSettings = {
  colors: {
    background: '#06131f',
    backgroundDeep: '#040d17',
    surface: '#0c1e2f',
    surface2: '#11283b',
    text: '#eef6f8',
    muted: '#93a9ba',
    secondary: '#6fc9ff',
  },
  headingFont: 'Space Grotesk',
  bodyFont: 'Manrope',
  radius: 20,
  containerWidth: 1180,
  density: 'comfortable',
  buttonStyle: 'pill',
  heroLayout: 'split',
  backgroundStyle: 'aurora',
  sectionStyle: 'cards',
};

export const THEME_PRESETS: {
  id: string;
  name: string;
  description: string;
  accent: string;
  colors: DesignColors;
}[] = [
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep navy with a sea-glass accent.',
    accent: '#18c4b0',
    colors: {
      background: '#06131f',
      backgroundDeep: '#040d17',
      surface: '#0c1e2f',
      surface2: '#11283b',
      text: '#eef6f8',
      muted: '#93a9ba',
      secondary: '#6fc9ff',
    },
  },
  {
    id: 'ocean',
    name: 'Ocean',
    description: 'Clear blue with bright cyan highlights.',
    accent: '#2f8cff',
    colors: {
      background: '#04131f',
      backgroundDeep: '#020b14',
      surface: '#0a2236',
      surface2: '#10314c',
      text: '#eef7ff',
      muted: '#92acc2',
      secondary: '#67e8f9',
    },
  },
  {
    id: 'sunset',
    name: 'Sunset',
    description: 'Warm dusk tones with coral and gold.',
    accent: '#ff7a59',
    colors: {
      background: '#1a0d14',
      backgroundDeep: '#10070c',
      surface: '#2a1420',
      surface2: '#3a1c2c',
      text: '#fff3ec',
      muted: '#c8a8a4',
      secondary: '#ffc46b',
    },
  },
  {
    id: 'forest',
    name: 'Forest',
    description: 'Calm green with fresh lime details.',
    accent: '#4ade80',
    colors: {
      background: '#071711',
      backgroundDeep: '#030e0a',
      surface: '#0e241b',
      surface2: '#143327',
      text: '#effaf3',
      muted: '#98b8a7',
      secondary: '#a3e635',
    },
  },
  {
    id: 'royal',
    name: 'Royal',
    description: 'Velvet violet with soft pink glow.',
    accent: '#a78bfa',
    colors: {
      background: '#100b1f',
      backgroundDeep: '#090614',
      surface: '#1c1538',
      surface2: '#281d4d',
      text: '#f3efff',
      muted: '#afa3cc',
      secondary: '#f0abfc',
    },
  },
];

export const FONT_CHOICES = [
  { value: 'Space Grotesk', label: 'Space Grotesk — modern display' },
  { value: 'Manrope', label: 'Manrope — clean and friendly' },
  { value: 'Georgia', label: 'Georgia — editorial serif' },
  { value: 'System', label: 'System font — fast and neutral' },
];

export const CUSTOM_BLOCK_TYPES: {
  type: CustomBlockType;
  label: string;
  description: string;
  icon: string;
}[] = [
  { type: 'text', label: 'Text block', description: 'A heading, eyebrow line, and paragraph.', icon: 'type' },
  { type: 'banner', label: 'Call to action', description: 'A bright panel with a button.', icon: 'megaphone' },
  { type: 'quote', label: 'Quote', description: 'A highlighted quote with an author.', icon: 'quote' },
  { type: 'stats', label: 'Stats', description: 'Two to four short numbers or facts.', icon: 'bar-chart' },
  { type: 'notice', label: 'Notice', description: 'A short announcement box.', icon: 'info' },
];

export const CUSTOM_BLOCK_LIMIT = 8;
export const MAX_CUSTOM_STATS = 4;

export function createCustomBlock(type: CustomBlockType, id: string): CustomBlock {
  const base: CustomBlock = {
    id,
    type,
    eyebrow: 'New section',
    title: 'A fresh block for your page',
    text: 'Change this text in the panel on the right. The preview updates as you type.',
    buttonLabel: 'Learn more',
    buttonHref: '/info',
    author: 'Nexo Wave team',
    items: [
      { value: 'One place', label: 'Everything your community needs' },
      { value: 'Always open', label: 'Read, write, and get help any time' },
    ],
    tone: 'default',
    align: 'left',
  };
  if (type === 'quote') {
    return {
      ...base,
      eyebrow: 'From the community',
      title: 'A quote from a member',
      text: 'This community made it easy to ask a question and get a real answer.',
      author: 'A happy member',
    };
  }
  if (type === 'notice') {
    return {
      ...base,
      eyebrow: '',
      title: 'Heads up',
      text: 'Add a short note for visitors. Keep it clear and useful.',
    };
  }
  if (type === 'banner') {
    return {
      ...base,
      eyebrow: 'Ready to join?',
      title: 'Come and be part of the wave.',
      text: 'Create a free account and join the conversation today.',
      buttonLabel: 'Join free',
      buttonHref: '/register',
      tone: 'accent',
      align: 'center',
    };
  }
  return base;
}

export const DEFAULT_LAYOUT: PageLayouts = {
  home: {
    sections: [
      { id: 'hero', label: 'Hero', visible: true, tone: 'default' },
      { id: 'stats', label: 'Stats band', visible: true, tone: 'default' },
      { id: 'features', label: 'Features', visible: true, tone: 'default' },
      { id: 'steps', label: 'Steps', visible: true, tone: 'default' },
      { id: 'cta', label: 'Closing banner', visible: true, tone: 'default' },
    ],
    custom: [],
  },
  info: {
    sections: [
      { id: 'hero', label: 'Page header', visible: true, tone: 'default' },
      { id: 'sections', label: 'Information sections', visible: true, tone: 'default' },
      { id: 'contact', label: 'Contact panel', visible: true, tone: 'default' },
    ],
    custom: [],
  },
  support: {
    sections: [
      { id: 'hero', label: 'Page header', visible: true, tone: 'default' },
      { id: 'faq', label: 'Quick answers', visible: true, tone: 'default' },
      { id: 'tickets', label: 'Support tickets', visible: true, tone: 'default' },
    ],
    custom: [],
  },
  chat: {
    sections: [
      { id: 'hero', label: 'Page header', visible: true, tone: 'default' },
      { id: 'room', label: 'Chat rooms', visible: true, tone: 'default' },
    ],
    custom: [],
  },
};

const TONES: BlockTone[] = ['default', 'soft', 'accent', 'plain'];

/** Return a safe, complete layout for one page even if saved data is old or partial. */
export function resolvePageLayout(saved: Partial<Record<PageKey, PageLayout>> | undefined, page: PageKey): PageLayout {
  const defaults = DEFAULT_LAYOUT[page];
  const source = saved?.[page];
  const rawSections = Array.isArray(source?.sections) ? source!.sections : [];
  const ordered: SectionSetting[] = [];
  for (const item of rawSections) {
    const known = defaults.sections.find((entry) => entry.id === item?.id);
    if (!known || ordered.some((entry) => entry.id === known.id)) continue;
    ordered.push({
      ...known,
      ...item,
      tone: TONES.includes(item.tone) ? item.tone : known.tone,
      visible: item.visible !== false,
    });
  }
  for (const known of defaults.sections) {
    if (!ordered.some((entry) => entry.id === known.id)) ordered.push({ ...known });
  }
  const custom = (Array.isArray(source?.custom) ? source!.custom : [])
    .filter((block) => block && typeof block.id === 'string' && block.id.length > 0 && block.id.length <= 80)
    .slice(0, CUSTOM_BLOCK_LIMIT + 4)
    .map((block) => ({
      ...block,
      items: Array.isArray(block.items) ? block.items.slice(0, MAX_CUSTOM_STATS) : [],
      tone: TONES.includes(block.tone) ? block.tone : 'default',
      align: (block.align === 'center' ? 'center' : 'left') as CustomBlock['align'],
    }));
  return { sections: ordered, custom };
}

export const DEFAULT_CONTENT = {
  site: {
    brand: {
      name: 'Nexo Wave',
      mark: 'N',
      kicker: 'community hub',
      tagline: 'Community, support, and good conversation — all in one place.',
      announcementEnabled: true,
      announcement: 'Welcome to Nexo Wave — pull up a seat and say hello.',
      supportEmail: 'support@nexowave.example',
      footerText: '© 2026 Nexo Wave. Made for good conversation.',
      accent: '#18c4b0',
    },
    nav: {
      home: 'Home',
      info: 'Information',
      support: 'Support',
      chat: 'Community chat',
      account: 'My account',
      admin: 'Admin panel',
      login: 'Sign in',
      register: 'Join free',
      logout: 'Sign out',
    },
    footer: {
      exploreTitle: 'Explore',
      spaceTitle: 'Your space',
      badge: 'Built for good conversation',
    },
  },
  home: {
    hero: {
      eyebrow: 'A place to connect and be heard',
      title: 'Ride the wave.',
      highlight: 'Find your people.',
      subtitle:
        'Nexo Wave brings community chat, real support, and the information you need into one calm, welcoming space.',
      primaryLabel: 'Create your free account',
      primaryHref: '/register',
      secondaryLabel: 'Explore Nexo Wave',
      secondaryHref: '/info',
      trustText: 'Chat, support, and updates — together at last.',
    },
    stats: [
      { value: 'One hub', label: 'Chat, support, and updates together' },
      { value: 'Real people', label: 'Friendly moderators and a support desk' },
      { value: 'Always yours', label: 'Every page can be shaped by you' },
    ],
    featuresIntro: {
      eyebrow: 'Built around you',
      title: 'Everything you need, in one steady rhythm',
      subtitle:
        'Less jumping between apps. More time spent on the conversations and answers that matter.',
    },
    features: [
      {
        icon: 'messages',
        title: 'Community chat',
        text: 'Drop into the lounge, introduce yourself, and talk with people who share your interests.',
      },
      {
        icon: 'life-buoy',
        title: 'Support tickets',
        text: 'Need a hand? Send a ticket, follow every reply, and keep the whole conversation in one place.',
      },
      {
        icon: 'sparkles',
        title: 'A site you control',
        text: 'Change the words, colours, rooms, and FAQs from the built-in editor. No code required.',
      },
    ],
    stepsIntro: {
      eyebrow: 'How it works',
      title: 'From hello to handled in three steps',
    },
    steps: [
      {
        title: 'Create your account',
        text: 'Pick a username and join in seconds. The first account to register becomes the owner.',
      },
      {
        title: 'Join the conversation',
        text: 'Say hello in the lounge or open a support ticket whenever you need a hand.',
      },
      {
        title: 'Shape your space',
        text: 'The owner and admins can edit every page and manage the community from one panel.',
      },
    ],
    cta: {
      eyebrow: 'Ready when you are',
      title: 'There is a seat for you on the wave.',
      text: 'Join the community, start a conversation, or tell us how we can help.',
      primaryLabel: 'Join Nexo Wave',
      primaryHref: '/register',
    },
  },
  info: {
    eyebrow: 'Information',
    title: 'Everything you need to know',
    intro:
      'Nexo Wave is more than a chat room. It is a shared home for conversations, help, and updates. Here is how it all fits together.',
    tocTitle: 'On this page',
    helpTitle: 'Need a hand?',
    helpText: 'The support desk is open whenever you need it.',
    helpLink: 'Visit support',
    sections: [
      {
        heading: 'What is Nexo Wave?',
        body: 'Nexo Wave is a community hub for people who value clear answers and genuine conversation. You can chat with other members, open a support ticket when you need help, and find important information in one place.',
      },
      {
        heading: 'How it works',
        body: 'Create a free account with a username, email, and password. Once you are in, join the community chat or open a support ticket from the support page. Every reply stays saved in your account, so you can pick up where you left off.',
      },
      {
        heading: 'Community guidelines',
        body: 'Be respectful. No harassment, hate speech, spam, or sharing private information. Moderators can remove messages, pause accounts with a timeout, or ban accounts that break the rules. The owner and admins can see an activity log of moderation actions.',
      },
      {
        heading: 'Need help?',
        body: 'Our support desk is one click away. Open a ticket from the support page and a staff member will reply in the same thread. You can track the status of every ticket from your account.',
      },
    ],
    contact: {
      eyebrow: 'Still curious?',
      title: 'Talk to a real person',
      text: 'Send us a ticket and we will get back to you as soon as we can. You can also reach us by email.',
      email: 'hello@nexowave.example',
      buttonLabel: 'Open the support desk',
    },
  },
  support: {
    eyebrow: 'Support desk',
    title: 'How can we help?',
    intro:
      'Search the quick answers below, or open a ticket and our team will get back to you inside your account.',
    faqEyebrow: 'Good to know',
    faqTitle: 'Quick answers',
    faqSubtitle: 'The questions we hear most often.',
    ticketsEyebrow: 'Tickets',
    ticketsHeading: 'Talk to the support desk',
    ticketsSubheading: 'Every ticket is private between you and the staff. Follow every reply in one place.',
    signinTitle: 'Sign in to open a ticket',
    signinText: 'Tickets are private. Sign in or create a free account and your conversations with the support desk will be saved here.',
    faqs: [
      {
        q: 'How do I create an account?',
        a: 'Select “Join free” at the top of the page. Choose a username, add your email, and pick a password with at least eight characters. You will be signed in straight away.',
      },
      {
        q: 'What happens when I open a ticket?',
        a: 'Your ticket appears in the list below and in the admin panel. You can add replies at any time and follow the status as it moves from open to in progress and resolved.',
      },
      {
        q: 'Can I change my password?',
        a: 'Yes. Sign in, open “My account”, and use the password form. You will need your current password to set a new one.',
      },
      {
        q: 'What does a timeout mean?',
        a: 'A timeout pauses your ability to send chat messages, open tickets, and reply to tickets. You can still sign in and read. The banner shows when the timeout ends.',
      },
      {
        q: 'Who can see my tickets?',
        a: 'Only you and the Nexo Wave staff can read a ticket and its replies. Other members cannot see it.',
      },
    ],
    ticketTitle: 'Your tickets',
    ticketText: 'Open a ticket and keep every reply in one thread.',
    emptyTitle: 'No tickets yet',
    emptyText: 'When you need a hand, open a ticket and it will show up here.',
  },
  chat: {
    eyebrow: 'Community',
    title: 'The lounge is open.',
    intro:
      'Be kind, stay curious, and make room for new voices. Your next conversation is one message away.',
    roomsLabel: 'Rooms',
    notice:
      'House rule: treat every person here with respect. Moderators can remove messages and pause accounts that break the rules.',
    rooms: [
      { id: 'lounge', name: 'Lounge', description: 'Everyday conversation and good company.' },
      { id: 'announcements', name: 'Announcements', description: 'Updates from the Nexo Wave team.' },
    ],
    composerPlaceholder: 'Share something with the room…',
    staffOnlyNote: 'Only staff can post in this room.',
    emptyTitle: 'It is quiet in here',
    emptyText: 'Be the first to say hello.',
  },
  design: DEFAULT_DESIGN,
  layout: DEFAULT_LAYOUT,
};

export type ContentMap = typeof DEFAULT_CONTENT;
export type ContentKey = keyof ContentMap;

export const CONTENT_KEYS = Object.keys(DEFAULT_CONTENT) as ContentKey[];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Merge saved content over the defaults, keeping the default shape safe. */
export function mergeContent<T>(base: T, saved: unknown): T {
  if (Array.isArray(base)) {
    return (Array.isArray(saved) ? saved : base) as T;
  }
  if (isPlainObject(base)) {
    const out: Record<string, unknown> = { ...base };
    if (isPlainObject(saved)) {
      for (const key of Object.keys(base)) {
        if (key in saved) out[key] = mergeContent(base[key], saved[key]);
      }
    }
    return out as T;
  }
  if (typeof base === typeof saved && saved !== null) return saved as T;
  return base;
}

export function cloneContent<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function mergeAllContent(saved: Partial<Record<ContentKey, unknown>>): ContentMap {
  const out = {} as Record<ContentKey, unknown>;
  for (const key of CONTENT_KEYS) {
    out[key] = mergeContent(DEFAULT_CONTENT[key], saved[key]);
  }
  return out as ContentMap;
}
