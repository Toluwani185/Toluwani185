const carousel = document.querySelector('.carousel')
const controls = document.querySelector('.work-controls')
const previous = document.querySelector('.carousel-prev')
const next = document.querySelector('.carousel-next')
const counter = document.querySelector('.carousel-count')
const status = document.querySelector('#project-status')
const meter = document.querySelector('.carousel-status')
const progress = meter.querySelector('progress')
const cards = [...carousel.querySelectorAll('.project-card')]
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const filters = [...document.querySelectorAll('[data-filter]')]
let activeCards = cards
let requestedPosition = null
let settleTimer
let animationFrame = null

function measure() {
  const viewport = carousel.getBoundingClientRect()
  const inset = parseFloat(getComputedStyle(carousel).paddingInlineStart)
  const left = carousel.scrollLeft
  const maximum = Math.max(0, carousel.scrollWidth - carousel.clientWidth)
  const targets = [0]

  for (const card of activeCards) {
    const position = Math.min(maximum, Math.max(0, left + card.getBoundingClientRect().left - viewport.left - inset))
    if (position - targets.at(-1) > 2) targets.push(position)
  }
  if (maximum - targets.at(-1) > 2) targets.push(maximum)

  const visible = activeCards.reduce((indices, card, index) => {
    const rect = card.getBoundingClientRect()
    const overlap = Math.min(rect.right, viewport.right) - Math.max(rect.left, viewport.left)
    if (overlap >= rect.width * .5) indices.push(index + 1)
    return indices
  }, [])

  return { left, maximum, targets, first: visible[0] ?? 1, last: visible.at(-1) ?? 1 }
}

function update(announce = false) {
  const { left, maximum, first, last } = measure()
  previous.setAttribute('aria-disabled', String(left <= 2))
  next.setAttribute('aria-disabled', String(left >= maximum - 2))
  const range = first === last ? String(first) : first + '–' + last
  counter.textContent = range + ' / ' + activeCards.length
  progress.value = maximum ? Math.min(100, Math.max(0, 100 * left / maximum)) : 100
  if (announce) {
    status.textContent = first === last
      ? 'Showing project ' + first + ' of ' + activeCards.length
      : 'Showing projects ' + first + ' to ' + last + ' of ' + activeCards.length
  }
}

function move(direction) {
  const { left, maximum, targets } = measure()
  const position = requestedPosition ?? left
  let target

  if (direction === 'start') target = 0
  else if (direction === 'end') target = maximum
  else if (direction < 0) target = targets.findLast(value => value < position - 2) ?? 0
  else target = targets.find(value => value > position + 2) ?? maximum
  if (Math.abs(target - position) < 1) return

  requestedPosition = target
  carousel.scrollTo({ left: target, behavior: reducedMotion.matches ? 'instant' : 'smooth' })
  clearTimeout(settleTimer)
  settleTimer = setTimeout(settle, 175)
}

function settle() {
  const announce = requestedPosition !== null
  requestedPosition = null
  update(announce)
}

carousel.addEventListener('scroll', () => {
  if (animationFrame === null) {
    animationFrame = requestAnimationFrame(() => {
      animationFrame = null
      update()
    })
  }
  clearTimeout(settleTimer)
  settleTimer = setTimeout(settle, 175)
}, { passive: true })

for (const event of ['pointerdown', 'wheel']) {
  carousel.addEventListener(event, () => {
    requestedPosition = null
  }, { passive: true })
}

previous.addEventListener('click', () => {
  if (previous.getAttribute('aria-disabled') !== 'true') move(-1)
})
next.addEventListener('click', () => {
  if (next.getAttribute('aria-disabled') !== 'true') move(1)
})

const shortcuts = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['Home', 'start'], ['End', 'end']])
carousel.addEventListener('keydown', event => {
  if (event.target !== carousel || event.altKey || event.ctrlKey || event.metaKey || !shortcuts.has(event.key)) return
  event.preventDefault()
  move(shortcuts.get(event.key))
})

for (const button of filters) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button))
    const category = button.dataset.filter
    activeCards = cards.filter(card => {
      const matches = category === 'all' ||
        category === card.dataset.brand ||
        category === card.dataset.category ||
        (category === 'motion' && card.dataset.motion === 'true')
      card.hidden = !matches
      return matches
    })
    requestedPosition = null
    carousel.scrollTo({ left: 0, behavior: 'instant' })
    update(true)
  })
}

function openHash(focus = false) {
  let id
  try { id = decodeURIComponent(location.hash.slice(1)) } catch { return }
  const anchor = document.getElementById(id)
  const study = anchor?.closest('.case-study')
  if (!(study instanceof HTMLDetailsElement)) return
  study.open = true
  requestAnimationFrame(() => {
    if (focus) study.querySelector('summary').focus({ preventScroll: true })
    anchor.scrollIntoView({ block: 'start' })
  })
}

for (const link of carousel.querySelectorAll('.card-link')) {
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const study = document.getElementById(link.hash.slice(1))
    if (study) study.open = true
    requestAnimationFrame(() => {
      if (location.hash === link.hash) openHash(true)
    })
  })
}
window.addEventListener('hashchange', () => openHash())
openHash()

const videos = [...document.querySelectorAll('.case-body video')]
for (const video of videos) {
  video.closest('details').addEventListener('toggle', event => {
    if (!event.currentTarget.open) video.pause()
  })
  video.addEventListener('play', () => {
    for (const other of videos) if (other !== video) other.pause()
  })
}

controls.hidden = false
meter.hidden = false
new ResizeObserver(() => update()).observe(carousel)
update()

const navLinks = [...document.querySelectorAll('.site-header nav a')]
const navSections = [...document.querySelectorAll('main > section')]
const navNames = { work: '#work', 'case-studies': '#work', about: '#about', youtube: '#youtube' }
const currentSections = new Set()

const navigationObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) currentSections.add(entry.target)
    else currentSections.delete(entry.target)
  }
  const section = navSections.findLast(candidate => currentSections.has(candidate))
  const current = navNames[section?.id]
  for (const link of navLinks) {
    if (link.hash === current) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
}, { rootMargin: '-16% 0px -70% 0px' })
for (const section of navSections) navigationObserver.observe(section)

function revealOnEntry(targets, root = null) {
  const observer = new IntersectionObserver(entries => {
    const entering = entries.filter(entry => entry.isIntersecting)
    entering.forEach((entry, index) => {
      const target = root ? entry.target.querySelector('.card-link') : entry.target
      target.style.setProperty('--reveal-delay', Math.min(index, 3) * 48 + 'ms')
      target.classList.add('entering')
      observer.unobserve(entry.target)
    })
  }, { root, threshold: root ? .22 : .14 })
  for (const target of targets) observer.observe(target)
}

if (!reducedMotion.matches) {
  revealOnEntry(document.querySelectorAll(
    '.work-heading, .work-controls, .case-studies h2, .case-study, .about h2, .about-copy p, .youtube-layout > div, .channel-art, .footer-inner'
  ))
  revealOnEntry(cards, carousel)
}
