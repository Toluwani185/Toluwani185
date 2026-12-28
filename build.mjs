import { access, cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { profile, projects } from './content.mjs'

const privatePreview = process.env.PORTFOLIO_PRIVATE === '1'
const configuredSite = process.env.SITE_URL || (
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : ''
)
const site = configuredSite ? new URL(configuredSite) : null
if (site && (site.protocol !== 'https:' || site.pathname !== '/' || site.search || site.hash || site.username || site.password)) {
  throw new Error('SITE_URL must be an HTTPS origin, such as https://example.com')
}

const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character])
const title = profile.name + ' | Creative Portfolio'
const imageUrl = site ? new URL('/assets/og.png', site).href : './assets/og.png'

function projectImage(project, className, loading = 'lazy') {
  return '<img class="' + className + '" src="./assets/' + escape(project.image) + '" alt="' +
    escape(project.alt) + '" width="900" height="600" loading="' + loading + '" decoding="async">'
}

function projectMeta(project) {
  const brand = project.brand === project.title ? '' : escape(project.brand) + ' <span aria-hidden="true">/</span> '
  return brand + escape(project.format)
}

function card(project, index) {
  return [
    '<li class="project-card" data-brand="' + escape(project.brand) + '" data-category="' + escape(project.category ?? '') + '" data-motion="' + Boolean(project.motion) + '">',
    '<a href="#' + escape(project.id) + '" class="card-link">',
    '<div class="card-art">' + projectImage(project, 'card-image', index < 3 ? 'eager' : 'lazy') + '</div>',
    '<div class="card-text">',
    '<p class="card-brand">' + projectMeta(project) + '</p>',
    '<h3>' + escape(project.title) + '</h3>',
    '<p class="card-summary">' + escape(project.summary) + '</p>',
    '</div>',
    '</a>',
    '</li>'
  ].join('\n')
}

function caseMedia(item, showTitle = false) {
  const video = item.clip
    ? '<video controls playsinline preload="none" poster="./assets/' + escape(item.poster ?? item.image) +
      '" aria-label="' + escape(item.clipLabel) + '"><source src="./assets/' + escape(item.clip) +
      '" type="video/mp4">' + projectImage(item, 'case-image') + '</video>'
    : projectImage(item, 'case-image')
  const anchor = showTitle && item.id ? ' id="' + escape(item.id) + '"' : ''
  const label = showTitle ? '<strong>' + escape(item.title) + '</strong>' : ''
  return '<figure class="case-media"' + anchor + '>' + video + '<figcaption>' +
    label + (item.note ? '<span>' + escape(item.note) + '</span>' : '') + '</figcaption></figure>'
}

function caseChapter(chapter) {
  return [
    '<section class="case-chapter">',
    '<h4>' + escape(chapter.title) + '</h4>',
    '<div class="chapter-copy">',
    ...chapter.text.map(paragraph => '<p>' + escape(paragraph) + '</p>'),
    '</div>',
    '<div class="case-gallery">',
    ...chapter.gallery.map(item => caseMedia(item, true)),
    '</div>',
    '</section>'
  ].join('\n')
}

function caseStudy(project) {
  const entries = [
    ['Brief', project.brief],
    ['Approach', project.approach],
    ['Constraints', project.constraints],
    ['Deliverables', project.result]
  ]
  const chapters = project.sections ?? []
  return [
    '<details class="case-study" id="' + escape(project.id) + '">',
    '<summary>',
    '<h3>' + escape(project.title) + '<span class="case-meta">' + projectMeta(project) + '</span></h3>',
    '<span class="case-toggle" aria-hidden="true"></span>',
    '</summary>',
    '<div class="case-body">',
    '<div class="case-inside' + (chapters.length ? ' case-overview' : '') + '">',
    '<dl class="case-copy">',
    ...entries.map(([label, body]) => '<div><dt>' + label + '</dt><dd>' + escape(body) + '</dd></div>'),
    '</dl>',
    ...(chapters.length ? [] : [caseMedia(project)]),
    '</div>',
    ...chapters.map(caseChapter),
    '</div>',
    '</details>'
  ].join('\n')
}

