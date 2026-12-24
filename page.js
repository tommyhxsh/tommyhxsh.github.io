const dialog = document.querySelector('#film')

// On a phone, the same clips, cut or filmed upright.
if (matchMedia('(max-width: 40rem)').matches) {
  for (const v of document.querySelectorAll('video[data-tall]')) {
    const source = v.querySelector('source')
    v.poster = v.getAttribute('poster').replace('.webp', '-tall.webp')
    source.src = source.getAttribute('src').replace('.mp4', '-tall.mp4')
    Object.assign(v, { width: 1080, height: 1350 })
    v.load()
  }
}

// Clips play only while they are seen, and only if moving pictures are welcome.
const loops = [...document.querySelectorAll('video[data-loop]')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const button = document.querySelector('#still')
let still = calm.matches
const seen = new Set()

const play = v => (still || !seen.has(v) ? v.pause() : v.play().catch(() => {}))
const watcher = new IntersectionObserver(all => {
  for (const e of all) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); if (loops.includes(e.target)) play(e.target) }
}, { rootMargin: '80px' })
loops.forEach(v => watcher.observe(v))

// Two or more looks at an app: one is shown, and only that one plays.
for (const box of document.querySelectorAll('[data-tabs]')) {
  const tabs = [...box.querySelectorAll('[role=tab]')]
  const pick = (to, focus) => {
    tabs.forEach((tab, i) => {
      const on = i === to
      tab.setAttribute('aria-selected', String(on))
      tab.tabIndex = on ? 0 : -1
      const panel = document.getElementById(tab.getAttribute('aria-controls'))
      panel.hidden = !on
      const v = panel.querySelector('video')
      if (v && on && !still) v.currentTime = 0
    })
    if (focus) tabs[to].focus()
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => pick(i))
    tab.addEventListener('keydown', e => {
      const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (way) pick((i + way + tabs.length) % tabs.length, true)
    })
  })
}

// Handsfree's four moments, as they happen in its film: [seconds, step].
const talk = document.querySelector('#talk')
const steps = [...document.querySelector('#steps').children]
const moments = [[0, 0], [2.75, 1], [3.45, 2], [6, 3], [7.9, 0], [9.35, 1], [12, 2], [13.55, 3]]
talk.addEventListener('timeupdate', () => {
  const [, now] = moments.findLast(([t]) => t <= talk.currentTime)
  steps.forEach((e, i) => e.classList.toggle('now', i === now))
})

// Sound is off until it is asked for. Then the clip that is most in view is heard, and no other.
const loud = loops.filter(v => v.hasAttribute('data-sound'))
const speaker = document.querySelector('#sound')
const share = new Map()
let sound = false
const hear = () => {
  const best = sound && !still && !document.hidden && !dialog.open
    ? loud.filter(v => (share.get(v) ?? 0) > .45).sort((a, b) => share.get(b) - share.get(a))[0] : null
  for (const v of loud) {
    if (v !== best) v.muted = true
    else if (v.muted) { v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(() => {}) }) }
  }
  speaker.classList.toggle('playing', Boolean(best))
}
const ears = new IntersectionObserver(all => {
  // How much of the clip is seen, or how much of the window it fills when it is taller.
  for (const e of all) share.set(e.target, Math.max(e.intersectionRatio, e.intersectionRect.height / innerHeight))
  hear()
}, { threshold: [0, .15, .3, .45, .6, .75, .9, 1] })
loud.forEach(v => ears.observe(v))
speaker.addEventListener('click', () => {
  sound = !sound
  speaker.setAttribute('aria-pressed', String(sound))
  speaker.querySelector('span').textContent = sound ? 'Sound on' : 'Sound off'
  if (sound) {
    if (still) setStill(false)
    // Nothing that can be heard in view: go to the beat.
    if (!loud.some(v => (share.get(v) ?? 0) > .45)) document.querySelector('#padlab').scrollIntoView()
    const first = loud.find(v => (share.get(v) ?? 0) > .45)
    if (first) first.currentTime = 0
  }
  hear()
})
document.addEventListener('visibilitychange', hear)
new IntersectionObserver(([e]) => speaker.classList.toggle('early', e.isIntersecting), { threshold: .15 }).observe(document.querySelector('.hero'))

const setStill = on => {
  still = on
  document.documentElement.toggleAttribute('data-still', on)
  button.setAttribute('aria-pressed', String(on))
  button.textContent = on ? 'Play the moving pictures' : 'Stop the moving pictures'
  loops.forEach(play)
  hear()
}
button.addEventListener('click', () => setStill(!still))
calm.addEventListener('change', () => setStill(calm.matches))
setStill(still)

// The trailer, upright on a phone.
const film = dialog.querySelector('video')
document.querySelector('#watch').addEventListener('click', () => {
  const src = innerHeight > innerWidth ? 'media/trailer-tall.mp4' : 'media/trailer.mp4'
  if (!film.src.endsWith(src)) film.src = src
  dialog.showModal()
  hear()
  film.currentTime = 0
  film.play().catch(() => {})
})
dialog.addEventListener('close', () => { film.pause(); hear() })
dialog.addEventListener('click', e => { if (e.target !== film) dialog.close() })
