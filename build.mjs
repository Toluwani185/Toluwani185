import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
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
const homeBase = './'
const projectBase = '../../'
const projectPath = project => 'projects/' + (project.slug ?? project.id) + '/'
const stylesheet = await readFile('public/assets/styles.css')
const stylesheetName = 'styles-' + createHash('sha256').update(stylesheet).digest('hex').slice(0, 12) + '.css'
const projectScript = await readFile('public/assets/project.js')
const projectScriptName = 'project-' + createHash('sha256').update(projectScript).digest('hex').slice(0, 12) + '.js'

function projectImage(project, className, loading = 'lazy', base = homeBase) {
  return '<img class="' + className + '" src="' + base + 'assets/' + escape(project.image) + '" alt="' +
    escape(project.alt) + '" width="' + (project.width ?? 900) + '" height="' + (project.height ?? 600) +
    '" loading="' + loading + '" decoding="async">'
}

function card(project, index) {
  return [
    '<li class="project-card" id="' + escape(project.id) + '">',
    '<a href="' + homeBase + escape(projectPath(project)) + '" class="card-link">',
    '<div class="card-art">' + projectImage(project, 'card-image', index < 3 ? 'eager' : 'lazy') + '</div>',
    '<div class="card-text">',
    '<h3>' + escape(project.title) + '</h3>',
    '<p class="card-summary">' + escape(project.cardSummary ?? project.summary) + '</p>',
    '</div>',
    '</a>',
    '</li>'
  ].join('\n')
}

function toolGroup([name, tools]) {
  return '<div class="tool-group"><h4>' + escape(name) + '</h4><ul>' +
    tools.map(tool => '<li>' + escape(tool) + '</li>').join('') + '</ul></div>'
}

function caseMedia(item) {
  const assets = projectBase + 'assets/'
  const image = projectImage(item, 'case-image', 'lazy', projectBase)
  const media = item.clip
    ? '<video controls playsinline preload="none" poster="' + assets + escape(item.poster ?? item.image) +
      '" aria-label="' + escape(item.clipLabel) + '"><source src="' + assets + escape(item.clip) +
      '" type="video/mp4">' + image + '</video>'
    : image
  const anchor = item.id ? ' id="' + escape(item.id) + '"' : ''
  const title = '<strong>' + escape(item.title) + '</strong>'
  const label = item.brandMark
    ? '<span class="case-media-title"><img class="case-brand-mark" src="' + assets + escape(item.brandMark) +
      '" width="48" height="48" loading="lazy" decoding="async" alt="">' + title + '</span>'
    : title
  const download = item.download && item.clip
    ? '<a class="case-media-link" href="' + assets + escape(item.clip) + '" aria-label="Download ' +
      escape(item.title) + ' (MP4)" download>Download MP4</a>'
    : ''
  const links = item.links?.length
    ? '<span class="case-media-links">' + item.links.map(link =>
      '<a class="case-media-link" href="' + escape(link.url) + '">' + escape(link.label) + '</a>'
    ).join('') + '</span>'
    : ''
  return '<figure class="case-media"' + anchor + '>' + media + '<figcaption>' +
    label + (item.note ? '<span>' + escape(item.note) + '</span>' : '') + download + links + '</figcaption></figure>'
}

function caseChapter(chapter) {
  const anchor = chapter.id ? ' id="' + escape(chapter.id) + '"' : ''
  const slides = chapter.layout === 'slides'
  const galleryLayout = slides ? ' case-gallery-slides' : chapter.layout === 'campaign' ? ' case-gallery-campaign' : ''
  const slideRegion = slides ? ' tabindex="0" role="region" aria-label="' + escape(chapter.title + ' slides') + '"' : ''
  return [
    '<section class="case-chapter"' + anchor + '>',
    '<h2>' + escape(chapter.title) + '</h2>',
    ...(chapter.text.length ? [
      '<div class="chapter-copy">',
      ...chapter.text.map(paragraph => '<p>' + escape(paragraph) + '</p>'),
      '</div>'
    ] : []),
    ...(chapter.links?.length ? [
      '<ul class="case-chapter-links">',
      ...chapter.links.map(link => '<li><a href="' + escape(link.url) + '">' + escape(link.label) + '</a></li>'),
      '</ul>'
    ] : []),
    ...(chapter.gallery.length ? [
      '<div class="case-gallery' + galleryLayout + '"' + slideRegion + '>',
      ...chapter.gallery.map(caseMedia),
      '</div>'
    ] : []),
    '</section>'
  ].join('\n')
}

