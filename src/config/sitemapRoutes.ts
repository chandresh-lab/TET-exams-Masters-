export interface SitemapRouteEntry {
  view: string;
  path: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: string;
  isPublic?: boolean;
  title: string;
  description: string;
  breadcrumbLabel?: string;
}

export const DEFAULT_APP_ORIGIN =
  'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app';

export const CORE_SITEMAP_ROUTES: readonly SitemapRouteEntry[] = [
  {
    view: 'home',
    path: '/',
    changefreq: 'daily',
    priority: '1.0',
    isPublic: true,
    title: 'TET MASTER – UPTET, CTET & Super TET Mock Tests',
    description:
      'Practice 6,650+ bilingual UPTET, CTET, Super TET & TGT/PGT MCQs (2013–2026) with timed mock tests, AI tutor & PDF score cards.',
    breadcrumbLabel: 'Home',
  },
  {
    view: 'exams',
    path: '/exams',
    changefreq: 'daily',
    priority: '0.9',
    title: 'UPTET, CTET & Super TET Practice Sets – TET MASTER',
    description:
      'Choose UPTET, CTET, Super TET PRT/Junior or UP TGT/PGT mock tests by year, subject, paper level, and difficulty in Hindi & English.',
    breadcrumbLabel: 'Select Exam',
  },
  {
    view: 'papers',
    path: '/papers',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'Previous Year Papers (2013–2026) – TET MASTER',
    description:
      'Solve year-wise UPTET, CTET, Super TET, UP TGT & PGT previous question papers (2013–2026) with instant bilingual explanations.',
    breadcrumbLabel: 'Previous Year Papers',
  },
  {
    view: 'govt-jobs',
    path: '/govt-jobs',
    changefreq: 'daily',
    priority: '0.8',
    title: 'Govt Teaching Jobs & Recruitment Portals – TET MASTER',
    description:
      'Track latest teaching vacancies, admit cards, results, and verified official government recruitment portals across India.',
    breadcrumbLabel: 'Jobs Portals',
  },
  {
    view: 'leaderboard',
    path: '/leaderboard',
    changefreq: 'daily',
    priority: '0.8',
    isPublic: true,
    title: 'Weekly & Monthly Global Leaderboard – TET MASTER',
    description:
      'Compare weekly and monthly mock test rankings, accuracy rates, and top scores with teaching aspirants across India.',
    breadcrumbLabel: 'Leaderboard',
  },
  {
    view: 'dashboard',
    path: '/dashboard',
    changefreq: 'daily',
    priority: '0.8',
    title: 'Student Analytics & Subject Strength – TET MASTER',
    description:
      'Analyze subject-wise performance charts, weak topics, accuracy trends, and daily study streaks on your candidate dashboard.',
    breadcrumbLabel: 'Student Dashboard',
  },
  {
    view: 'ai-studio',
    path: '/ai-studio',
    changefreq: 'weekly',
    priority: '0.8',
    title: 'AI Teacher Studio & Doubt Solver – TET MASTER',
    description:
      'Ask bilingual exam doubts, listen to AI teacher voice explanations, and generate topic study notes for TET & TGT/PGT exams.',
    breadcrumbLabel: 'AI Study Studio',
  },
  {
    view: 'centers-map',
    path: '/centers-map',
    changefreq: 'weekly',
    priority: '0.8',
    title: 'UPTET & CTET Exam Centers Locator – TET MASTER',
    description:
      'Find UPTET and CTET examination center cities, district codes, and travel distance details across Uttar Pradesh and India.',
    breadcrumbLabel: 'Exam Centers Map',
  },
  {
    view: 'history',
    path: '/history',
    changefreq: 'weekly',
    priority: '0.7',
    title: 'Score Cards & Certificates Archive – TET MASTER',
    description:
      'View past mock test score cards, qualification badges, accuracy reports, and download verified PDF certificates.',
    breadcrumbLabel: 'Score History',
  },
  {
    view: 'bookmarks',
    path: '/bookmarks',
    changefreq: 'weekly',
    priority: '0.7',
    title: 'Saved Question Bookmarks – TET MASTER',
    description:
      'Review bookmarked UPTET, CTET, Super TET & TGT/PGT questions with instant Hindi and English answer explanations.',
    breadcrumbLabel: 'Bookmarks',
  },
  {
    view: 'profile',
    path: '/profile',
    changefreq: 'weekly',
    priority: '0.6',
    title: 'Candidate Profile & Settings – TET MASTER',
    description:
      'Manage your candidate profile, PRO pass status, subject performance summary, and saved study progress on TET MASTER.',
    breadcrumbLabel: 'My Profile',
  },
  {
    view: 'syllabus',
    path: '/syllabus',
    changefreq: 'weekly',
    priority: '0.9',
    isPublic: true,
    title: 'UPTET, CTET, Super TET & TGT/PGT Syllabus – TET MASTER',
    description:
      'Complete bilingual syllabus, exam pattern, subject weightage, and qualifying marks for UPTET, CTET, Super TET & UP TGT/PGT.',
    breadcrumbLabel: 'Exam Syllabus & Pattern',
  },
  {
    view: 'exam-guides',
    path: '/exam-guides',
    changefreq: 'weekly',
    priority: '0.9',
    isPublic: true,
    title: 'UPTET, CTET & TGT/PGT Cut-Offs & Solved PYQs – TET MASTER',
    description:
      'Explore official UPTET, CTET, Super TET & UP TGT/PGT cut-off benchmarks, merit selection formulas, and free bilingual solved sample questions.',
    breadcrumbLabel: 'Exam Guides & Cut-Offs',
  },
  {
    view: 'about',
    path: '/about',
    changefreq: 'monthly',
    priority: '0.6',
    isPublic: true,
    title: 'About TET MASTER & Aarav IT Solutions',
    description:
      'Learn about TET MASTER by Aarav IT Solutions—a bilingual UPTET, CTET, Super TET & TGT/PGT exam preparation platform.',
    breadcrumbLabel: 'About Us',
  },
  {
    view: 'contact',
    path: '/contact',
    changefreq: 'monthly',
    priority: '0.5',
    isPublic: true,
    title: 'Contact Support & Candidate Helpline – TET MASTER',
    description:
      'Reach TET MASTER candidate support by email or phone for UPTET, CTET, Super TET practice help and PRO pass assistance.',
    breadcrumbLabel: 'Contact Us',
  },
  {
    view: 'privacy',
    path: '/privacy',
    changefreq: 'monthly',
    priority: '0.5',
    isPublic: true,
    title: 'Privacy Policy & Data Protection – TET MASTER',
    description:
      'Read how TET MASTER protects candidate profile details, OTP verification records, score history, and notification preferences.',
    breadcrumbLabel: 'Privacy Policy',
  },
  {
    view: 'terms',
    path: '/terms',
    changefreq: 'monthly',
    priority: '0.5',
    isPublic: true,
    title: 'Terms & Conditions & Refund Policy – TET MASTER',
    description:
      'Review terms of use, educational non-affiliation notice, UPI PRO plan billing, and refund policy on TET MASTER.',
    breadcrumbLabel: 'Terms & Conditions',
  },
  {
    view: 'support-tickets',
    path: '/support-tickets',
    changefreq: 'weekly',
    priority: '0.4',
    title: 'Support & Helpdesk Ticketing – TET MASTER',
    description:
      'Submit a support ticket on TET MASTER. Ticket queue management and answers are restricted to Admin and Authorized Staff.',
    breadcrumbLabel: 'Support Tickets',
  },
];

