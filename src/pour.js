// Liquid edges. One idea used three ways: a section pouring over the one before it,
// the change between pages, and the wordmark filling up when the site first opens.
import gsap from 'gsap'

/** Draws a moving wave along the top of every [data-pour]. Faster scrolling makes a bigger wave. */
export function initWaves(root, speed) {
  const waves = [...root.querySelectorAll('[data-pour] path')].map((path) => ({ path, box: path.ownerSVGElement, on: false }))
  const io = new IntersectionObserver((es) => es.forEach((e) => { waves.find((w) => w.box === e.target).on = e.isIntersecting }))
  waves.forEach((w) => io.observe(w.box))
  let lift = 0
  const draw = (t) => {
    lift += (Math.min(1, Math.abs(speed()) / 45) - lift) * 0.06
    for (const w of waves) {
      if (!w.on) continue
      const amp = 9 + lift * 24, pts = []
      for (let i = 0; i <= 24; i++) {
        const x = i / 24
        const y = 50 - amp * (Math.sin(x * 7 + t * 0.9) * 0.6 + Math.sin(x * 12.5 - t * 1.3) * 0.28 + Math.sin(x * 3 + t * 0.4) * 0.5)
        pts.push(`${(x * 100).toFixed(2)} ${y.toFixed(2)}`)
      }
      w.path.setAttribute('d', `M0 101L${pts.join('L')}L100 101Z`)
    }
  }
  gsap.ticker.add(draw)
}

/** Coffee rises over the page, the page is swapped underneath, and it drains away upwards. */
export function makePour(el) {
  const path = el.querySelector('.pour-fill path'), mark = [...el.querySelectorAll('.pour-mark path')]
  // Each edge leans a little and ripples as it travels: calm at the start and end, fullest halfway.
  const START = 106, END = -6, LEAN = 7, N = 28
  const s = { top: START, bot: START, t: 0 }
  const edge = (y) => {
    const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, (START - y) / (START - END))))
    return Array.from({ length: N + 1 }, (_, i) => {
      const x = i / N
      return `${(x * 100).toFixed(2)} ${(y + LEAN * (x - 0.5) - (0.8 + 3.4 * mid) * Math.sin(x * Math.PI * 2.4 + s.t) - 9 * mid * 4 * x * (1 - x)).toFixed(2)}`
    })
  }
  const draw = () => path.setAttribute('d', `M${edge(s.top).join('L')}L${edge(s.bot).reverse().join('L')}Z`)
  return async (swap) => {
    Object.assign(s, { top: START, bot: START, t: 0 })
    draw()
    el.style.visibility = 'visible'
    await gsap.timeline({ onUpdate: draw })
      .to(s, { top: END, duration: 0.66, ease: 'sweep' }, 0)
      .to(s, { t: 3.2, duration: 0.66, ease: 'none' }, 0)
      .fromTo(mark, { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, stagger: 0.018 }, 0.24)
    swap()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    await gsap.timeline({ onUpdate: draw })
      .to(mark, { yPercent: -120, opacity: 0, duration: 0.3, stagger: 0.01, ease: 'power2.in' }, 0)
      .to(s, { bot: END, duration: 0.66, ease: 'sweep' }, 0.1)
      .to(s, { t: '+=3.2', duration: 0.66, ease: 'none' }, 0.1)
    el.style.visibility = 'hidden'
  }
}

/** First visit: the wordmark fills like a cup, then the cover parts down the middle. */
export async function openDoors(el, onPart) {
  const level = el.querySelector('.doors-level')
  const s = { y: 325, t: 0 }
  const draw = () => {
    const pts = []
    for (let i = 0; i <= 20; i++) pts.push(`${i * 52.5 - 25} ${(s.y + Math.sin(i * 0.75 + s.t) * 9).toFixed(1)}`)
    level.setAttribute('d', `M-25 400L${pts.join('L')}L1025 400Z`)
  }
  draw()
  await gsap.timeline()
    .to(s, { y: -15, t: 9, duration: 1.15, ease: 'power1.inOut', onUpdate: draw })
    .to(el.querySelector('.doors-mark'), { opacity: 0, scale: 0.96, duration: 0.3, ease: 'power2.in' }, '+=0.05')
    .add(onPart)
    .to(el.querySelector('.doors-l'), { xPercent: -101, duration: 0.95, ease: 'sweep' }, '<')
    .to(el.querySelector('.doors-r'), { xPercent: 101, duration: 0.95, ease: 'sweep' }, '<')
  document.documentElement.classList.remove('intro')
}
