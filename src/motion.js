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

/** Words lift off like steam: they gather out of a blur as you scroll. */
export function steam(line) {
  SplitText.create(line, { type: 'words', autoSplit: true, onSplit: (s) => gsap.fromTo(s.words,
    { opacity: 0, filter: 'blur(18px)', yPercent: 70, scale: 1.12 },
    { opacity: 1, filter: 'blur(0px)', yPercent: 0, scale: 1, stagger: 0.35, ease: 'power2.out', scrollTrigger: { trigger: line, start: 'top 92%', end: 'top 42%', scrub: 0.6 } }) })
}
export { gsap, ScrollTrigger }
