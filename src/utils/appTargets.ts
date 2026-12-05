import type { TargetActionResult } from '../types/jarvis';

export interface AppTargetEntry {
  key: string;
  displayName: string;
  aliases: string[];
  webUrl: string;
  searchUrlTemplate?: string;
  androidDeepLink?: string;
  androidSearchDeepLinkTemplate?: string;
  androidPackage?: string;
}

export const APP_TARGETS: AppTargetEntry[] = [
  {
    key: 'youtube',
    displayName: 'YouTube',
    aliases: ['youtube', 'yt', 'you tube'],
    webUrl: 'https://www.youtube.com',
    searchUrlTemplate: 'https://www.youtube.com/results?search_query={query}',
    androidDeepLink: 'vnd.youtube://',
    androidSearchDeepLinkTemplate: 'https://www.youtube.com/results?search_query={query}',
    androidPackage: 'com.google.android.youtube',
  },
  {
    key: 'whatsapp',
    displayName: 'WhatsApp',
    aliases: ['whatsapp', 'whats app', 'wa'],
    webUrl: 'https://web.whatsapp.com',
    searchUrlTemplate: 'https://wa.me/?text={query}',
    androidDeepLink: 'whatsapp://send',
    androidSearchDeepLinkTemplate: 'whatsapp://send?text={query}',
    androidPackage: 'com.whatsapp',
  },
  {
    key: 'google_maps',
    displayName: 'Google Maps',
    aliases: ['google maps', 'maps', 'navigation', 'directions'],
    webUrl: 'https://maps.google.com',
    searchUrlTemplate: 'https://www.google.com/maps/search/?api=1&query={query}',
    androidDeepLink: 'geo:0,0?q=',
    androidSearchDeepLinkTemplate: 'geo:0,0?q={query}',
    androidPackage: 'com.google.android.apps.maps',
  },
  {
    key: 'instagram',
    displayName: 'Instagram',
    aliases: ['instagram', 'insta', 'ig'],
    webUrl: 'https://www.instagram.com',
    searchUrlTemplate: 'https://www.instagram.com/explore/tags/{query}/',
    androidDeepLink: 'instagram://app',
    androidPackage: 'com.instagram.android',
  },
  {
    key: 'google',
    displayName: 'Google Search',
    aliases: ['google', 'google search', 'search', 'browser'],
    webUrl: 'https://www.google.com',
    searchUrlTemplate: 'https://www.google.com/search?q={query}',
    androidPackage: 'com.google.android.googlequicksearchbox',
  },
  {
    key: 'gmail',
    displayName: 'Gmail',
    aliases: ['gmail', 'email', 'mail', 'google mail'],
    webUrl: 'https://mail.google.com',
    searchUrlTemplate: 'https://mail.google.com/mail/u/0/#search/{query}',
    androidDeepLink: 'googlegmail://',
    androidPackage: 'com.google.android.gm',
  },
  {
    key: 'spotify',
    displayName: 'Spotify',
    aliases: ['spotify', 'music'],
    webUrl: 'https://open.spotify.com',
    searchUrlTemplate: 'https://open.spotify.com/search/{query}',
    androidDeepLink: 'spotify://',
    androidSearchDeepLinkTemplate: 'spotify:search:{query}',
    androidPackage: 'com.spotify.music',
  },
  {
    key: 'netflix',
    displayName: 'Netflix',
    aliases: ['netflix'],
    webUrl: 'https://www.netflix.com',
    searchUrlTemplate: 'https://www.netflix.com/search?q={query}',
    androidDeepLink: 'nflx://',
    androidPackage: 'com.netflix.mediaclient',
  },
  {
    key: 'x',
    displayName: 'X (Twitter)',
    aliases: ['twitter', 'x', 'x.com'],
    webUrl: 'https://x.com',
    searchUrlTemplate: 'https://x.com/search?q={query}',
    androidDeepLink: 'twitter://',
    androidPackage: 'com.twitter.android',
  },
  {
    key: 'facebook',
    displayName: 'Facebook',
    aliases: ['facebook', 'fb'],
    webUrl: 'https://www.facebook.com',
    searchUrlTemplate: 'https://www.facebook.com/search/top?q={query}',
    androidDeepLink: 'fb://feed',
    androidPackage: 'com.facebook.katana',
  },
  {
    key: 'reddit',
    displayName: 'Reddit',
    aliases: ['reddit'],
    webUrl: 'https://www.reddit.com',
    searchUrlTemplate: 'https://www.reddit.com/search/?q={query}',
    androidDeepLink: 'reddit://',
    androidPackage: 'com.reddit.frontpage',
  },
  {
    key: 'linkedin',
    displayName: 'LinkedIn',
    aliases: ['linkedin', 'linked in'],
    webUrl: 'https://www.linkedin.com',
    searchUrlTemplate: 'https://www.linkedin.com/search/results/all/?keywords={query}',
    androidDeepLink: 'linkedin://',
    androidPackage: 'com.linkedin.android',
  },
  {
    key: 'github',
    displayName: 'GitHub',
    aliases: ['github', 'git hub'],
    webUrl: 'https://github.com',
    searchUrlTemplate: 'https://github.com/search?q={query}',
    androidDeepLink: 'github://',
    androidPackage: 'com.github.android',
  },
  {
    key: 'telegram',
    displayName: 'Telegram',
    aliases: ['telegram', 'tg'],
    webUrl: 'https://web.telegram.org',
    androidDeepLink: 'tg://resolve',
    androidPackage: 'org.telegram.messenger',
  },
  {
    key: 'discord',
    displayName: 'Discord',
    aliases: ['discord'],
    webUrl: 'https://discord.com/app',
    androidDeepLink: 'discord://',
    androidPackage: 'com.discord',
  },
  {
    key: 'google_drive',
    displayName: 'Google Drive',
    aliases: ['drive', 'google drive'],
    webUrl: 'https://drive.google.com',
    searchUrlTemplate: 'https://drive.google.com/drive/search?q={query}',
    androidPackage: 'com.google.android.apps.docs',
  },
  {
    key: 'google_docs',
    displayName: 'Google Docs',
    aliases: ['docs', 'google docs'],
    webUrl: 'https://docs.google.com',
    androidPackage: 'com.google.android.apps.docs.editors.docs',
  },
  {
    key: 'google_calendar',
    displayName: 'Google Calendar',
    aliases: ['calendar', 'google calendar'],
    webUrl: 'https://calendar.google.com',
    androidPackage: 'com.google.android.calendar',
  },
  {
    key: 'google_photos',
    displayName: 'Google Photos',
    aliases: ['photos', 'google photos', 'gallery'],
    webUrl: 'https://photos.google.com',
    androidPackage: 'com.google.android.apps.photos',
  },
  {
    key: 'google_meet',
    displayName: 'Google Meet',
    aliases: ['meet', 'google meet'],
    webUrl: 'https://meet.google.com',
    androidPackage: 'com.google.android.apps.meetings',
  },
  {
    key: 'zoom',
    displayName: 'Zoom',
    aliases: ['zoom'],
    webUrl: 'https://zoom.us/join',
    androidDeepLink: 'zoomus://',
    androidPackage: 'us.zoom.videomeetings',
  },
  {
    key: 'amazon',
    displayName: 'Amazon',
    aliases: ['amazon'],
    webUrl: 'https://www.amazon.in',
    searchUrlTemplate: 'https://www.amazon.in/s?k={query}',
    androidDeepLink: 'com.amazon.mobile.shopping://',
    androidPackage: 'in.amazon.mShop.android.shopping',
  },
  {
    key: 'flipkart',
    displayName: 'Flipkart',
    aliases: ['flipkart'],
    webUrl: 'https://www.flipkart.com',
    searchUrlTemplate: 'https://www.flipkart.com/search?q={query}',
    androidDeepLink: 'flipkart://',
    androidPackage: 'com.flipkart.android',
  },
  {
    key: 'zomato',
    displayName: 'Zomato',
    aliases: ['zomato'],
    webUrl: 'https://www.zomato.com',
    androidDeepLink: 'zomato://',
    androidPackage: 'com.application.zomato',
  },
  {
    key: 'swiggy',
    displayName: 'Swiggy',
    aliases: ['swiggy'],
    webUrl: 'https://www.swiggy.com',
    androidDeepLink: 'swiggy://',
    androidPackage: 'in.swiggy.android',
  },
  {
    key: 'uber',
    displayName: 'Uber',
    aliases: ['uber'],
    webUrl: 'https://m.uber.com',
    androidDeepLink: 'uber://',
    androidPackage: 'com.ubercab',
  },
  {
    key: 'paytm',
    displayName: 'Paytm',
    aliases: ['paytm'],
    webUrl: 'https://paytm.com',
    androidDeepLink: 'paytmmp://',
    androidPackage: 'net.one97.paytm',
  },
  {
    key: 'phonepe',
    displayName: 'PhonePe',
    aliases: ['phonepe', 'phone pe'],
    webUrl: 'https://www.phonepe.com',
    androidDeepLink: 'phonepe://',
    androidPackage: 'com.phonepe.app',
  },
  {
    key: 'wikipedia',
    displayName: 'Wikipedia',
    aliases: ['wikipedia', 'wiki'],
    webUrl: 'https://en.wikipedia.org',
    searchUrlTemplate: 'https://en.wikipedia.org/wiki/Special:Search?search={query}',
    androidPackage: 'org.wikipedia',
  },
  {
    key: 'stackoverflow',
    displayName: 'Stack Overflow',
    aliases: ['stack overflow', 'stackoverflow'],
    webUrl: 'https://stackoverflow.com',
    searchUrlTemplate: 'https://stackoverflow.com/search?q={query}',
  },
  {
    key: 'notion',
    displayName: 'Notion',
    aliases: ['notion'],
    webUrl: 'https://www.notion.so',
    androidDeepLink: 'notion://',
    androidPackage: 'notion.id',
  },
  {
    key: 'chatgpt',
    displayName: 'ChatGPT',
    aliases: ['chatgpt', 'chat gpt'],
    webUrl: 'https://chatgpt.com',
    androidPackage: 'com.openai.chatgpt',
  },
  {
    key: 'twitch',
    displayName: 'Twitch',
    aliases: ['twitch'],
    webUrl: 'https://www.twitch.tv',
    searchUrlTemplate: 'https://www.twitch.tv/search?term={query}',
    androidDeepLink: 'twitch://',
    androidPackage: 'tv.twitch.android.app',
  },
  {
    key: 'pinterest',
    displayName: 'Pinterest',
    aliases: ['pinterest'],
    webUrl: 'https://www.pinterest.com',
    searchUrlTemplate: 'https://www.pinterest.com/search/pins/?q={query}',
    androidDeepLink: 'pinterest://',
    androidPackage: 'com.pinterest',
  },
  {
    key: 'duolingo',
    displayName: 'Duolingo',
    aliases: ['duolingo'],
    webUrl: 'https://www.duolingo.com',
    androidDeepLink: 'duolingo://',
    androidPackage: 'com.duolingo',
  },
  {
    key: 'wolfram',
    displayName: 'Wolfram Alpha',
    aliases: ['wolfram', 'wolfram alpha', 'wolframalpha'],
    webUrl: 'https://www.wolframalpha.com',
    searchUrlTemplate: 'https://www.wolframalpha.com/input?i={query}',
  },
  {
    key: 'khan_academy',
    displayName: 'Khan Academy',
    aliases: ['khan academy'],
    webUrl: 'https://www.khanacademy.org',
    searchUrlTemplate: 'https://www.khanacademy.org/search?page_search_query={query}',
    androidPackage: 'org.khanacademy.android',
  },
];

