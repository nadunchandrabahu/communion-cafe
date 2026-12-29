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
  const s = { top: 100, bot: 100, bend: 0 }
  const draw = () => path.setAttribute('d', `M0 ${s.top}Q50 ${s.top - s.bend} 100 ${s.top}L100 ${s.bot}Q50 ${s.bot - s.bend} 0 ${s.bot}Z`)
  return async (swap) => {
    Object.assign(s, { top: 100, bot: 101, bend: 0 })
    draw()
    el.style.visibility = 'visible'
    await gsap.timeline({ onUpdate: draw })
      .to(s, { top: -1, duration: 0.62, ease: 'sweep' }, 0)
      .to(s, { bend: 26, duration: 0.31, ease: 'sine.out' }, 0)
      .to(s, { bend: 0, duration: 0.31, ease: 'sine.in' }, 0.31)
      .fromTo(mark, { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, stagger: 0.018 }, 0.24)
    swap()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    await gsap.timeline({ onUpdate: draw })
      .to(mark, { yPercent: -120, opacity: 0, duration: 0.3, stagger: 0.01, ease: 'power2.in' }, 0)
      .to(s, { bot: -1, duration: 0.6, ease: 'sweep' }, 0.1)
      .to(s, { bend: 26, duration: 0.3, ease: 'sine.out' }, 0.1)
      .to(s, { bend: 0, duration: 0.3, ease: 'sine.in' }, 0.4)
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