const contact = profile.contact.length
  ? '<section id="contact" class="contact"><h2>Contact</h2><ul>' + profile.contact.map(link =>
    '<li><a href="' + escape(link.url) + '">' + escape(link.label) + '</a></li>'
  ).join('') + '</ul></section>'
  : ''

const metadata = [
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<title>' + escape(title) + '</title>',
  '<meta name="description" content="' + escape(profile.description) + '">',
  '<meta name="author" content="' + escape(profile.name) + '">',
  '<meta name="theme-color" content="#151714">',
  privatePreview ? '<meta name="robots" content="noindex, nofollow">' : '',
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="' + escape(profile.name) + '">',
  '<meta property="og:title" content="' + escape(title) + '">',
  '<meta property="og:description" content="' + escape(profile.description) + '">',
  '<meta property="og:image" content="' + escape(imageUrl) + '">',
  '<meta property="og:image:type" content="image/png">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  '<meta property="og:image:alt" content="Toluwani Ogundiji’s name in lime type beside an illustrated buzz-cut portrait on charcoal.">',
  '<meta name="twitter:card" content="summary_large_image">',
  '<meta name="twitter:title" content="' + escape(title) + '">',
  '<meta name="twitter:description" content="' + escape(profile.description) + '">',
  '<meta name="twitter:image" content="' + escape(imageUrl) + '">',
  '<meta name="twitter:image:alt" content="Toluwani Ogundiji’s name and a cartoon buzz-cut portrait.">',
  site && !privatePreview ? '<link rel="canonical" href="' + escape(site.href) + '">\n<meta property="og:url" content="' + escape(site.href) + '">' : '',
  '<link rel="icon" href="./favicon.ico" sizes="32x32">',
  '<link rel="icon" href="./favicon.svg" type="image/svg+xml">',
  '<link rel="apple-touch-icon" href="./assets/apple-touch-icon.png">',
  '<link rel="stylesheet" href="./assets/styles.css">',
  '<script src="./assets/carousel.js" defer></script>'
].filter(Boolean).join('\n  ')

