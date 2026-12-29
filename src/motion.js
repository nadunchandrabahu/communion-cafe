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

/** Seconds that scroll-driven scenes take to settle after the page moves. Shared, so they stay in step. */
export const FOLLOW = 0.9

const HEADINGS = '.why h2,.talk h2,.menu-top h1,.drinks>h2,.visit-top h1,.visit-more h2,.order-top h1'
/** Headings rise line by line from behind an edge, and what follows settles in after them. */
export function reveal(root, wait) {
  const rise = (el, vars) => SplitText.create(el, {
    type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
    onSplit: (s) => gsap.from(s.lines, { yPercent: 115, duration: 1.3, stagger: 0.1, ...vars }),
  })
  root.querySelectorAll(HEADINGS).forEach((h) => {
    const first = h.matches('h1')
    const when = (delay) => (first ? { delay: wait + delay } : { delay, scrollTrigger: { trigger: h, start: 'top 84%', once: true } })
    rise(h, when(0))
    if (h.matches('.drinks>h2')) return
    const rest = [...h.parentElement.children].filter((e) => e !== h && !e.matches('.order-note'))
    // Buttons only fade: they have their own movement when pressed.
    if (rest.length) gsap.from(rest, { opacity: 0, y: (i, e) => (e.matches('.btn') ? 0 : 26), duration: 1.2, stagger: 0.09, ...when(0.18) })
  })
  const line = root.querySelector('.hero-line')
  if (line) {
    rise(line, { delay: wait + 0.35 })
    gsap.from(root.querySelectorAll('.hero-side>*'), { opacity: 0, y: 16, stagger: 0.08, delay: wait + 0.6 })
  }
}
export { gsap, ScrollTrigger }
