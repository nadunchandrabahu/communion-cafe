// House style for movement. Things arriving use "glide" (quick start, long soft landing);
// things travelling from A to B use "sweep" (eases in and out). style.css has the same two curves.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CustomEase } from 'gsap/CustomEase'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(ScrollTrigger, CustomEase, SplitText)
CustomEase.create('glide', '.16,1,.3,1')
CustomEase.create('sweep', '.65,0,.2,1')
gsap.defaults({ ease: 'glide', duration: 1.1 })

const HEADINGS = '.plates>h2,.talk h2,.crew h2,.why h2,.menu-top h1,.drinks>h2,.visit-top h1,.visit-more h2,.order-top h1'
/** Headings rise line by line from behind an edge, and what follows settles in after them. */
export function reveal(root, wait) {
  const rise = (el, vars) => SplitText.create(el, {
    type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
    onSplit: (s) => gsap.from(s.lines, { yPercent: 115, duration: 1.2, stagger: 0.09, ...vars }),
  })
  root.querySelectorAll(HEADINGS).forEach((h) => {
    const first = h.matches('h1')
    const when = (delay) => (first ? { delay: wait + delay } : { delay, scrollTrigger: { trigger: h, start: 'top 86%', once: true } })
    rise(h, when(0))
    if (!h.matches('.talk h2,.why h2,h1,.visit-more h2')) return
    const rest = [...h.parentElement.children].filter((e) => e !== h && !e.matches('.order-note,.talk-score'))
    if (rest.length) gsap.from(rest, { opacity: 0, y: (i, e) => (e.matches('.btn') ? 0 : 22), duration: 1, stagger: 0.08, ...when(0.18) })
  })
  const mark = root.querySelectorAll('.hero-word path')
  if (mark.length) {
    gsap.from(mark, { yPercent: 130, opacity: 0, duration: 1.1, stagger: 0.035, delay: wait })
    gsap.from(root.querySelectorAll('.hero-foot>*'), { opacity: 0, y: 20, duration: 1, stagger: 0.09, delay: wait + 0.4 })
  }
}

/** Each letter drifts up as a cloud of steam, spreads out, then draws itself together. */
export function steam(line) {
  SplitText.create(line, { type: 'words,chars', autoSplit: true, onSplit: ({ chars }) => {
    const size = parseFloat(getComputedStyle(line).fontSize), ink = getComputedStyle(line).color
    // The letter itself is see-through and its shadow is what you see, so blurring the shadow turns it to vapour.
    const cloud = (em) => { const r = Math.min(110, size * em); return `0px 0px ${(r / 2).toFixed(1)}px ${ink}, 0px 0px ${r.toFixed(1)}px ${ink}` }
    const each = 0.045, odd = (a, b) => (i) => (i % 2 ? b : a) // neighbours lean opposite ways
    return gsap.timeline({ scrollTrigger: { trigger: line, start: 'top 78%', once: true }, onComplete: () => gsap.set(chars, { clearProps: 'color,textShadow,opacity,transform' }) })
      .set(chars, { color: 'transparent' }, 0)
      .fromTo(chars, { opacity: 0, x: odd(-size * 0.75, -size * 0.95), y: size * 0.75, rotation: 32, skewX: odd(-60, 60), scale: odd(0.7, 0.5) },
        { opacity: 1, x: 0, y: 0, rotation: 0, skewX: 0, scale: 1, duration: 1.7, stagger: each, ease: 'power3.out' }, 0)
      .fromTo(chars, { textShadow: cloud(0.25) }, { textShadow: cloud(0.8), duration: 0.6, stagger: each, ease: 'sine.out' }, 0)
      .to(chars, { textShadow: `0px 0px 0px ${ink}, 0px 0px 0px ${ink}`, duration: 1.1, stagger: each, ease: 'power2.out' }, 0.6)
  } })
}
export { gsap, ScrollTrigger }
