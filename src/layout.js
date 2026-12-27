import { config, CATEGORIES } from './config.js';
import { find, LIVE } from './db.js';
import { esc } from './util.js';

export const UI = {
  en: { home: 'Home', latest: 'Latest news', none: 'No stories published here yet.', sources: 'Sources', by: 'By',
    updated: 'Updated', related: 'Related stories', search: 'Search news', older: 'Older', newer: 'Newer',
    notfound: 'Page not found', other: 'हिंदी', tagline: 'India news, explained simply',
    breaking: 'Breaking', headlines: 'Latest', popular: 'Most read', more: 'View all', read: 'min read',
    share: 'Share', copy: 'Copy link', copied: 'Copied', theme: 'Switch light or dark mode', top: 'Back to top',
    welcome: 'Welcome to NewsBuddy', soon: 'Clear, sourced stories about India and the world. Our first reports are on the way.',
    sections: 'Sections', company: 'About', follow: 'RSS feed', skip: 'Skip to content',
    hello: 'Hello, reader', greetings: 'Good morning|Good afternoon|Good evening|Up late?', headlineA: 'Today’s news,', headlineB: 'in plain words.',
    brief: 'The Buddy Brief', briefHint: 'Tap a circle. Catch up in under a minute.', surprise: 'Surprise me', full: 'Read the full story', close: 'Close',
    quick: 'In short', listen: 'Listen to this story', stop: 'Stop listening' },
  hi: { home: 'होम', latest: 'ताज़ा खबरें', none: 'यहाँ अभी कोई खबर प्रकाशित नहीं हुई है।', sources: 'स्रोत', by: 'लेखक',
    updated: 'अपडेट', related: 'संबंधित खबरें', search: 'खबर खोजें', older: 'पुरानी', newer: 'नई',
    notfound: 'पेज नहीं मिला', other: 'English', tagline: 'भारत की खबरें, आसान भाषा में',
    breaking: 'ब्रेकिंग', headlines: 'ताज़ा', popular: 'सबसे ज़्यादा पढ़ी गईं', more: 'सभी देखें', read: 'मिनट में पढ़ें',
    share: 'शेयर करें', copy: 'लिंक कॉपी करें', copied: 'कॉपी हो गया', theme: 'लाइट या डार्क मोड बदलें', top: 'ऊपर जाएँ',
    welcome: 'NewsBuddy में आपका स्वागत है', soon: 'भारत और दुनिया की खबरें, आसान भाषा में और स्रोतों के साथ। हमारी पहली रिपोर्ट जल्द आ रही हैं।',
    sections: 'सेक्शन', company: 'हमारे बारे में', follow: 'RSS फ़ीड', skip: 'मुख्य सामग्री पर जाएँ',
    hello: 'नमस्ते', greetings: 'सुप्रभात|नमस्कार|शुभ संध्या|देर रात तक जागे हैं?', headlineA: 'आज की खबरें,', headlineB: 'आसान भाषा में।',
    brief: 'बडी ब्रीफ़', briefHint: 'गोले पर टैप करें, एक मिनट में खबरें जानें।', surprise: 'कुछ भी पढ़ें', full: 'पूरी खबर पढ़ें', close: 'बंद करें',
    quick: 'संक्षेप में', listen: 'खबर सुनें', stop: 'सुनना बंद करें' },
};

export const FOOTER_PAGES = {
  about: { en: 'About Us', hi: 'हमारे बारे में' },
  contact: { en: 'Contact Us', hi: 'संपर्क करें' },
  'editorial-policy': { en: 'Editorial Policy', hi: 'संपादकीय नीति' },
  corrections: { en: 'Corrections', hi: 'सुधार नीति' },
  'privacy-policy': { en: 'Privacy Policy', hi: 'गोपनीयता नीति' },
  terms: { en: 'Terms of Use', hi: 'उपयोग की शर्तें' },
  disclaimer: { en: 'Disclaimer', hi: 'अस्वीकरण' },
};