const home = '<!doctype html>\n' + [
  '<html lang="en">',
  '<head>\n  ' + metadata + '\n</head>',
  '<body>',
  '<a href="#main" class="skip-link">Skip to content</a>',
  '<header class="site-header">',
  '<div class="wrap nav-inner">',
  '<a class="wordmark" href="#top"><img src="./favicon.svg" width="28" height="28" alt="">' + escape(profile.name) + '</a>',
  '<nav aria-label="Primary"><a href="#work">Work</a><a href="#about">About</a><a href="#youtube">YouTube</a></nav>',
  '</div></header>',
  '<main id="main">',
  '<section class="hero" id="top" aria-labelledby="hero-title">',
  '<div class="wrap hero-inner">',
  '<div class="hero-title-row"><h1 id="hero-title">' + profile.name.split(' ').map(name => '<span>' + escape(name) + '</span>').join(' ') + '</h1></div>',
  '<div class="hero-bottom">',
  '<div><p class="job-title">' + escape(profile.title) + '</p>',
  '<p class="hero-description">Video essays, motion graphics, campaigns and Shopify storefronts.</p></div>',
  '<div class="hero-portrait" aria-hidden="true"><img src="./favicon.svg" width="136" height="136" alt=""></div>',
  '</div></div></section>',
  '<section id="work" class="work" aria-labelledby="work-title">',
  '<div class="wrap">',
  '<div class="work-heading"><h2 id="work-title">Work</h2></div>',
  '<div class="work-controls" hidden>',
  '<div class="project-filters" role="group" aria-label="Filter projects">',
  '<button type="button" data-filter="all" aria-pressed="true">All work</button>',
  '<button type="button" data-filter="MangaVeyl" aria-pressed="false">MangaVeyl</button>',
  '<button type="button" data-filter="Llysabel" aria-pressed="false">Llysabel</button>',
  '<button type="button" data-filter="motion" aria-pressed="false">Motion</button>',
  '<button type="button" data-filter="shopify" aria-pressed="false">Shopify</button>',
  '</div>',
  '<div class="carousel-controls" role="group" aria-label="Project carousel controls">',
  '<span class="carousel-count" aria-hidden="true"></span>',
  '<button class="carousel-prev" type="button" aria-controls="projects" aria-label="Previous project">Prev</button>',
  '<button class="carousel-next" type="button" aria-controls="projects" aria-label="Next project">Next</button>',
  '</div></div>',
  '<ol class="carousel" id="projects" tabindex="0" aria-label="Projects" aria-describedby="carousel-help">',
  ...projects.map(card),
  '</ol>',
  '<p id="carousel-help" class="visually-hidden">Scroll to browse. With the project list focused, use the left and right arrow keys or Home and End.</p>',
  '<div class="carousel-status" hidden><progress max="100" value="0" aria-label="Carousel progress"></progress></div>',
  '<p class="visually-hidden" id="project-status" role="status"></p>',
  '</div></section>',
  '<section id="case-studies" class="case-studies" aria-labelledby="case-title">',
  '<div class="wrap"><h2 id="case-title">Case studies</h2>',
  '<div class="case-list">',
  ...projects.map(caseStudy),
  '</div></div></section>',
  '<section id="about" class="about" aria-labelledby="about-title">',
  '<div class="wrap about-layout"><h2 id="about-title">About me</h2><div class="about-copy">',
  ...profile.about.map(paragraph => '<p>' + escape(paragraph) + '</p>'),
  contact,
  '</div></div></section>',
  '<section id="youtube" class="youtube" aria-labelledby="youtube-title">',
  '<div class="wrap youtube-layout">',
  '<div><h2 id="youtube-title">MangaVeyl<br>on YouTube</h2>',
  '<p>Comics and manga, told through narrated chapters, Shorts and longer video essays.</p>',
  '<a class="youtube-link" href="' + escape(profile.youtube) + '"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 4.5a1 1 0 0 0-1.5.87v13.26a1 1 0 0 0 1.5.87l11.5-6.63a1 1 0 0 0 0-1.74z"/></svg>Visit the channel</a></div>',
  '<a class="channel-art" href="' + escape(profile.youtube) + '" aria-label="Visit MangaVeyl on YouTube"><img src="./assets/mangaveyl-banner.webp" alt="" width="900" height="600" loading="lazy" decoding="async"></a>',
  '</div></section>',
  '</main>',
  '<footer class="site-footer"><div class="wrap footer-inner"><span>' + escape(profile.name) + '</span><a href="#top">Back to top</a></div></footer>',
  '</body>',
  '</html>'
].join('\n')

const showcased = projects.flatMap(project => [
  project,
  ...(project.sections ?? []).flatMap(chapter => chapter.gallery)
])
const media = new Set(showcased.flatMap(item => [item.image, item.poster, item.clip]).filter(Boolean))
await Promise.all([...media, 'og.png', 'apple-touch-icon.png'].map(name => access('public/assets/' + name)))
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })
await writeFile('dist/index.html', home + '\n')
await writeFile('dist/robots.txt', privatePreview ? 'User-agent: *\nDisallow: /\n' :
  'User-agent: *\nAllow: /\n' + (site ? 'Sitemap: ' + new URL('/sitemap.xml', site).href + '\n' : ''))
if (site && !privatePreview) {
  await writeFile('dist/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
    escape(site.href) + '</loc></url></urlset>\n')
}
console.log('Built ' + projects.length + ' project cards and case studies.')
