/**
 * ONE place to configure the whole site.
 * Everything that differs between "my fork" and "your fork" lives here:
 * brand, domain, contact, ads, analytics and donation links.
 *
 * Values left empty ('') are simply switched off. The site works without any of them.
 */
export const SITE = {
  /** Brand shown in the header, titles and schema markup. */
  name: 'SaralKit',
  /** Short tagline used on the home page and in meta descriptions. */
  tagline: 'Free online tools that run in your browser. No login, no watermark, no upload.',
  /**
   * Production URL, without a trailing slash. Used for canonical URLs, the sitemap and Open Graph.
   * Override at build time with the SITE_URL environment variable (set it in the Cloudflare dashboard).
   */
  url: (process.env.SITE_URL || 'https://saralkit.com').replace(/\/$/, ''),
  /** Contact address shown in the footer, contact page and privacy policy. */
  /** Public contact address on the site's own domain (forward it to your inbox with Cloudflare Email Routing). Never a personal address. */
  email: 'hello@saralkit.com',
  /** Source repository. Private and all rights reserved: never linked from the site. */
  github: 'https://github.com/jokarsv1/avichal_tools',
  /** The maker on X: shown in the footer, contact page and the sponsor notice board. */
  x: 'https://x.com/avichalfr',
  xHandle: '@avichalfr',
  /** Default language. Hindi pages can be added later with hreflang. */
  locale: 'en-IN',
  /** Theme colour for mobile browser UI and the PWA manifest. */
  themeColor: '#2541d6',
};

/**
 * Our promise, shown on every page (top strip, tool badges, footer).
 * Keep it honest: we store nothing on servers; some tools keep drafts in YOUR browser only.
 */
export const USP = {
  short: ['🆓 Free forever', '👤 No account, ever', '🔒 No data stored'],
  strip: '100% free forever · No sign-up or account, ever · We store none of your data · Files never leave your device',
  stripShort: 'Free forever · No account, ever · No data stored',
  long: 'Every tool is free forever, needs no account or sign-up, and runs on your own device. We never upload, store or see your files or the numbers you type.',
};

/**
 * Google AdSense.
 * 1. Apply at https://adsense.google.com once the site has ~20+ indexed tool pages and the legal pages.
 * 2. Put your publisher id here (looks like "ca-pub-1234567890123456").
 * 3. Optional: create display ad units in AdSense and paste their slot ids below.
 *    If you leave the slot ids empty, the site uses AdSense Auto ads with the publisher id only.
 * 4. In AdSense > Privacy & messaging, turn on the Google-certified consent message (EEA/UK/CH) - no code needed.
 */
export const ADS = {
  /** e.g. 'ca-pub-1234567890123456'. Empty = no ads (good for development). */
  client: process.env.ADSENSE_CLIENT || 'ca-pub-7464488420393610',
  slots: {
    /** Below the tool, where people wait for results. Responsive. */
    belowTool: process.env.ADSENSE_SLOT_BELOW_TOOL || '',
    /** Inside the article content, between the how-to and the FAQ. */
    inContent: process.env.ADSENSE_SLOT_IN_CONTENT || '',
    /** Desktop-only sticky sidebar (300x600 / 300x250). Highest RPM placement. */
    sidebar: process.env.ADSENSE_SLOT_SIDEBAR || '',
  },
  /** Show grey placeholder boxes in `npm run dev` so you can see where ads will appear. */
  showPlaceholdersInDev: true,
};

/**
 * Privacy-friendly analytics. Both optional.
 * Cloudflare Web Analytics: free, cookie-less, no consent banner needed. Dashboard > Analytics > Web Analytics > Add site.
 * GA4: only if you want AdSense <-> Analytics linking. Requires consent handling in the EEA/UK.
 */
export const ANALYTICS = {
  cloudflareToken: process.env.CF_ANALYTICS_TOKEN || '',
  ga4Id: process.env.GA4_ID || '',
  /**
   * PostHog product analytics (AARRR dashboards). Create a free PostHog Cloud project, then set:
   *  POSTHOG_KEY  = the project API key (starts with "phc_", safe to expose)
   *  POSTHOG_HOST = https://us.i.posthog.com or https://eu.i.posthog.com
   * Then run `node scripts/posthog-dashboards.mjs` once to create all dashboards (see docs/ANALYTICS.md).
   */
  posthogKey: process.env.POSTHOG_KEY || '',
  posthogHost: process.env.POSTHOG_HOST || 'https://us.i.posthog.com',
  /** Estimated AdSense eCPM in USD, used only to show an "estimated revenue" trend in PostHog. */
  estimatedEcpmUsd: Number(process.env.EST_ECPM_USD || 0.8),
};

/**
 * "Buy me a coffee" / donations. Any empty value is hidden.
 * Recommended for an individual in India (2026):
 *  - UPI for Indian visitors (zero fees, instant). Put your UPI VPA, e.g. 'yourname@okicici'.
 *  - Buy Me a Coffee or Ko-fi for international visitors (they handle cards; payout via PayPal/Stripe on their side).
 *  - GitHub Sponsors for developers who use the open-source repo.
 *  - PayPal.me as a simple fallback for international donors (PayPal India receives international payments only).
 * Stripe is invite-only in India and needs a registered business, so it is NOT used directly.
 */
export const DONATE = {
  upiId: process.env.UPI_ID || '',
  upiName: 'SaralKit',
  buyMeACoffee: 'https://buymeacoffee.com/saralkit',
  kofi: '', // e.g. 'https://ko-fi.com/yourname'
  githubSponsors: '', // e.g. 'https://github.com/sponsors/yourname'
  paypalMe: '', // e.g. 'https://paypal.me/yourname'
};

/**
 * Sponsor "notice board" on the home page (and one notice under each tool).
 * Paid notices go in `active` (logo files in public/sponsors/). Empty slots invite brands to DM on X.
 * Example: { name: 'Acme', line: 'Internships for freshers', url: 'https://acme.com/?utm_source=saralkit', logo: '/sponsors/acme.png' }
 */
export const SPONSORS = {
  active: [] as { name: string; line: string; url: string; logo?: string }[],
  /** Total notices on the home board, including the "your brand here" ones. */
  slots: 4,
  contact: SITE.x,
  handle: SITE.xHandle,
};
