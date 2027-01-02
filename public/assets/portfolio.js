// Lightweight progressive enhancement. All content is already visible and
// navigable in the HTML, including when JavaScript or animation is unavailable.
const legacyLinks = document.querySelector('#legacy-project-links')
const movedSections = document.querySelector('#project-moved-sections')
const redirects = new Map([
  ...(legacyLinks ? JSON.parse(legacyLinks.textContent) : []),
  ...(movedSections ? Object.entries(JSON.parse(movedSections.textContent)) : [])
])
function followRelocatedLink() {
  let key
  try { key = decodeURIComponent(location.hash.slice(1)) } catch { return }
  if (redirects.has(key)) location.replace(redirects.get(key))
}
followRelocatedLink()
window.addEventListener('hashchange', followRelocatedLink)

// A single video plays at a time in the project galleries.
const videos = [...document.querySelectorAll('.project-story video')]
for (const video of videos) {
  video.addEventListener('play', () => {
    for (const other of videos) if (other !== video) other.pause()
  })
}

// One small progress indicator, updated once per frame while scrolling.
const bar = document.querySelector('.reading-progress')
if (bar) {
  let scheduled = false
  function updateProgress() {
    const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    bar.style.setProperty('--reading-position', Math.max(0, Math.min(1, scrollY / distance)))
    scheduled = false
  }
  function requestProgress() {
    if (!scheduled) {
      scheduled = true
      requestAnimationFrame(updateProgress)
    }
  }
  window.addEventListener('scroll', requestProgress, { passive: true })
  window.addEventListener('resize', requestProgress, { passive: true })
  window.addEventListener('load', requestProgress, { once: true })
  requestProgress()
}

// Navigation reflects the current homepage section; ordinary anchor links
// remain accessible and work without the observer.
if ('IntersectionObserver' in window && legacyLinks) {
  const links = [...document.querySelectorAll('.site-header nav a')]
  const sections = [...document.querySelectorAll('main > section')]
  const visible = new Set()
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    const current = sections.findLast(section => visible.has(section))
    for (const link of links) {
      if (current && link.hash === '#' + current.id) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }, { rootMargin: '-12% 0px -70% 0px' })
  for (const section of sections) observer.observe(section)
}

// Different reveal treatments for editorial headings, prose, artwork and
// information; the observer runs once per element. No hidden-content gate.
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
if (!motion.matches && 'IntersectionObserver' in window) {
  const treatments = [
    ['heading', '.work-heading h2, .about h2, .youtube h2, .case-chapter h2, .toolkit h3'],
    ['copy', '.about-copy > p, .chapter-copy p, .youtube-layout > div > p'],
    ['card', '.project-card'],
    ['detail', '.case-copy > div, .about-expertise > div, .tool-group, .project-end-nav'],
    ['media', '.case-media, .channel-art'],
    ['links', '.channel-links, .case-chapter-links']
  ]
  const targets = []
  for (const [kind, selector] of treatments) {
    document.querySelectorAll(selector).forEach(element => targets.push([element, kind]))
  }
  const targetKinds = new WeakMap(targets)
  const observer = new IntersectionObserver(entries => {
    const arriving = entries.filter(entry => entry.isIntersecting)
    arriving.forEach((entry, index) => {
      const element = entry.target
      element.style.setProperty('--reveal-delay', Math.min(index, 3) * 55 + 'ms')
      element.classList.add('reveal-' + targetKinds.get(element))
      observer.unobserve(element)
    })
  }, { threshold: .04, rootMargin: '0px 0px 4% 0px' })
  for (const [element] of targets) observer.observe(element)
}