const VIEW_BY_PATH = new Map<string, SitemapRouteEntry>(
  CORE_SITEMAP_ROUTES.map((route) => [route.path, route])
);

const ROUTE_BY_VIEW = new Map<string, SitemapRouteEntry>(
  CORE_SITEMAP_ROUTES.map((route) => [route.view, route])
);

export function getRouteForView(view: string): SitemapRouteEntry | undefined {
  return ROUTE_BY_VIEW.get(view);
}

export function getRouteForPath(pathname: string): SitemapRouteEntry | undefined {
  const normalizedPath = `/${(pathname || '').replace(/^\/+|\/+$/g, '').toLowerCase()}`;
  return VIEW_BY_PATH.get(normalizedPath === '/' ? '/' : normalizedPath);
}

export function resolveViewFromUrl(pathname: string, hash: string): string | null {
  const cleanHash = (hash || '').replace(/^#\/?/, '').trim().toLowerCase();
  if (cleanHash) {
    const matchedHashRoute = ROUTE_BY_VIEW.get(cleanHash);
    if (matchedHashRoute) return matchedHashRoute.view;
  }

  const matchedPathRoute = getRouteForPath(pathname);
  if (matchedPathRoute) return matchedPathRoute.view;

  return null;
}

const PRIVATE_NOINDEX_PATHS = new Set([
  '/admin',
  '/quiz',
  '/dashboard',
  '/profile',
  '/history',
  '/bookmarks',
  '/support-tickets',
]);

export function injectRouteSeoMeta(html: string, reqPath: string, origin: string): string {
  const cleanOrigin = (origin || DEFAULT_APP_ORIGIN).trim().replace(/\/+$/, '');
  const normalizedPath = `/${(reqPath || '').replace(/^\/+|\/+$/g, '').toLowerCase()}`;
  const isNoIndex = PRIVATE_NOINDEX_PATHS.has(normalizedPath);
  const matchedRoute = getRouteForPath(reqPath) || ROUTE_BY_VIEW.get('home')!;
  const canonicalPath = matchedRoute.path === '/' ? '/' : matchedRoute.path;
  const canonicalUrl = `${cleanOrigin}${canonicalPath}`;

  const escapeAttr = (val: string) =>
    val
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const safeTitle = escapeAttr(matchedRoute.title);
  const safeDesc = escapeAttr(matchedRoute.description);
  const safeUrl = escapeAttr(canonicalUrl);
  const safeImageUrl = escapeAttr(`${cleanOrigin}/og-banner.jpg`);
  const safeImageAlt = escapeAttr(`${matchedRoute.title} – Bilingual Practice Portal`);
  const robotsValue = isNoIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="robots"[\s\S]*?\/>/i,
      `<meta name="robots" content="${robotsValue}" />`
    )
    .replace(
      /<meta\s+name="googlebot"[\s\S]*?\/>/i,
      `<meta name="googlebot" content="${robotsValue}" />`
    )
    .replace(
      /<link\s+rel="canonical"[\s\S]*?\/>/i,
      `<link rel="canonical" href="${safeUrl}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="hi-IN"[\s\S]*?\/>/i,
      `<link rel="alternate" hreflang="hi-IN" href="${safeUrl}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="en-IN"[\s\S]*?\/>/i,
      `<link rel="alternate" hreflang="en-IN" href="${safeUrl}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="x-default"[\s\S]*?\/>/i,
      `<link rel="alternate" hreflang="x-default" href="${safeUrl}" />`
    )
    .replace(
      /<meta\s+property="og:title"[\s\S]*?\/>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?\/>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"[\s\S]*?\/>/i,
      `<meta property="og:image" content="${safeImageUrl}" />`
    )
    .replace(
      /<meta\s+property="og:image:secure_url"[\s\S]*?\/>/i,
      `<meta property="og:image:secure_url" content="${safeImageUrl}" />`
    )
    .replace(
      /<meta\s+property="og:image:alt"[\s\S]*?\/>/i,
      `<meta property="og:image:alt" content="${safeImageAlt}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
      `<meta name="twitter:image" content="${safeImageUrl}" />`
    )
    .replace(
      /<meta\s+name="twitter:image:alt"[\s\S]*?\/>/i,
      `<meta name="twitter:image:alt" content="${safeImageAlt}" />`
    );

  if (!/property="og:url"/i.test(out)) {
    out = out.replace(
      /<meta\s+property="og:type"[^>]*\/>/i,
      (match) => `${match}\n    <meta property="og:url" content="${safeUrl}" />`
    );
  } else {
    out = out.replace(
      /<meta\s+property="og:url"[\s\S]*?\/>/i,
      `<meta property="og:url" content="${safeUrl}" />`
    );
  }

  // Inject SSR route-level BreadcrumbList & WebPage JSON-LD for Googlebot & social crawlers
  const breadcrumbItems: Array<Record<string, unknown>> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: `${cleanOrigin}/`,
    },
  ];
  if (matchedRoute.view !== 'home') {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: matchedRoute.breadcrumbLabel || matchedRoute.title,
      item: canonicalUrl,
    });
  }
  const routeJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: matchedRoute.title,
        description: matchedRoute.description,
        url: canonicalUrl,
        inLanguage: ['hi-IN', 'en-IN'],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    ],
  }).replace(/<\/script/gi, '<\\/script');

  const routeSchemaTag = `<script id="tm-route-schema" type="application/ld+json">${routeJsonLd}</script>`;
  if (/<script[^>]+id="tm-route-schema"[^>]*>[\s\S]*?<\/script>/i.test(out)) {
    out = out.replace(
      /<script[^>]+id="tm-route-schema"[^>]*>[\s\S]*?<\/script>/i,
      routeSchemaTag
    );
  } else {
    out = out.replace(/<\/head>/i, `    ${routeSchemaTag}\n  </head>`);
  }

  // Zero-cost Server-Side Pre-Rendered HTML Snapshot inside #root for Googlebot / Bingbot / link crawlers.
  // React 19 createRoot cleanly replaces #root contents on mount with zero hydration mismatch.
  if (!isNoIndex && matchedRoute.isPublic) {
    const ssrSnapshotHtml = buildPublicRouteSsrSnapshot(matchedRoute, cleanOrigin);
    out = out.replace(/<div id="root"><\/div>/i, `<div id="root">${ssrSnapshotHtml}</div>`);
  }

  return out;
}

