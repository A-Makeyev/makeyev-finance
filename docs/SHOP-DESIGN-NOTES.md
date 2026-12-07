# Shop design notes

Research date: 2026-12-05. Every note below comes from the HTML or CSS the site
actually served that day (fetched with curl and a desktop browser user agent),
not from memory. Values are the site's own tokens; where a site did not expose a
value, the field says so instead of guessing.

## Reference shops

### Redbubble

Source: https://www.redbubble.com

- Page background: white (`--ds-color-background-app: var(--ds-color-white)`).
- Card / tile: white surface with `--ds-color-neutral-50: #F9F9FB` for alt
  blocks.
- Borders: `--ds-color-border: var(--ds-color-neutral-200)` where
  `--ds-color-neutral-200: #D6DADF`. Hairline weight, not a dark field outline.
- Accent: `--ds-color-brand: #E41421` (a strong red), with blue
  `--ds-color-expressive-blue-500: #0066FF` used as a secondary expressive hue.
- Sale price: not identifiable from the server-rendered tokens (price styling is
  component-scoped and was not in the first HTML payload).
- Button style: solid fill with high-contrast label, driven by the same design
  system variables; no gradient or bevel is used.
- Rating stars: not present in the fetched markup. The design system does carry
  an amber ramp, `--ds-color-expressive-yellow-500: #FFD54D`, which is the
  obvious star colour if ratings are added.

### Threadless

Source: https://www.threadless.com

- Page background: light; body text `--g-body: #444` and `--g-band: #fafafa`
  are the neutral pair the theme uses for page bands.
- Card / tile: surfaces are theme-driven (`--shop-secondary`,
  `--shop-tertiary`); the primary text colour is `--shop-primary` through
  `--color-text`.
- Borders: `--color-border` is `color-mix(in srgb, var(--shop-primary) ...)`, a
  low-opacity ink line rather than a fixed grey.
- Accent: `--color-accent: var(--shop-accent)`; the palette is per-shop, so a
  single fixed accent is not published.
- Sale price: `--sale { color: var(--color-feature, #e53e3e) }`, with the
  original price at `--compare { color: var(--color-text-light, #999) }` and a
  struck original (`sale s`).
- Button style: solid controls; the primary hover border is `#2a9a3a`
  (a green confirmation edge).
- Rating stars: not exposed in this stylesheet.

### Bonobos

Source: https://www.bonobos.com

- Page background: scheme-driven with a warm off-white default,
  `--color-background: rgb(253 250 245 / 1.0)`, plus plain white for product
  panels. Hero blocks reuse the same value set (`rgb(225 237 245)`,
  `rgb(245 238 227)`).
- Card / tile: white or the scheme background, with a very light image well;
  no dark tile.
- Borders: `--color-border-rgb: 223 223 223` and `230 230 230` for the light
  hairline, with `0 0 0` reserved for emphasis.
- Accent: the scheme foreground is near-black (`rgb(22 23 20)`); the stronger
  accents are only inside individual campaign schemes, not global.
- Sale price: not identifiable in the fetched tokens.
- Button style: solid scheme background with `--color-primary-button-text` for
  contrast; the default pairs near-black text on the warm surface.
- Rating stars: not present in the fetched home page markup.

### Everlane

Source: https://www.everlane.com

- Page background: `--color-background: 243,243,243` (light grey) with white
  product tiles; a near-black `18,18,18` scheme exists for dark sections.
- Card / tile: white (`255,255,255`) on the grey page.
- Borders: hairline; badges use `border: 1px solid transparent` and the base
  stylesheet keeps edges at 1px.
- Accent: the scheme accent is `51,79,180` (a deep blue), used for selected
  scheme blocks rather than every control.
- Sale price: not identifiable from the token dump; Everlane marks reductions
  with the same near-black ink as normal price text in the fetch.
- Button style: solid near-black `18,18,18` with `--color-button-text` set to
  the contrasting scheme colour.