function buildAndroidIntentUrl(webUrl: string, pkg?: string): string | undefined {
  if (!pkg) return undefined;
  try {
    const parsed = new URL(webUrl);
    const scheme = parsed.protocol.replace(':', '');
    const pathAndQuery = `${parsed.host}${parsed.pathname}${parsed.search}`;
    return `intent://${pathAndQuery}#Intent;scheme=${scheme};package=${pkg};S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;
  } catch {
    return undefined;
  }
}

export function resolveTarget(rawName: string, rawQuery?: string): TargetActionResult {
  const normalized = rawName.trim().toLowerCase();
  const query = rawQuery?.trim() || undefined;

  // Exact or alias match
  const matched =
    APP_TARGETS.find(
      (entry) =>
        entry.key === normalized ||
        entry.displayName.toLowerCase() === normalized ||
        entry.aliases.some((alias) => normalized === alias || normalized.includes(alias)),
    ) ?? null;

  if (matched) {
    const webUrl =
      query && matched.searchUrlTemplate
        ? matched.searchUrlTemplate.replace('{query}', encodeURIComponent(query))
        : matched.webUrl;

    const androidDeepLink =
      query && matched.androidSearchDeepLinkTemplate
        ? matched.androidSearchDeepLinkTemplate.replace('{query}', encodeURIComponent(query))
        : matched.androidDeepLink;

    return {
      name: matched.key,
      displayName: matched.displayName,
      webUrl,
      androidDeepLink,
      androidIntentUrl: buildAndroidIntentUrl(webUrl, matched.androidPackage),
      query,
    };
  }

  // Domain fallback if user gave something like "bbc.com"
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(normalized)) {
    const webUrl = normalized.startsWith('http') ? normalized : `https://${normalized}`;
    return {
      name: normalized,
      displayName: normalized,
      webUrl,
      query,
    };
  }

  // Generic Google Search fallback
  const searchQuery = query ? `${rawName.trim()} ${query}` : rawName.trim();
  const webUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
  return {
    name: 'google',
    displayName: rawName.trim() || 'Google Search',
    webUrl,
    androidIntentUrl: buildAndroidIntentUrl(webUrl, 'com.google.android.googlequicksearchbox'),
    query: searchQuery,
  };
}

