// The one place for dishes, prices and choices. The website and the server both read it,
// so the price a customer sees is always the price they are charged. Prices are in cents.
const one = (id, label, ...choices) => ({ id, label, choices })
const any = (id, label, ...choices) => ({ id, label, choices, many: true })
const c = (id, label, price = 0) => ({ id, label, price })

const size = one('size', 'Size', c('small', 'Small'), c('large', 'Large', 100))
const milk = any('milk', 'Milk', c('alt', 'Alternative milk', 100))
const shot = any('extra', 'Extra', c('shot', 'Extra shot', 50))
const sides = any('sides', 'Add a side',
  c('bacon', 'Bacon', 600), c('avocado', 'Avocado', 600), c('chorizo', 'Chorizo', 600), c('ham', 'Ham', 600),
  c('patty', 'Sausage patty', 600), c('halloumi', 'Halloumi', 700), c('hash', 'Hash brown', 300), c('egg', 'Egg', 300), c('chilli', 'Szechuan chilli oil', 200))

export const FOOD = [
  { title: 'Eggs and breakfast', items: [
    { id: 'calabrese', name: 'Calabrese eggs', price: 2400, desc: 'Two poached eggs over bomba calabrese, with fennel, dill, parmesan and sourdough' },
    { id: 'chilli-eggs', name: 'Chilli scrambled eggs', price: 2300, desc: 'Three eggs, our own Szechuan chilli oil and shaved parmesan on sourdough' },
    { id: 'avo-toast', name: 'Avocado toast', price: 2200, desc: 'Goat’s cheese, basil and pistachio pesto. Add chilli oil for $2', options: [any('add', 'Add', c('chilli', 'Szechuan chilli oil', 200))] },
    { id: 'eggs-toast', name: 'Eggs on toast', price: 1500, desc: 'Two eggs, your way, on sourdough', options: [one('eggs', 'Eggs', c('poached', 'Poached'), c('fried', 'Fried'), c('scrambled', 'Scrambled')), sides] },
    { id: 'steak-eggs', name: 'Steak and eggs', price: 3600, desc: '250g sirloin, two fried eggs, Nepalese-style pea and potato salad, salsa pebre' },
    { id: 'granola', name: 'Super seed and grains granola', price: 2400, desc: 'Yoghurt, fruit in season, berry compote and mint olive oil' },
    { id: 'pancake', name: 'Cornmeal buttermilk pancake', price: 2400, desc: 'Sweet with berries and vanilla mascarpone, or savoury with bacon, butter and maple', options: [one('style', 'Style', c('sweet', 'Sweet'), c('savoury', 'Savoury'))] },
    { id: 'banana-bread', name: 'House-made banana bread', price: 900, desc: 'With a little cinnamon' },
  ] },
  { title: 'Rolls and toasties', items: [
    { id: 'breakfast-roll', name: 'Breakfast roll', price: 1700, desc: 'Bacon, egg, cheese and a hash brown with mayo and smoky BBQ. Add a sausage patty for $6', options: [any('add', 'Add', c('patty', 'Sausage patty', 600))] },
    { id: 'sausage-roll', name: 'Sausage and egg roll', price: 1900, desc: 'Folded cheesy egg, sauerkraut, onion, smoky date and jalapeño mayo. Add a hash brown for $3', options: [any('add', 'Add', c('hash', 'Hash brown', 300))] },
    { id: 'chicken-toastie', name: 'Chicken and mushroom toastie', price: 1900, desc: 'Creamy herbs, cheese and cavolo nero' },
    { id: 'reuben', name: 'Reuben toastie', price: 1900, desc: 'Slow-cooked house pastrami, Swiss, pickles, sauerkraut and Russian dressing' },
    { id: 'carrot-toastie', name: 'Spiced carrot toastie', price: 1800, desc: 'Bomba calabrese, goat’s cheese and cavolo nero' },
    { id: 'ham-toastie', name: 'Ham and cheese toastie', price: 1600, desc: 'Leg ham, three cheeses and dijon' },
  ] },
  { title: 'Salads', items: [
    { id: 'burmese', name: 'Burmese beef salad', price: 2700, desc: 'Sirloin, herbs, pickled cucumber, peanuts, green tea and tamarind dressing' },
    { id: 'chicken-salad', name: 'Poached chicken salad', price: 2500, desc: 'Cos, radicchio, pickles, buttermilk dressing, parmesan and cured yolk' },
  ] },
  { title: 'Sides', items: [
    { id: 'side-halloumi', name: 'Halloumi', price: 700 },
    { id: 'side-6', name: 'Bacon, avocado, chorizo, ham or sausage patty', price: 600, options: [one('side', 'Which one?', c('bacon', 'Bacon'), c('avocado', 'Avocado'), c('chorizo', 'Chorizo'), c('ham', 'Ham'), c('patty', 'Sausage patty'))] },
    { id: 'side-3', name: 'Hash brown or egg', price: 300, options: [one('side', 'Which one?', c('hash', 'Hash brown'), c('egg', 'Egg'))] },
    { id: 'side-chilli', name: 'Szechuan chilli oil', price: 200 },
  ] },
]