function caseStudy(project) {
  const entries = (project.caseDetails ?? [
    ['Role', project.role],
    ['Brief', project.brief],
    ['Approach', project.approach],
    ['Constraints', project.constraints],
    ['Deliverables', project.result]
  ]).filter(([, value]) => value)
  return [
    '<dl class="case-copy">',
    ...entries.map(([label, body]) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(body) + '</dd></div>'),
    '</dl>',
    ...(project.sections ?? []).map(caseChapter)
  ].join('\n')
}

const contact = profile.contact.length
  ? '<section id="contact" class="contact"><h2>Contact</h2><ul>' + profile.contact.map(link =>
    '<li><a href="' + escape(link.url) + '">' + escape(link.label) + '</a></li>'
  ).join('') + '</ul></section>'
  : ''

function metadata(project, base) {
  const title = project ? project.title + ' | ' + profile.name : profile.name + ' | Creative Portfolio'
  const description = project?.summary ?? profile.description
  const image = project?.image ?? 'og.png'
  const imageUrl = site ? new URL('assets/' + image, site).href : base + 'assets/' + image
  const imageAlt = project?.alt ?? 'Toluwani Ogundiji’s name in lime type beside an illustrated buzz-cut portrait on charcoal.'
  const canonical = site && !privatePreview ? new URL(project ? projectPath(project) : '.', site).href : ''
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>' + escape(title) + '</title>',
    '<meta name="description" content="' + escape(description) + '">',
    '<meta name="author" content="' + escape(profile.name) + '">',
    '<meta name="theme-color" content="#151714">',
    privatePreview ? '<meta name="robots" content="noindex, nofollow">' : '',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="' + escape(profile.name) + '">',
    '<meta property="og:title" content="' + escape(title) + '">',
    '<meta property="og:description" content="' + escape(description) + '">',
    '<meta property="og:image" content="' + escape(imageUrl) + '">',
    '<meta property="og:image:type" content="image/' + (project ? 'webp' : 'png') + '">',
    '<meta property="og:image:width" content="' + (project?.width ?? (project ? 900 : 1200)) + '">',
    '<meta property="og:image:height" content="' + (project?.height ?? (project ? 600 : 630)) + '">',
    '<meta property="og:image:alt" content="' + escape(imageAlt) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + escape(title) + '">',
    '<meta name="twitter:description" content="' + escape(description) + '">',
    '<meta name="twitter:image" content="' + escape(imageUrl) + '">',
    '<meta name="twitter:image:alt" content="' + escape(imageAlt) + '">',
    canonical ? '<link rel="canonical" href="' + escape(canonical) + '">\n<meta property="og:url" content="' + escape(canonical) + '">' : '',
    '<link rel="icon" href="' + base + 'favicon.ico" sizes="32x32">',
    '<link rel="icon" href="' + base + 'favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="' + base + 'assets/apple-touch-icon.png">',
    '<link rel="stylesheet" href="' + base + 'assets/' + stylesheetName + '">',
    '<script src="' + base + 'assets/' + (project ? projectScriptName : 'carousel.js') + '" defer></script>'
  ].filter(Boolean).join('\n  ')
}

function page(body, project) {
  const base = project ? projectBase : homeBase
  const home = project ? projectBase : ''
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>\n  ' + metadata(project, base) + '\n</head>',
    '<body>',
    '<a href="#main" class="skip-link">Skip to content</a>',
    '<header class="site-header">',
    '<div class="wrap nav-inner">',
    '<a class="wordmark" href="' + home + '#top"><img src="' + base +
      'favicon.svg" width="28" height="28" alt="">' + escape(profile.name) + '</a>',
    '<nav aria-label="Primary"><a href="' + home + '#work">Work</a><a href="' + home +
      '#about">About</a><a href="' + home + '#youtube">Socials</a></nav>',
    '</div></header>',
    ...body,
    '<footer class="site-footer"><div class="wrap footer-inner"><span>' +
      escape(profile.name) + '</span><a href="#top">Back to top</a></div></footer>',
    '</body>',
    '</html>'
  ].join('\n')
}

