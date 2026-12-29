# Communion Cafe website concept

Open `dist/index.html` in a browser to view it. This pitch copy includes a demo of ordering (no money is taken) and works without a server. Open the staff screen by adding `#/kitchen` to the address in the same browser.

The `dist` copy can never take real payments. The live site needs the ordering server below.

## Editing
- `npm install`, then `npm run dev` to work on it (the local staff code is in `.dev.vars`) and `npm run build` to update `dist`.
- Dishes, prices and choices: `shared/catalog.js`
- Opening hours and public holidays: `shared/hours.js`
- Number of tables and card surcharge: `shared/pricing.js`
- Animation timing: `src/motion.js` (and the two matching curves at the top of `src/style.css`)
- Page text: `index.html`
- Effects, one file each: `src/coffee.js` (stirring the hero coffees), `src/plates.js` (swipeable plates), `src/pour.js` (liquid edges, page change, opening), `src/strip.js` (team photos), `src/dock.js` (navigation), `src/motion.js` (steam lettering), `src/order.js` (the plate that flies to your order)
- If you replace the hero photo, update the cup positions at the top of `src/coffee.js`

## Where things came from
- Wordmark: traced from the cafe's Instagram profile picture.
- Photos: the cafe's Google Business Profile. Originals are in `_source-photos`. Some may have been taken by customers, so get the owner's OK before publishing.
- Prices: the printed menu on the Google profile.
- "The name comes from our faith": adapted from the owner's Instagram video. The verse is from the World English Bible, which is public domain.

- Animations: several are adapted from Kexsio components (paid library, rebuilt for this site). Their original source stays out of Git in `_kexsio`.

## Going live with ordering
How it works: a customer scans the code on their table, orders and pays on Stripe's page. Stripe then sends the server a signed message. Only then does the order appear at `/#/kitchen`.

1. The cafe opens its own Stripe account, so the money goes straight to them.
2. Create a Cloudflare account and sign in with `npx cf auth login`.
3. In `cloudflare.config.ts`, set `TAKE_REAL_PAYMENTS` to `true`. Begin with Stripe's test keys.
4. In Stripe, add a webhook to `https://YOUR-SITE/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
5. Put `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and a long `KITCHEN_CODE` in a file named `.env.production.secrets` (git ignores it), then run `npm run deploy -- --secrets-file .env.production.secrets`.
6. Place a test order, then swap in the live keys and deploy again.
7. Run `npm run table-cards -- https://YOUR-SITE` and print the QR cards.

Run `npm test` after any change to ordering. Refunds are done in the Stripe dashboard.

## Demo on Netlify
https://communion-cafe-demo.netlify.app is the full demo, hidden from search engines. Orders are shared between devices, never take money, and are deleted after three hours. The staff screen is at `/#/kitchen` and has no code, so anyone with the link can see it.

Once the repo is connected in Netlify, every push to `main` updates it. To publish by hand: `npm run build:netlify`, then `npx netlify-cli deploy --prod --no-build --dir dist-netlify`. Use `--alias preview` in place of `--prod` to try changes first.

Only `netlify.toml` and `netlify/` belong to Netlify. The Cloudflare site ignores them, so delete both once it is live.
