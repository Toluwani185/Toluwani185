const videos = document.querySelectorAll('.project-story video')
const relocated = document.querySelector('#project-moved-sections')
if (relocated) {
  const moved = JSON.parse(relocated.textContent)
  const followMoved = () => {
    const target = moved[location.hash.slice(1)]
    if (typeof target === 'string') location.replace(target)
  }
  followMoved()
  window.addEventListener('hashchange', followMoved)
}
for (const video of videos) {
  video.addEventListener('play', () => {
    for (const other of videos) if (other !== video) other.pause()
  })
}

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('entering')
      observer.unobserve(entry.target)
    }
  }, { threshold: .12 })
  for (const section of document.querySelectorAll('.case-copy, .case-chapter')) observer.observe(section)
}
