// Opening hours in minutes after midnight, Sydney time. 0 = Sunday.
const WEEKDAY = [360, 870], WEEKEND = [420, 840]
const WEEK = [WEEKEND, WEEKDAY, WEEKDAY, WEEKDAY, WEEKDAY, WEEKDAY, WEEKEND]
// One-off days: [open, close] or null for closed.
const SPECIAL = {
  '2026-12-29': [420, 780], '2026-12-30': [420, 780], '2026-12-31': [420, 780], '2027-01-01': null,
}
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const clock = (m) => {
  const h = Math.floor(m / 60), mm = m % 60
  return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`
}

function sydney(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map((x) => [x.type, x.value]))
  const key = `${p.year}-${p.month}-${p.day}`
  return { key, day: new Date(key + 'T12:00:00Z').getUTCDay(), min: +p.hour * 60 + +p.minute }
}
const hoursOn = ({ key, day }) => (key in SPECIAL ? SPECIAL[key] : WEEK[day])

export function status(now = new Date()) {
  const t = sydney(now), h = hoursOn(t)
  if (h && t.min >= h[0] && t.min < h[1]) return { open: true, today: t, text: `Open now until ${clock(h[1])}` }
  if (h && t.min < h[0]) return { open: false, today: t, text: `Opens today at ${clock(h[0])}` }
  for (let i = 1; i < 8; i++) {
    const d = sydney(new Date(now.getTime() + i * 864e5)), n = hoursOn(d)
    if (n) return { open: false, today: t, text: `Closed. Opens ${i === 1 ? 'tomorrow' : DAYS[d.day]} at ${clock(n[0])}` }
  }
}
/** The coming seven days, keyed by weekday, with any one-off hours applied. */
export function comingWeek(now = new Date()) {
  const out = {}
  for (let i = 0; i < 7; i++) {
    const d = sydney(new Date(now.getTime() + i * 864e5))
    out[d.day] = { hours: hoursOn(d), special: d.key in SPECIAL, today: i === 0 }
  }
  return out
}

// NSW public holidays, which carry a 15% surcharge. Check these against nsw.gov.au each year.
const PUBLIC_HOLIDAYS = new Set([
  '2027-01-01', '2027-01-26', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-25',
  '2027-06-14', '2027-10-04', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28',
])
export function dayRate(now = new Date()) {
  const t = sydney(now)
  if (PUBLIC_HOLIDAYS.has(t.key)) return { rate: 0.15, label: 'Public holiday surcharge (15%)' }
  if (t.day === 0) return { rate: 0.1, label: 'Sunday surcharge (10%)' }
  return { rate: 0, label: '' }
}
export const dateKey = (now = new Date()) => sydney(now).key
