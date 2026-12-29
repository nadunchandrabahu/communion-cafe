// Main navigation: a bar under the thumb on phones, a pill at the top on wider screens.
// The bubble hops to the page you're on. On phones it sits proud of the bar, in a butter ring that closes
// behind it and opens where it lands.
import gsap from 'gsap'

export function initDock(dock, { still }) {
  const bubble = dock.querySelector('.dock-bubble'), links = [...dock.querySelectorAll('a')]
  const phone = matchMedia('(max-width:760px)')
  let at
  function place(jump) {
    if (!at || !at.offsetWidth) return
    gsap.killTweensOf([bubble, dock])
    if (phone.matches) return placePhone(jump)
    const to = { x: at.offsetLeft, width: at.offsetWidth }
    if (!jump || still) return gsap.set(bubble, { ...to, y: 0, scaleX: 1, scaleY: 1, opacity: 1 })
    gsap.timeline()
      .to(bubble, { ...to, duration: 0.6, ease: 'sweep' }, 0)
      .to(bubble, { y: -14, scaleX: 0.86, scaleY: 1.1, duration: 0.28, ease: 'power2.out' }, 0)
      .to(bubble, { y: 0, scaleX: 1.12, scaleY: 0.86, duration: 0.24, ease: 'power2.in' }, 0.28)
      .to(bubble, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1,.45)' }, 0.52)
      .fromTo(at.querySelector('svg'), { y: 0 }, { keyframes: { y: [0, -9, 0] }, duration: 0.55, ease: 'sine.inOut' }, 0.14)
  }
  function placePhone(jump) {
    gsap.set(bubble, { clearProps: 'width' })
    const mid = at.offsetLeft + at.offsetWidth / 2, x = mid - bubble.offsetWidth / 2, hole = bubble.offsetWidth / 2 + 5
    if (!jump || still) {
      gsap.set(dock, { '--x': `${mid}px`, '--hole': `${hole}px` })
      return gsap.set(bubble, { x, y: 0, scaleX: 1, scaleY: 1, opacity: 1 })
    }
    // Always starts from wherever things are now, so a quick second tap simply changes direction.
    gsap.timeline()
      .to(bubble, { x, duration: 0.52, ease: 'sweep' }, 0)
      .to(bubble, { y: -38, scaleX: 0.9, scaleY: 1.08, duration: 0.21, ease: 'power3.out' }, 0)
      .to(bubble, { y: 0, scaleX: 1.08, scaleY: 0.92, duration: 0.31, ease: 'power2.in' }, 0.21)
      .to(bubble, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1,.45)' }, 0.52)
      .to(dock, { '--hole': '0px', duration: 0.15, ease: 'power3.in' }, 0)
      .set(dock, { '--x': `${mid}px` }, 0.16)
      .to(dock, { '--hole': `${hole}px`, duration: 0.6, ease: 'back.out(2)' }, 0.34)
  }
  // Tapping the page you're already on gives the bubble a small squash.
  dock.addEventListener('click', (e) => {
    if (still || e.target.closest('a') !== at || gsap.isTweening(bubble)) return
    gsap.timeline().to(bubble, { scaleX: 1.06, scaleY: 0.88, duration: 0.09, ease: 'power2.out' }).to(bubble, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1,.4)' })
  })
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