function buildPublicRouteSsrSnapshot(route: SitemapRouteEntry, origin: string): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const navLinks = [
    { href: `${origin}/`, label: 'Home' },
    { href: `${origin}/syllabus`, label: 'Exam Syllabus & Pattern' },
    { href: `${origin}/exam-guides`, label: 'Cut-Offs & Solved Samples' },
    { href: `${origin}/leaderboard`, label: 'Global Leaderboard' },
    { href: `${origin}/about`, label: 'About TET MASTER' },
    { href: `${origin}/contact`, label: 'Contact & Helpline' },
    { href: `${origin}/privacy`, label: 'Privacy Policy' },
    { href: `${origin}/terms`, label: 'Terms & Refund Policy' },
  ]
    .map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`)
    .join(' | ');

  let routeBody = '';
  if (route.view === 'home') {
    routeBody = `
      <section>
        <h2>6,650+ Bilingual Mock Tests &amp; Previous Papers (2013–2026)</h2>
        <p>Prepare for UPTET (Paper 1 &amp; 2), CTET (CBSE Central), Super TET Primary &amp; Junior, and UP TGT &amp; PGT recruitment exams in Hindi and English with timed simulations, AI study studio, and PDF score cards.</p>
        <ul>
          <li>UPTET Complete Mock &amp; PYQ Series: 150 MCQs, 150 Mins, General 90 (60%) / Reserved 82 (55%)</li>
          <li>CTET Pedagogy &amp; NCERT Pack: CBSE Pattern Applied Pedagogy, Lifetime Certificate Validity</li>
          <li>Super TET Primary &amp; Junior Master Batch: 2,400+ MCQs covering GK, Teaching Skills, Science, Maths &amp; ICT</li>
          <li>UP TGT &amp; PGT Subject Papers (2013–2026): 125 MCQs, 500/425 Marks, Hindi, English, Sanskrit, Maths, Science &amp; SST</li>
        </ul>
      </section>`;
  } else if (route.view === 'syllabus') {
    routeBody = `
      <section>
        <h2>Updated 2026 Bilingual Exam Syllabus &amp; Marking Blueprint</h2>
        <p>Subject-wise question distribution across CDP, Hindi, English/Sanskrit, Mathematics, EVS, Science, Social Studies, GK, and TGT/PGT subject specializations with zero negative marking.</p>
      </section>`;
  } else if (route.view === 'exam-guides') {
    routeBody = `
      <section>
        <h2>UPTET, CTET, Super TET &amp; UP TGT/PGT Cut-Off Trends &amp; Sample Solved PYQs</h2>
        <p>Review category-wise qualifying marks (UPTET 90/82, Super TET 97/90 + 40%/60% merit rule, UP TGT 500 marks no interview, UP PGT 425 written + interview) alongside bilingual solved previous-year questions.</p>
      </section>`;
  } else if (route.view === 'leaderboard') {
    routeBody = `
      <section>
        <h2>Weekly &amp; Monthly All-India Aspirant Leaderboard</h2>
        <p>Benchmark your accuracy rate, mock scores, and subject speed against teaching aspirants across Uttar Pradesh and India.</p>
      </section>`;
  } else {
    routeBody = `
      <section>
        <h2>TET MASTER – Aarav IT Solutions (Jaunpur, Uttar Pradesh)</h2>
        <p>Independent bilingual educational platform. Support Email: aaravitssolutions@gmail.com | Helpline: +91 7607640067. Not affiliated with CBSE, UPBEB, or any government body.</p>
      </section>`;
  }

  return [
    '<div class="max-w-5xl mx-auto px-4 py-8 space-y-4">',
    '  <header>',
    `    <nav aria-label="Primary Public Links">${navLinks}</nav>`,
    '  </header>',
    '  <main>',
    `    <h1>${esc(route.title)}</h1>`,
    `    <p>${esc(route.description)}</p>`,
    routeBody,
    '  </main>',
    '</div>',
  ].join('\n');
}

export function buildSitemapXml(baseUrl: string, lastModIso = new Date().toISOString().slice(0, 10)): string {
  const cleanOrigin = (baseUrl || DEFAULT_APP_ORIGIN).trim().replace(/\/+$/, '');
  const escapeXml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const indexableRoutes = CORE_SITEMAP_ROUTES.filter((route) => route.isPublic === true);
  const bannerUrl = `${cleanOrigin}/og-banner.jpg`;

  const urls = indexableRoutes
    .map((route) => {
      const loc = route.path === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${route.path}`;
      return [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${lastModIso}</lastmod>`,
        `    <changefreq>${route.changefreq}</changefreq>`,
        `    <priority>${route.priority}</priority>`,
        '    <image:image>',
        `      <image:loc>${escapeXml(bannerUrl)}</image:loc>`,
        `      <image:title>${escapeXml(route.title)}</image:title>`,
        '    </image:image>',
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanOrigin = (baseUrl || DEFAULT_APP_ORIGIN).trim().replace(/\/+$/, '');
  return [
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Googlebot-Image',
    'Allow: /',
    '',
    'User-agent: facebookexternalhit',
    'Allow: /',
    '',
    'User-agent: Twitterbot',
    'Allow: /',
    '',
    'User-agent: LinkedInBot',
    'Allow: /',
    '',
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api',
    'Disallow: /api/',
    'Disallow: /downloads/',
    'Disallow: /quiz',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /history',
    'Disallow: /bookmarks',
    'Disallow: /support-tickets',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}
