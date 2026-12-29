// Section tabs for the long menu lists. They stick to the top and follow along as you scroll.
export function initJump(nav, glideTo) {
  const groups = [...document.querySelectorAll(nav.dataset.jump)]
  nav.innerHTML = groups.map((g, i) => `<button type="button" data-i="${i}">${g.firstElementChild.textContent}</button>`).join('')
  const tabs = [...nav.children]
  const mark = (i) => {
    if (tabs[i].hasAttribute('aria-current')) return
    tabs.forEach((t, n) => (n === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')))
    nav.scrollTo({ left: tabs[i].offsetLeft - nav.clientWidth / 2 + tabs[i].offsetWidth / 2, behavior: 'smooth' })
  }
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (b) glideTo(groups[b.dataset.i], -nav.offsetHeight - 16)
  })
  let queued = false
  addEventListener('scroll', () => {
    if (queued || !nav.offsetParent) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      const line = innerHeight * 0.35
      let best = 0, top = -Infinity // the group that most recently passed the line; columns can sit side by side
      groups.forEach((g, i) => { const t = g.getBoundingClientRect().top; if (t < line && t > top) { top = t; best = i } })
      mark(best)
    })
  }, { passive: true })
  mark(0)
}