const legacyProjectLinks = [
  ['case-studies', '#work'],
  ['llysabel', './projects/professional-experience/#llysabel'],
  ['speedway', './projects/professional-experience/#speedway'],
  ['llysabel-new-year-motion', './projects/professional-experience/#llysabel-new-year-2027-video'],
  ['speedway-greeting', './projects/professional-experience/#speedway-case-greeting'],
  ...projects.flatMap(project => {
    const destination = homeBase + projectPath(project)
    const gallery = (project.sections ?? []).flatMap(chapter => chapter.gallery)
    return [
      [project.id, destination],
      ...gallery.filter(item => item.id).map(item => [item.id, destination + '#' + encodeURIComponent(item.id)])
    ]
  })
]
const legacyLinkData = JSON.stringify(legacyProjectLinks).replaceAll('<', '\\u003c')

const home = page([
  '<main id="main">',
  '<section class="hero" id="top" aria-labelledby="hero-title">',
  '<div class="wrap hero-inner">',
  '<div class="hero-title-row"><h1 id="hero-title">' + profile.name.split(' ').map(name => '<span>' + escape(name) + '</span>').join(' ') + '</h1></div>',
  '<div class="hero-bottom">',
  '<div><p class="job-title">' + escape(profile.title) + '</p>',
  '<p class="hero-description">' + escape(profile.intro) + '</p>',
  '<a class="cv-link" href="' + homeBase + escape(profile.resume) + '" download>Download CV (PDF)</a></div>',
  '<div class="hero-portrait" aria-hidden="true"><img src="./favicon.svg" width="136" height="136" alt=""></div>',
  '</div>',
  '<dl class="hero-proof" aria-label="Selected achievements">',
  ...profile.proof.map(({value, label}) => '<div><dt>' + escape(value) + '</dt><dd>' + escape(label) + '</dd></div>'),
  '</dl></div></section>',
  '<section id="work" class="work" aria-labelledby="work-title">',
  '<div class="wrap">',
  '<div class="work-heading">',
  '<h2 id="work-title">Selected work</h2>',
  '<div class="work-controls carousel-controls" role="group" aria-label="Project carousel controls" hidden>',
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
  '<section id="about" class="about" aria-labelledby="about-title">',
  '<div class="wrap about-layout"><h2 id="about-title">About me</h2><div class="about-copy">',
  ...profile.about.map(paragraph => '<p>' + escape(paragraph) + '</p>'),
  '<dl class="about-expertise">',
  ...profile.expertise.map(([label, text]) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(text) + '</dd></div>'),
  '</dl>',
  '<section class="toolkit" aria-labelledby="toolkit-title"><h3 id="toolkit-title">Tools I work with</h3>',
  ...profile.tools.map(toolGroup),
  '</section>',
  contact,
  '</div></div></section>',
  '<section id="youtube" class="youtube" aria-labelledby="youtube-title">',
  '<div class="wrap youtube-layout">',
  '<div><h2 id="youtube-title">Watch MangaVeyl</h2>',
  '<p>Comics, manga and animated character stories, told through narrated chapters, Shorts and longer video essays.</p>',
  '<div class="channel-links">',
  '<a class="channel-link" href="' + escape(profile.youtube) + '" aria-label="MangaVeyl on YouTube">YouTube</a>',
  '<a class="channel-link" href="' + escape(profile.tiktok) + '" aria-label="MangaVeyl on TikTok">TikTok</a>',
  '</div></div>',
  '<figure class="channel-art"><img src="./assets/mangaveyl-banner.webp" alt="" width="900" height="600" loading="lazy" decoding="async"></figure>',
  '</div></section>',
  '</main>',
  '<script id="legacy-project-links" type="application/json">' + legacyLinkData + '</script>'
])

