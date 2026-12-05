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

## Proposed shop palette (shop-scoped)

Applied only inside `.shop-scope` (shop pages and the bag drawer), so the
calculator, articles and the rest of the site keep their existing roles. The
product tile stays light in both themes because the shop photos are transparent
PNG.

| Role | Light | Dark | Where it is used |
| --- | --- | --- | --- |
| Page | `#f7f5f1` | `#141210` | `.shop-scope --surface-page` |
| Card | `#ffffff` | `#1c1917` | `.shop-scope --surface-card` |
| Soft panel | `#f1ede6` | `#221e1b` | `.shop-scope --surface-soft` |
| Product tile | `#fcfbf9` to `#f0ece4` | `#f4f0e8` to `#e6e0d5` | `.shop-tile-surface` gradient |
| Hairline | `rgba(28, 25, 20, 0.14)` | `rgba(235, 231, 224, 0.16)` | `border-line`, `--line-soft` |
| Strong line | `rgba(28, 25, 20, 0.28)` | `rgba(235, 231, 224, 0.3)` | `border-line-strong` |
| Accent | `#2f5d50` | `#7cc0ab` | `--shop-accent` (badges, selected states later) |
| Sale red | `#b3261e` | `#ff8f85` | `--shop-sale` (Phase 1 prices) |
| Star amber | `#a87400` | `#f0c14b` | `--shop-star` (Phase 2 ratings) |

Why these: the page is a warm neutral between Bonobos' `253 250 245` and
Everlane's `243 243 243`, rather than the old cool aliceblue, because the shop
photos are warm-toned shirts. The hairline matches the reference weight
(Threadless mixes its ink down, Cotton Bureau uses `#eaedf0`). The accent is a
deep green that belongs to the finance subject without becoming a second sale
colour. The sale red and star amber are deliberately separate hues so a
discount does not read as a rating.

## Contrast check (WCAG 2.1)

Computed from the final hex values with the standard relative-luminance
formula. Text targets AA 4.5:1; the star is a non-text UI icon, so its 3:1
graphics threshold applies.

| Pair | Ratio | Result |
| --- | --- | --- |
| Light ink `#0f0f0f` on page `#f7f5f1` | 17.60 | AAA |
| Light muted `#646464` on page | 5.43 | AA |
| Light muted on soft panel `#f1ede6` | 5.07 | AA |
| Light muted on card `#ffffff` | 5.92 | AA |
| Light accent on page | 6.88 | AA |
| Light sale on page | 6.00 | AA |
| Light star `#a87400` on tile `#faf7f2` | 3.81 | passes 3:1 graphics |
| Light ink on tile bottom `#f0ece4` | 16.27 | AAA |
| Dark ink `#e9f1ef` on page `#141210` | 16.28 | AAA |
| Dark muted `#a3b3b1` on page | 8.58 | AAA |
| Dark muted on card `#1c1917` | 8.03 | AAA |
| Dark accent `#7cc0ab` on page | 8.89 | AAA |
| Dark sale `#ff8f85` on page | 8.47 | AAA |
| Dark star `#f0c14b` on page | 11.07 | AAA |

## What was not changed

- The footer, the Indexes and Markets strips, and hero image overlays remain
  deliberately dark in both themes and are outside `.shop-scope`.
- No chart or rating UI was added in this pass. Sale and star tokens exist for
  Phases 1 and 2, and no product shows a discount or rating until those phases
  ship.