- Rating stars: no star tokens in the fetched CSS.

### Cotton Bureau

Source: https://cottonbureau.com

- Page background: white. The served CSS sets `body { padding: 0 20px 20px }`
  and table rows to `background: #fff`.
- Card / tile: white content rows with `border-bottom: 1px solid #eaedf0`.
- Borders: `#eaedf0`, a cool hairline (visible in the `nylon` bundle).
- Accent: no global brand colour in the utilities bundle; status messages carry
  their own borders (`#99e2db`, `#d4d2fe`, `#fadd9e`), so colour is contextual.
- Sale price: not exposed as a reusable token.
- Button style: flat, solid, square-ish controls; no shadow-heavy treatment in
  the shared bundle.
- Rating stars: not present in the fetched pages.

### Uniqlo

Source: https://www.uniqlo.com/us/en/

- The site blocks stylesheet fetches (HTTP 403 to a scripted request), so only
  the rendered text was readable. Colours could not be verified and are not
  recorded here.
- Product order observed in the text: the reduced price is shown first
  (`$29.90`) followed by the original (`$34.90`) with the same pair repeated
  across promotions. That supports "sale first, old price next to it", but no
  colour claim is made.

## What the references agree on

- A light, low-saturation page around white-ish product tiles. None of the
  stores put a near-black card on a light page.
- Edge weight is a hairline (roughly 1px at 10-15% ink), not a 1px dark grey
  field outline.
- Sale treatment is a red-family price with the original muted and struck, and
  the reduced price carries the emphasis.
- Primary actions are solid and high-contrast; decorative shadows and gradients
  are not part of the button language.
- Amber is the star/rating hue where ratings exist (Redbubble's yellow ramp is
  the clearest published example).

## Shop palette (shop-scoped)

Applied only inside `.shop-scope` (shop pages and the bag drawer), so the
calculator, articles and the rest of the site keep their existing roles. The
product tile stays light in both themes because the shop photos are transparent
PNG; a black shirt would disappear into a dark tile.

| Role | Light | Dark | Where it is used |
| --- | --- | --- | --- |
| Page | `#fafaf9` | `#0e0e10` | `.shop-scope --surface-page` |
| Card | `#ffffff` | `#17171a` | `.shop-scope --surface-card` |
| Soft panel | `#f1f1ef` | `#222226` | `.shop-scope --surface-soft` |
| Product tile | `#f0f0ee` | `#ececea` | `.shop-tile-surface` (flat) |
| Hairline | `#e4e4e1` | `#2c2c31` | `border-line-soft`, `--line-soft` |
| Strong line | `#cfcfca` | `#3f3f46` | `border-line-strong` |
| Ink | `#111111` | `#f4f4f2` | `--ink`, text and active chips |
| Muted | `#6b6b66` | `#a1a1a8` | `--ink-muted`, meta lines |
| Input background | `#ffffff` | `#1f1f23` | `--shop-input` |
| Input border | `#d4d4cf` | `#34343a` | `--shop-input-line` |
| Primary button | bg `#111111`, text `#ffffff` | bg `#f4f4f2`, text `#0e0e10` | `--shop-button`, `--shop-button-ink` |
| Accent | `#0f766e` | `#5eead4` | `--shop-accent` (badges, totals) |
| Sale red | `#b42318` | `#fca5a5` | `--shop-sale` (sale prices) |
| Star amber | `#b45309` | `#fbbf24` | `--shop-star` (ratings) |

Why these: the page is a warm near-white rather than a blue-grey, so it does
not fight the black, olive and grey shirts, and the storefront reads calm and
flat instead of tinted. White cards match the reference shops (Everlane uses
white tiles on a grey page, Redbubble and Bonobos use white product panels). In
dark mode the page, cards and controls stay in the same dark family but sit far
enough apart that a card reads as a card rather than a hole in the page. The
tile is a single flat value with no gradient, blur or inset glow. The accent is
a deep teal that belongs to the finance subject without becoming a second sale
colour. The sale red and star amber stay separate hues so a discount does not
read as a rating.

