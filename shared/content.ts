/**
 * Every piece of website copy lives here as the default content.
 * The owner and admins can change all of it from Admin → Website editor.
 */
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
