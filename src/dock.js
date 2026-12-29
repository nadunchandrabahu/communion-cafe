// Main navigation: a bar under the thumb on phones, a pill at the top on wider screens.
// The bubble hops to the page you're on.
import gsap from 'gsap'

export function initDock(dock, { still }) {
  const bubble = dock.querySelector('.dock-bubble'), links = [...dock.querySelectorAll('a')]
  let at
  function place(jump) {
    if (!at || !at.offsetWidth) return
    const to = { x: at.offsetLeft, width: at.offsetWidth }
    gsap.killTweensOf(bubble)
    if (!jump || still) return gsap.set(bubble, { ...to, y: 0, scaleX: 1, scaleY: 1, opacity: 1 })
    gsap.timeline()
      .to(bubble, { ...to, duration: 0.6, ease: 'sweep' }, 0)
      .to(bubble, { y: -14, scaleX: 0.86, scaleY: 1.1, duration: 0.28, ease: 'power2.out' }, 0)
      .to(bubble, { y: 0, scaleX: 1.12, scaleY: 0.86, duration: 0.24, ease: 'power2.in' }, 0.28)
      .to(bubble, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1,.45)' }, 0.52)
      .fromTo(at.querySelector('svg'), { y: 0 }, { keyframes: { y: [0, -9, 0] }, duration: 0.55, ease: 'sine.inOut' }, 0.14)
  }
  new ResizeObserver(() => place(false)).observe(dock)
  document.fonts.ready.then(() => place(false))
  // Keep out of the way of the phone keyboard.
  const typing = (e) => e.target.matches?.('input:not([type=radio],[type=checkbox])')
  addEventListener('focusin', (e) => typing(e) && dock.classList.add('typing'))
  addEventListener('focusout', (e) => typing(e) && dock.classList.remove('typing'))
  return {
    set(page) {
      const jump = !!at
      links.forEach((a) => {
        const on = a.getAttribute('href') === (page === 'home' ? '#/' : `#/${page}`)
        if (on) { a.setAttribute('aria-current', 'page'); at = a } else a.removeAttribute('aria-current')
      })
      place(jump)
    },
  }
}
