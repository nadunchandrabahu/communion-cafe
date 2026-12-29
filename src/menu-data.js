// Pictures and blurbs for the plates on the home page. Dishes and prices live in shared/catalog.js.
import { ITEMS, dollars } from '../shared/catalog.js'
import pancake from './tex/pancake.webp'
import burmese from './tex/burmese.webp'
import avo from './tex/avo.webp'
import poached from './tex/poached.webp'
import latte from './tex/latte.webp'
import calabrese from './img/calabrese.webp'
import montblanc from './img/montblanc.webp'
import tPancake from './thumb/pancake.webp'
import tBurmese from './thumb/burmese.webp'
import tAvo from './thumb/avo.webp'
import tPoached from './thumb/poached.webp'
import tLatte from './thumb/latte.webp'
import tCalabrese from './thumb/calabrese.webp'
import tMontblanc from './thumb/montblanc.webp'
export { FOOD, DRINKS, dollars } from '../shared/catalog.js'

export const PICS = { calabrese, 'avo-toast': avo, pancake, burmese, 'chicken-salad': poached, coffee: latte, 'mont-blanc': montblanc }

/** Small versions for lists. */
export const THUMBS = { calabrese: tCalabrese, 'avo-toast': tAvo, pancake: tPancake, burmese: tBurmese, 'chicken-salad': tPoached, coffee: tLatte, 'mont-blanc': tMontblanc }

const dish = (id, name, text) => ({ name, text, pic: PICS[id], price: dollars(ITEMS.get(id).price) })
/** The plates on the home page, in order. */
export const TABLE = [
  dish('pancake', 'Sweet cornmeal pancake', 'Golden buttermilk pancake with berry compote and vanilla mascarpone. There is a savoury one too, with bacon and maple.'),
  dish('burmese', 'Burmese beef salad', 'Thin slices of sirloin, herbs, pickled cucumber and crushed peanuts in a green tea and tamarind dressing.'),
  dish('coffee', 'Flat white', 'Or a latte, cappuccino, mocha, piccolo or long black. A large is one dollar more.'),
  dish('avo-toast', 'Avocado toast', 'Smashed avo on sourdough with goat’s cheese and a basil and pistachio pesto. Szechuan chilli oil is worth the extra $2.'),
  dish('chicken-salad', 'Poached chicken salad', 'Cos, radicchio and pickled vegetables under a snowfall of parmesan, crunchy crumbs and cured egg yolk.'),
]