export const DRINKS = [
  { title: 'Hot', items: [
    { id: 'coffee', name: 'Coffee', price: 500, show: '5 / 6', desc: 'Cappuccino, latte, flat white, mocha, piccolo, long black', options: [
      one('kind', 'Coffee', c('flat-white', 'Flat white'), c('latte', 'Latte'), c('cappuccino', 'Cappuccino'), c('mocha', 'Mocha'), c('piccolo', 'Piccolo'), c('long-black', 'Long black')), size, milk, shot] },
    { id: 'batch', name: 'Batch brew', price: 600, show: '6 / 7', options: [size] },
    { id: 'matcha', name: 'Matcha', price: 600, show: '6 / 7', options: [size, milk] },
    { id: 'chai', name: 'Sticky chai', price: 700, options: [milk] },
    { id: 'tea', name: 'Tea', price: 500, desc: 'English breakfast, earl grey, jasmine green, osmanthus, digestive, lemongrass and ginger', options: [
      one('kind', 'Tea', c('english', 'English breakfast'), c('earl', 'Earl grey'), c('jasmine', 'Jasmine green'), c('osmanthus', 'Osmanthus'), c('digestive', 'Digestive'), c('heal', 'Lemongrass and ginger'))] },
  ], extras: [{ name: 'Alternative milk', price: 100 }, { name: 'Extra shot', price: 50 }] },
  { title: 'Cold', items: [
    { id: 'mont-blanc', name: 'Mont Blanc', price: 900, desc: 'Cold coffee under a thick cream top' },
    { id: 'cold-brew', name: 'Cold brew', price: 800 },
    { id: 'iced', name: 'Iced coffee or iced chocolate', price: 700, options: [one('kind', 'Which one?', c('latte', 'Iced latte'), c('black', 'Iced long black'), c('mocha', 'Iced mocha'), c('choc', 'Iced chocolate')), milk] },
    { id: 'iced-matcha', name: 'Iced matcha', price: 800, options: [milk] },
    { id: 'iced-tea', name: 'House-made seasonal iced tea', price: 800 },
    { id: 'soda', name: 'House-made soda', price: 800 },
    { id: 'juice', name: 'Freshly squeezed juice', price: 850 },
    { id: 'milkshake', name: 'Milkshake', price: 900 },
    { id: 'smoothie', name: 'Smoothie', price: 1200, desc: 'Banana or green', options: [one('kind', 'Which one?', c('banana', 'Banana'), c('green', 'Green'))] },
  ] },
]

export const ITEMS = new Map([...FOOD, ...DRINKS].flatMap((g) => g.items).map((i) => [i.id, i]))
/** 2400 -> "24", 850 -> "8.50" */
export const dollars = (n) => (n % 100 ? (n / 100).toFixed(2) : String(n / 100))
