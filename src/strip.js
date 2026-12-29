// A row of photos of the team. Point at one, tap it or tab to it and it opens up.
import crew from './img/crew.webp'
import counter from './img/counter.webp'
import pour from './img/pour.webp'
import latte from './img/latte.webp'
import soda from './img/soda.webp'

const PHOTOS = [
  { src: crew, says: 'Three on the machine', alt: 'Three of the team making coffee together' },
  { src: pour, says: 'Milk going in', alt: 'Two of the team pouring milk and taking an order' },
  { src: latte, says: 'Straight to your table', alt: 'A latte being set down on the counter' },
  { src: counter, says: 'Order at the cabinet', alt: 'The counter and cabinet, with the team in burgundy shirts' },
  { src: soda, says: 'Herbs go on last', alt: 'Finishing a cold drink with fresh herbs' },
]

export function initStrip(root) {
  root.innerHTML = PHOTOS.map((p) => `<button class="strip-panel" type="button" aria-pressed="false"><img src="${p.src}" alt="${p.alt}" width="1000" height="1500" loading="lazy"><span>${p.says}</span></button>`).join('')
  const panels = [...root.children]
  const open = (p) => panels.forEach((x) => x.setAttribute('aria-pressed', x === p))
  panels.forEach((p) => {
    p.addEventListener('click', () => open(p))
    p.addEventListener('focus', () => p.matches(':focus-visible') && open(p))
    p.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && open(p))
  })
  open(panels[0])
}