## Contrast check (WCAG 2.1)

Computed from the final hex values with the standard relative-luminance
formula. Text targets AA 4.5:1; the star is a non-text UI icon, so its 3:1
graphics threshold applies.

| Pair | Ratio | Result |
| --- | --- | --- |
| Light ink `#111111` on page `#fafaf9` | 18.08 | AAA |
| Light ink on card `#ffffff` | 18.88 | AAA |
| Light ink on tile `#f0f0ee` | 16.55 | AAA |
| Light muted `#6b6b66` on page | 5.13 | AA |
| Light muted on card | 5.36 | AA |
| Light muted on soft panel `#f1f1ef` | 4.74 | AA |
| Light accent `#0f766e` on page | 5.24 | AA |
| Light accent on card | 5.47 | AA |
| Light sale `#b42318` on page | 6.29 | AA |
| Light star `#b45309` on tile `#f0f0ee` | 4.40 | non-text, passes 3:1 |
| Light page text on accent badge | 5.24 | AA |
| Light page text on sale badge | 6.29 | AA |
| Light button text `#ffffff` on `#111111` | 18.88 | AAA |
| Dark ink `#f4f4f2` on page `#0e0e10` | 17.51 | AAA |
| Dark ink on card `#17171a` | 16.24 | AAA |
| Dark muted `#a1a1a8` on page | 7.51 | AAA |
| Dark muted on card | 6.97 | AA |
| Dark muted on soft panel `#222226` | 6.17 | AA |
| Dark accent `#5eead4` on page | 13.04 | AAA |
| Dark sale `#fca5a5` on page | 10.16 | AAA |
| Dark star `#fbbf24` on page | 11.55 | AAA |
| Dark page text on accent badge | 13.04 | AAA |
| Dark page text on sale badge | 10.16 | AAA |
| Dark button text `#0e0e10` on `#f4f4f2` | 17.51 | AAA |

Decorative hairlines and the resting input border sit below the 3:1 non-text
threshold by design: `#e4e4e1` on `#fafaf9` is 1.22:1, `#d4d4cf` on `#ffffff`
is 1.49:1, and their dark counterparts are 1.39:1 and 1.33:1. Fields are
identified by their icon, placeholder and a 2px ink focus ring (18.08:1), and
the filter chips carry text labels. Raising the resting input outline to 3:1
would mean changing the specified border tokens, so it is recorded here as an
open decision rather than silently altered.

## What changed in the flat storefront pass

- Removed the blue-grey page tint, the navy dark surface, the animated
  `shop-bg-drift` background, the radial and linear dark gradients, and the
  translucent glass tile with its blur and inset glow.
- Product tiles, the bag thumbnails and the filter surfaces are now flat
  values. The tile stays light in both themes.
- Cards rest on a 1px hairline with a 16px radius and no shadow; hover and
  keyboard focus lift them 2px with a soft token-driven shadow.
- The hero is a two-column panel: copy beside the shirt on desktop, stacked on
  phones. The nine-layer text outline is gone, and the CTA is a solid ink/page
  button with a 12px radius.
- The filter panel became a borderless toolbar: search and sort share a row,
  44px controls, 10px radii, and chips that scroll horizontally on phones.
  The result count, search label and keyboard behaviour are unchanged.
- Removed the "view product" text link; the whole card was already one link,
  so the hover lift is now the affordance.

## What was not changed

- The footer, the Indexes and Markets strips, and hero image overlays remain
  deliberately dark in both themes and are outside `.shop-scope`.
- Rating and sale UI are data-driven: cards and the product page render stars
  only when published reviews exist in `shop_reviews`, and a struck-through
  price only when `shop_products` has a live `salePriceAgorot`. They are hidden
  (rather than showing a fake zero) until a real review or sale is recorded.
