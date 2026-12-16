/**
 * Every piece of website copy lives here as the default content.
 * The owner and admins can change all of it from Admin → Website editor.
 */

export type PageKey = 'home' | 'info' | 'support' | 'chat';
export type BlockTone = 'default' | 'soft' | 'accent' | 'plain';
export type CustomBlockType = 'text' | 'banner' | 'quote' | 'stats' | 'notice' | 'image' | 'list';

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
  imageUrl: string;
  imageAlt: string;
  items: { value: string; label: string }[];
  tone: BlockTone;
  align: 'left' | 'center';
}

export function isSafeImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const url = value.trim();
  if (!url) return false;
  if (/^https?:\/\/[^\s]+$/i.test(url)) return true;
  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(url)) return true;
  return false;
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
  { type: 'image', label: 'Image', description: 'A picture with an optional heading, text, and button.', icon: 'image' },
  { type: 'list', label: 'Service list', description: 'A numbered list of services or items.', icon: 'list' },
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
    imageUrl: '',
    imageAlt: '',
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
  if (type === 'image') {
    return {
      ...base,
      eyebrow: '',
      title: 'Add a picture',
      text: 'Paste an image link in the panel on the right, or upload a picture from your device.',
      buttonLabel: '',
      imageAlt: 'Picture on the page',
    };
  }
  if (type === 'list') {
    return {
      ...base,
      eyebrow: 'What we offer',
      title: 'Our services',
      text: 'Add or remove items in the panel on the right.',
      items: [
        { value: '01', label: 'Paid Promotion' },
        { value: '02', label: 'Discord / Minecraft Management' },
        { value: '03', label: 'Thumbnail Making' },
      ],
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

export const DEFAULT_CONTENT = {
  site: {
    brand: {
      name: 'Nexo Wave',
      mark: 'NW',
      kicker: 'staff & services for creators',
      tagline: 'Staff and services for creators — paid promotion, Discord and Minecraft management, development, thumbnails, animation, voiceovers, and more.',
      announcementEnabled: true,
      announcement: 'NexoWave is open for work. Join our Discord server to get started.',
      supportEmail: '',
      discordUrl: 'https://discord.gg/rKMxP38jrx',
      discordLabel: 'Join our Discord',
      footerText: '© 2026 Nexo Wave. Staff and services for creators.',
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
      badge: 'Built for creators',
    },
  },
  home: {
    hero: {
      eyebrow: 'Staff and services for creators',
      title: 'NexoWave Is A Service',
      highlight: 'Built For Creators.',
      subtitle:
        'We provide staff to creators and do a lot more: paid promotion, Discord and Minecraft management, freelancing, paid development, database management, thumbnail making, animation, voiceovers, and more.',
      primaryLabel: 'Join our Discord',
      primaryHref: 'https://discord.gg/rKMxP38jrx',
      secondaryLabel: 'See all services',
      secondaryHref: '/info',
      trustText: 'One server for staff, promotion, development, and creative work.',
    },
    stats: [
      { value: 'Staff', label: 'Trusted people for your community and projects' },
      { value: 'Services', label: 'Promotion, management, development, and creative work' },
      { value: 'Discord', label: 'Join the server and tell us what you need' },
    ],
    featuresIntro: {
      eyebrow: 'What we do',
      title: 'Everything a creator needs, from one team',
      subtitle: 'NexoWave Is A Service Which Provides Staffs To Creators And Does A Lot Of Other Work Too.',
    },
    features: [
      {
        icon: 'messages',
        title: 'Paid Promotion',
        text: 'Get your server, channel, or project seen by the right people.',
      },
      {
        icon: 'shield',
        title: 'Discord & Minecraft Management',
        text: 'Trusted staff to run your server, moderate members, and keep things organised.',
      },
      {
        icon: 'sparkles',
        title: 'Thumbnail Making & Animation',
        text: 'Eye-catching thumbnails, animations, and voiceovers for your content.',
      },
      {
        icon: 'waves',
        title: 'Freelancing & Paid Development',
        text: 'Hire skilled developers for websites, bots, plugins, and custom tools.',
      },
      {
        icon: 'life-buoy',
        title: 'Database Management',
        text: 'Safe setup, cleanup, and management of your project data.',
      },
      {
        icon: 'book-open',
        title: 'And a lot more',
        text: 'Tell us what you need in our Discord server and we will help you find a solution.',
      },
    ],
    stepsIntro: {
      eyebrow: 'How it works',
      title: 'Get started in three easy steps',
    },
    steps: [
      {
        title: 'Join our Discord server',
        text: 'Join the NexoWave Discord server and say what you need.',
      },
      {
        title: 'Pick a service or staff member',
        text: 'Choose promotion, management, development, thumbnails, animation, voiceovers, or another service.',
      },
      {
        title: 'Get it done',
        text: 'Our team starts work and keeps you updated until it is finished.',
      },
    ],
    cta: {
      eyebrow: 'Ready when you are',
      title: 'Let NexoWave help you grow.',
      text: 'Join our Discord server and tell us what you need. NexoWave Is One Of The Best Service Websites For Creators.',
      primaryLabel: 'Join our Discord',
      primaryHref: 'https://discord.gg/rKMxP38jrx',
    },
  },
  info: {
    eyebrow: 'Server information',
    title: 'NexoWave Is A Service',
    intro:
      'NexoWave Is A Service Which Provides Staffs To Creators And Does A Lot Of Other Stuff Like Paid Promotion, Discord/Minecraft Management, Freelancing, Paid Development, Database Management, Thumbnail Making, Animation, Voiceovers, and more.',
    tocTitle: 'On this page',
    helpTitle: 'Need a hand?',
    helpText: 'Join our Discord server or open a support ticket whenever you need help.',
    helpLink: 'Visit support',
    sections: [
      {
        heading: 'What is NexoWave?',
        body: 'NexoWave Is A Service Which Provides Staffs To Creators. We also do a lot of other stuff for creators, streamers, and communities. Join our Discord server and tell us what you need.',
      },
      {
        heading: 'What we offer',
        body: 'Paid Promotion\nDiscord / Minecraft Management\nFreelancing\nPaid Development\nDatabase Management\nThumbnail Making\nAnimation\nVoiceovers\nAnd more',
      },
      {
        heading: 'Join our Discord server',
        body: 'Our Discord server is the best place to ask questions, get a price, and start a project. Join here: https://discord.gg/rKMxP38jrx',
      },
      {
        heading: 'Need help?',
        body: 'Our support desk is one click away. Open a ticket from the support page and a staff member will reply in the same thread. You can track the status of every ticket from your account.',
      },
    ],
    contact: {
      eyebrow: 'Ready to start?',
      title: 'Join the NexoWave Discord server',
      text: 'Tell us what you need and our team will help you. You can also open a support ticket on this website.',
      email: '',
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
      imageUrl: isSafeImageUrl(block.imageUrl) ? (block.imageUrl as string) : '',
      imageAlt: typeof block.imageAlt === 'string' ? block.imageAlt.slice(0, 120) : '',
      items: Array.isArray(block.items) ? block.items.slice(0, MAX_CUSTOM_STATS) : [],
      tone: TONES.includes(block.tone) ? block.tone : 'default',
      align: (block.align === 'center' ? 'center' : 'left') as CustomBlock['align'],
    }));
  return { sections: ordered, custom };
}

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