async function ticker(lang) {
  const t = UI[lang];
  const day = new Date(Date.now() - 864e5).toISOString();
  const latest = (extra) => find('posts', { ...LIVE, lang, ...extra }, { published_at: -1 }, 6);
  let rows = await latest({ breaking: 1, published_at: { $gt: day } });
  const breaking = rows.length > 0;
  if (!breaking) rows = await latest({});
  if (!rows.length) return '';
  const items = (copy) => `<ul${copy ? ' aria-hidden="true"' : ''}>${rows.map((p) =>
    `<li><a href="/${lang}/news/${esc(encodeURI(p.slug))}"${copy ? ' tabindex="-1"' : ''}>${esc(p.title)}</a></li>`).join('')}</ul>`;
  return `<div class="ticker${breaking ? ' hot' : ''}"><div class="wrap"><strong>${breaking ? t.breaking : t.headlines}</strong>
<div class="track"><div class="slide" style="--time:${rows.length * 9}s">${items(false)}${items(true)}</div></div></div></div>`;
}

const socialLinks = () => config.social.map(([name, href]) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer me">${name}</a>`).join('');

export async function layout({ lang = 'en', title, description = '', path, body, alternates = [], head = '', noindex = false, ads = true }) {
  const t = UI[lang];
  const other = lang === 'en' ? 'hi' : 'en';
  const otherPath = alternates.find((a) => a.lang === other)?.path ?? `/${other}/`;
  const url = config.siteUrl + encodeURI(path);
  const today = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date());
  const navLink = (to, label) => `<a href="${to}"${path.split('?')[0] === to ? ' aria-current="page"' : ''}>${label}</a>`;
  const sections = Object.entries(CATEGORIES).map(([k, c]) => navLink(`/${lang}/category/${k}`, c[lang])).join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description || t.tagline)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`}
${alternates.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${esc(config.siteUrl + encodeURI(a.path))}">`).join('\n')}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description || t.tagline)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="${esc(config.siteName)}">
${head.includes('og:image') ? '' : `<meta property="og:image" content="${esc(config.siteUrl)}/logo.png">`}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#000000">
<link rel="alternate" type="application/rss+xml" title="${esc(config.siteName)}" href="/${lang}/feed.xml">
<link rel="icon" href="/icon.png" type="image/png">
<link rel="apple-touch-icon" href="/icon.png">
<link rel="stylesheet" href="/style.css?v=2">
<script src="/site.js?v=2"></script>
${ads && !noindex && config.adsense ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.adsense}" crossorigin="anonymous"></script>` : ''}
${head}
</head>
<body>
<a class="skip" href="#content">${t.skip}</a>
<div class="topbar"><div class="wrap"><span>${today}</span><span class="tools">
<a href="${esc(encodeURI(otherPath))}" lang="${other}">${t.other}</a>
<a href="/${lang}/feed.xml">${t.follow}</a>
${socialLinks()}
<button type="button" id="theme" aria-label="${t.theme}" title="${t.theme}">◐</button></span></div></div>
<header class="masthead"><div class="wrap">
<a class="logo" href="/${lang}/"><img src="/logo.png" width="640" height="352" alt="${esc(config.siteName)}"></a>
<p class="tagline">${t.tagline}</p>
<form action="/${lang}/search" role="search"><input name="q" type="search" placeholder="${t.search}" aria-label="${t.search}"><button aria-label="${t.search}">⌕</button></form>
</div></header>
<nav class="mainnav"><div class="wrap">${navLink(`/${lang}/`, t.home)}${sections}</div></nav>
${await ticker(lang)}
<main id="content" class="wrap">${body}</main>
<footer><div class="wrap cols">
<div><a href="/${lang}/"><img src="/logo.png" width="640" height="352" alt="${esc(config.siteName)}"></a><p>${t.tagline}.</p><p class="social">${socialLinks()}</p></div>
<div><h2>${t.sections}</h2>${sections}</div>
<div><h2>${t.company}</h2>${Object.entries(FOOTER_PAGES).map(([k, p]) => `<a href="/${lang}/${k}">${p[lang]}</a>`).join('')}</div>
</div>
<div class="wrap legal"><span>© ${new Date().getFullYear()} ${esc(config.siteName)}</span><a href="#">↑ ${t.top}</a></div></footer>
</body>
</html>`;
}