/**
 * Parse direct voice/text launch intents like:
 * - "open YouTube"
 * - "launch WhatsApp"
 * - "search quantum physics on Google"
 * - "search iron man trailer on YouTube"
 */
export function parseQuickOpenCommand(input: string): { name: string; query?: string } | null {
  const trimmed = input.trim();
  const searchOnMatch = trimmed.match(/^(?:search|find|look up)\s+(.+?)\s+(?:on|in)\s+([a-z0-9.\s]+)$/i);
  if (searchOnMatch) {
    return {
      query: searchOnMatch[1].trim(),
      name: searchOnMatch[2].trim(),
    };
  }

  const openMatch = trimmed.match(/^(?:open|launch|start|go to)\s+([a-z0-9.\s-]+)$/i);
  if (openMatch) {
    const candidate = openMatch[1].trim();
    // Avoid hijacking "open settings" / "open camera" internal tabs unless explicitly external
    const lower = candidate.toLowerCase();
    if (['camera', 'settings', 'study', 'build', 'plans', 'talk'].includes(lower)) {
      return null;
    }
    return { name: candidate };
  }

  return null;
}

export function isAndroidUserAgent(ua: string): boolean {
  return /android/i.test(ua);
}

export function launchTargetInBrowser(target: TargetActionResult): { launched: boolean; method: string } {
  if (typeof window === 'undefined') {
    return { launched: false, method: 'none' };
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = isAndroidUserAgent(ua);

  if (isAndroid && target.androidIntentUrl) {
    // Intent URI handles app launch with automatic Chrome browser_fallback_url
    window.location.href = target.androidIntentUrl;
    return { launched: true, method: 'android_intent' };
  }

  if (isAndroid && target.androidDeepLink) {
    const start = Date.now();
    window.location.href = target.androidDeepLink;
    window.setTimeout(() => {
      if (Date.now() - start < 2000 && document.visibilityState === 'visible') {
        window.open(target.webUrl, '_blank', 'noopener,noreferrer');
      }
    }, 1100);
    return { launched: true, method: 'android_deeplink' };
  }

  const win = window.open(target.webUrl, '_blank', 'noopener,noreferrer');
  return { launched: Boolean(win), method: win ? 'window_open' : 'blocked' };
}