function projectPage(project) {
  const index = projects.indexOf(project)
  const next = projects[(index + 1) % projects.length]
  return page([
    '<main id="main" class="project-page">',
    '<section id="top" class="project-hero" aria-labelledby="project-title">',
    '<div class="wrap">',
    '<a class="project-back" href="' + projectBase + '#work"><span aria-hidden="true">←</span> Back to work</a>',
    '<div class="project-intro">',
    '<div class="project-intro-copy">',
    '<h1 id="project-title">' + escape(project.title) + '</h1>',
    '<p class="project-summary">' + escape(project.summary) + '</p>',
    '</div>',
    '<figure class="project-cover">',
    projectImage(project, 'project-cover-image', 'eager', projectBase),
    ...(project.note ? ['<figcaption>' + escape(project.note) + '</figcaption>'] : []),
    '</figure>',
    '</div></div></section>',
    '<article class="wrap project-story" aria-label="' + escape(project.title) + ' project">',
    caseStudy(project),
    '<nav class="project-end-nav" aria-label="More projects"><a href="' + projectBase + '#work">← All projects</a><a class="next-case" href="' + projectBase + escape(projectPath(next)) + '"><small>Next project</small><strong>' + escape(next.title) + ' ↗</strong></a></nav>',
    '</article>',
    '</main>',
    ...(project.id === 'motion-graphics' ? ['<script id="project-moved-sections" type="application/json">' + JSON.stringify({
      'temi-belle': '../professional-experience/#temi-belle',
      'llysabel-greetings': '../professional-experience/#llysabel-greetings',
      'llysabel-new-year-motion': '../professional-experience/#llysabel-new-year-2027-video',
      'speedway-greeting': '../professional-experience/#speedway-case-greeting'
    }) + '</script>'] : [])
  ], project)
}

const showcased = projects.flatMap(project => [
  project,
  ...(project.sections ?? []).flatMap(chapter => chapter.gallery)
])
const media = new Set(showcased.flatMap(item => [item.image, item.poster, item.clip, item.brandMark]).filter(Boolean))
await Promise.all([...media, profile.resume.replace('assets/', ''), 'og.png', 'apple-touch-icon.png'].map(name => access('public/assets/' + name)))
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })
await writeFile('dist/assets/' + stylesheetName, stylesheet)
await writeFile('dist/assets/' + projectScriptName, projectScript)
await writeFile('dist/index.html', home + '\n')
await Promise.all(projects.map(async project => {
  const path = 'dist/' + projectPath(project)
  await mkdir(path, { recursive: true })
  await writeFile(path + 'index.html', projectPage(project) + '\n')
}))
// Retain the previously published company URLs without duplicating their content.
for (const [route, anchor] of [['llysabel', 'llysabel'], ['speedway', 'speedway']]) {
  const path = 'dist/projects/' + route + '/'
  const target = '../professional-experience/'
  await mkdir(path, { recursive: true })
  await writeFile(path + 'index.html', [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Professional Career | ' + escape(profile.name) + '</title>',
    '<meta name="robots" content="noindex">',
    '<link rel="canonical" href="' + escape(site ? new URL('projects/professional-experience/', site).href : target) + '">',
    '<script>location.replace(' + JSON.stringify(target) + ' + (location.hash || ' + JSON.stringify('#' + anchor) + '))</script>',
    '<meta http-equiv="refresh" content="0; URL=' + target + '#' + anchor + '">',
    '</head><body><a href="' + target + '#' + anchor + '">View Professional Career</a></body></html>'
  ].join('\n'))
}
await writeFile('dist/robots.txt', privatePreview ? 'User-agent: *\nDisallow: /\n' :
  'User-agent: *\nAllow: /\n' + (site ? 'Sitemap: ' + new URL('/sitemap.xml', site).href + '\n' : ''))
if (site && !privatePreview) {
  const urls = ['', ...projects.map(projectPath)]
  await writeFile('dist/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(path => '<url><loc>' + escape(new URL(path, site).href) + '</loc></url>').join('') +
    '</urlset>\n')
}
console.log('Built the portfolio homepage, ' + projects.length + ' project pages and compatibility routes.')
