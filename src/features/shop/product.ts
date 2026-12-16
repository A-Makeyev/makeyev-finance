import type { ShopRatingSummary } from './reviews'

/**
 * The merch catalogue.
 *
 * A product is a design of the same shirt, so every design shares the size
 * range, the price and the per-size stock: the blank is what is stocked, and
 * the print is what varies. Adding a design is one entry here plus its photos
 * in `public/merch/shirt-collection/`; it never becomes another checkout flow.
 *
 * The price is deliberately NOT part of this module: it is read from the
 * server environment by `src/server/shop/config.ts`, because a price in client
 * data would also be a price the client could edit. Display names are the
 * printed phrase, so they are not translated; the surrounding shop copy is.
 */

export const SHOP_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const

export type ShopSize = (typeof SHOP_SIZES)[number]

/**
 * Flat measurements in centimetres for the one blank every design is printed
 * on: chest width (armpit to armpit) and body length (collar to hem).
 *
 * A standard cotton-tee chart, NOT yet checked against a real shirt. Confirm it
 * against the supplier's blank before taking real money, the same as the price
 * and the starting stock. The product page shows these values and the stated
 * tolerance, so a wrong chart is a returns problem, not a cosmetic one.
 */
export const SHOP_SIZE_MEASUREMENTS: Record<ShopSize, { chest: number; length: number }> = {
  S: { chest: 46, length: 70 },
  M: { chest: 51, length: 72 },
  L: { chest: 56, length: 74 },
  XL: { chest: 61, length: 76 },
  XXL: { chest: 66, length: 78 },
}

/** The production tolerance stated next to the chart, in centimetres. */
export const SHOP_SIZE_TOLERANCE_CM = 2

/** A single order line is capped so a mistyped quantity cannot become a huge charge. */
export const MAX_SHOP_QUANTITY = 5

/** The cart is capped so one request cannot reserve an unreasonable amount. */
export const MAX_CART_LINES = 20
export const MAX_CART_QUANTITY = 100

/** A single admin restock is capped so a typo cannot invent a huge inventory. */
export const MAX_RESTOCK_QUANTITY = 500

/**
 * At or below this many units a size is flagged as low stock in the admin
 * panel. It lives here rather than with the server catalogue because the stock
 * panel is a client component, and a client import must not pull in a server
 * module. The catalogue record reads the same constant.
 */
export const LOW_STOCK_THRESHOLD = 3

/**
 * The sizes at or below the low-stock threshold, in SHOP_SIZES order.
 *
 * A size with no count at all is included: an unknown count is a restock
 * problem, and hiding it would be worse than flagging it. Zero is included for
 * the same reason; the panel labels it sold out rather than low.
 */
export function lowStockSizes(
  stock: Record<ShopSize, number>,
  threshold: number = LOW_STOCK_THRESHOLD,
): ShopSize[] {
  return SHOP_SIZES.filter((size) => {
    const available = stock[size]
    return !Number.isFinite(available) || available <= threshold
  })
}

/**
 * Badges are assigned by the shop itself, never typed by an admin: the
 * bestseller is the design that sold the most, the most-loved is the best
 * rated, and the newest designs are tagged from their creation date.
 */
export type ShopBadge = 'bestseller' | 'most-loved' | 'new'

export const SHOP_BADGES: readonly ShopBadge[] = ['bestseller', 'most-loved', 'new']

export function isShopBadge(value: unknown): value is ShopBadge {
  return typeof value === 'string' && (SHOP_BADGES as readonly string[]).includes(value)
}

/** The shirt colours the buyer can filter by. */
export const SHOP_COLOURS = [
  'black',
  'charcoal',
  'cream',
  'green',
  'navy',
  'burgundy',
] as const

export type ShopColour = (typeof SHOP_COLOURS)[number]

export function isShopColour(value: unknown): value is ShopColour {
  return typeof value === 'string' && (SHOP_COLOURS as readonly string[]).includes(value)
}

/** A custom shirt colour, stored as a plain `#rrggbb` hex. */
export function isShopColourHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

/**
 * Swatch colours for the filter chips and card meta. Approximations of the
 * photographed blanks, not a source of truth: the photo is what the buyer
 * receives. Kept here so the catalogue and the product page agree.
 */
export const SHOP_COLOUR_SWATCH: Record<ShopColour, string> = {
  black: '#1c1c1c',
  charcoal: '#4a4a45',
  cream: '#e8dcc4',
  green: '#5b6b3f',
  navy: '#33455c',
  burgundy: '#5c1e2b',
}

/**
 * The built-in print series. They have their own landing pages and translated
 * names; an admin can also invent a series, which is just a free-text label on
 * the product, so the catalogue is never limited to this list.
 */
export const SHOP_THEMES = [
  'bulls-bears',
  'bagholders',
  'wojak-pepe',
  'trader-life',
  'slogans',
] as const

export type BuiltInShopTheme = (typeof SHOP_THEMES)[number]

/** A print series is a plain label, not a fixed enum, so admins can add one. */
export type ShopTheme = string

/** Long enough for a series name, short enough for a filter chip and URL. */
export const MAX_SHOP_THEME_LENGTH = 40

/** Characters that would break a URL, a query parameter or the markup. */
const SHOP_THEME_INVALID = /[<>&?#/\\%]/

/**
 * A series label as an admin may type it: 2 to 40 characters, no surrounding
 * whitespace and nothing that would break a URL. Existing built-in ids pass,
 * and so does a Hebrew name such as "קריפטו".
 */
export function isShopTheme(value: unknown): value is ShopTheme {
  if (typeof value !== 'string') return false
  if (value !== value.trim()) return false
  if (value.length < 2 || value.length > MAX_SHOP_THEME_LENGTH) return false
  if (SHOP_THEME_INVALID.test(value)) return false
  return ![...value].some((char) => {
    const code = char.charCodeAt(0)
    return code < 0x20 || code === 0x7f
  })
}

/** True only for the five seeded series that have their own landing page. */
export function isBuiltInShopTheme(value: unknown): value is BuiltInShopTheme {
  return typeof value === 'string' && (SHOP_THEMES as readonly string[]).includes(value)
}

/**
 * The label to show when a series has no translation: "my-series" becomes
 * "My Series", and a custom name the admin typed (Hebrew included) stays as
 * typed. Built-in ids are translated at the call site, so they never reach it.
 */
export function shopThemeName(theme: string): string {
  return theme
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|\s)(\S)/g, (_match, space: string, first: string) =>
      `${space}${first.toLocaleUpperCase()}`,
    )
}

/**
 * Every series a buyer can filter by: the built-in ones always (their landing
 * pages exist regardless of stock), then any custom series present in the
 * catalogue, in catalogue order.
 */
export function shopThemeOptions(
  designs: readonly Pick<ShopDesign, 'theme'>[],
): ShopTheme[] {
  const seen = new Set<ShopTheme>(SHOP_THEMES)
  for (const design of designs) seen.add(design.theme)
  return [...seen]
}

/**
 * Every slide is normalized to a square transparent canvas with the shirt
 * trimmed to its artwork and centered. The cards, gallery and bag crop or fit
 * that square, so one shirt never renders smaller than another.
 */
export const SHOP_IMAGE_WIDTH = 1200
export const SHOP_IMAGE_HEIGHT = 1200

/**
 * The most photos one design can carry. Enough for front, back and a detail
 * shot, and small enough that the admin form stays a single gallery rather
 * than a media library.
 */
export const MAX_PRODUCT_PHOTOS = 5

/**
 * The design's photos in viewing order. The first photo is the catalogue card
 * image and the hero's opening shot; the rest are detail shots the buyer can
 * flip through.
 */
export type ShopGallery = readonly [string, ...string[]]

export interface ShopDesign {
  /** Stable id used by the order API and stored with every order line. */
  slug: string
  /**
   * The printed phrase. It is the same in every locale because that is what
   * appears on the shirt; the surrounding shop copy is translated.
   */
  name: string
  gallery: ShopGallery
  /** Shirt colour, used by the catalogue filter. */
  colour: ShopColour
  /**
   * Optional exact swatch the admin picked for this design. When absent the
   * preset swatch for `colour` is shown, so older rows keep working.
   */
  colourHex?: string | null
  /** Print series, used by the catalogue filter. */
  theme: ShopTheme
  badge?: ShopBadge
  /** ISO creation time, used to tag the newest designs. */
  createdAt?: string
  /** Promoted in the shop hero. Exactly one design should carry it. */
  featured?: boolean
  /**
   * Optional copy stored with an admin-created product. The built-in designs
   * read their copy from i18n; a database product may not have a translation
   * key yet, so its own sentence travels with the record.
   */
  description?: { he: string; en: string }
  /**
   * Display-only price resolved by the server catalogue from the product's own
   * price fields and the env fallback. The browser shows it; the order endpoint
   * recomputes every charge from the catalogue, so this value is never trusted.
   */
  unitPrice?: number
  /** The struck-through base price while a sale is active. */
  compareAtPrice?: number | null
  /** Whole percent off while a sale is active. */
  percentOff?: number | null
  /** Published buyer rating aggregate, attached by the server catalogue. */
  rating?: ShopRatingSummary
  /** Paid units sold all time, attached by the server catalogue. */
  salesCount?: number
  /** Paid units sold in the last RECENT_SALES_DAYS days. */
  recentSalesCount?: number
}

/** How recent a sale must be to count as recent demand in the shop. */
export const RECENT_SALES_DAYS = 30

const gallery = (slug: string): ShopGallery => [
  `/merch/shirt-collection/${slug}-back.png`,
  `/merch/shirt-collection/${slug}-front.png`,
]

export const SHOP_DESIGNS: readonly ShopDesign[] = [
  {
    slug: 'are-you-gonna-short-that',
    name: 'Are You Gonna Short That',
    gallery: gallery('are-you-gonna-short-that'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'bear-annihilator',
    name: 'Bear Annihilator',
    gallery: gallery('bear-annihilator'),
    colour: 'green',
    theme: 'bulls-bears',
  },
  {
    slug: 'bear-extinction',
    name: 'Bear Extinction',
    gallery: gallery('bear-extinction'),
    colour: 'black',
    theme: 'bulls-bears',
  },
  {
    slug: 'bear-inside',
    name: 'Bear Inside',
    gallery: gallery('bear-inside'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'bets',
    name: 'Bets',
    gallery: gallery('bets'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'bidens-market',
    name: 'Biden\'s Market',
    gallery: gallery('bidens-market'),
    colour: 'burgundy',
    theme: 'slogans',
  },
  {
    slug: 'bought-sold',
    name: 'Bought / Sold',
    gallery: gallery('bought-sold'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'bought-the-dip',
    name: 'Bought the Dip',
    gallery: gallery('bought-the-dip'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'buffett-quote',
    name: 'Buffett Quote',
    gallery: gallery('buffett-quote'),
    colour: 'charcoal',
    theme: 'slogans',
  },
  {
    slug: 'bull-and-bear',
    name: 'Bull and Bear',
    gallery: gallery('bull-and-bear'),
    colour: 'black',
    theme: 'bulls-bears',
  },
  {
    slug: 'bull-liquidator',
    name: 'Bull Liquidator',
    gallery: gallery('bull-liquidator'),
    colour: 'navy',
    theme: 'bulls-bears',
  },
  {
    slug: 'bull-vs-bear',
    name: 'Bull vs Bear',
    gallery: gallery('bull-vs-bear'),
    colour: 'black',
    theme: 'bulls-bears',
  },
  {
    slug: 'bulls',
    name: 'Bulls',
    gallery: gallery('bulls'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'buy-high-sell-low',
    name: 'Buy High, Sell Low',
    gallery: gallery('buy-high-sell-low'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'buy-low-sell-lower',
    name: 'Buy Low, Sell Lower',
    gallery: gallery('buy-low-sell-lower'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'buy-the-dip',
    name: 'Buy the Dip',
    gallery: gallery('buy-the-dip'),
    colour: 'black',
    theme: 'bagholders',
  },
  {
    slug: 'community-member',
    name: 'Community Member',
    gallery: gallery('community-member'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'daddy-jensen',
    name: 'Daddy Jensen',
    gallery: gallery('daddy-jensen'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'dead-bear-bounce',
    name: 'Dead Bear Bounce',
    gallery: gallery('dead-bear-bounce'),
    colour: 'green',
    theme: 'bulls-bears',
  },
  {
    slug: 'diamond-hands',
    name: 'Diamond Hands',
    gallery: gallery('diamond-hands'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'do-nothing',
    name: 'Do Nothing',
    gallery: gallery('do-nothing'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'extreme-fear',
    name: 'Extreme Fear',
    gallery: gallery('extreme-fear'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'fafo',
    name: 'FAFO',
    gallery: gallery('fafo'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'fries-bag',
    name: 'Fries in the Bag',
    gallery: gallery('fries-bag'),
    colour: 'burgundy',
    theme: 'bagholders',
  },
  {
    slug: 'fuck-your-portfolio',
    name: 'Fuck Your Portfolio',
    gallery: gallery('fuck-your-portfolio'),
    colour: 'charcoal',
    theme: 'slogans',
    featured: true,
  },
  {
    slug: 'green-candle',
    name: 'Green Candle',
    gallery: gallery('green-candle'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'healthy-pullback',
    name: 'Healthy Pullback',
    gallery: gallery('healthy-pullback'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'how-is-trading',
    name: 'How Is Trading Going?',
    gallery: gallery('how-is-trading'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'how-it-started',
    name: 'How It Started',
    gallery: gallery('how-it-started'),
    colour: 'charcoal',
    theme: 'slogans',
  },
  {
    slug: 'i-thought-stonks-only-go-up',
    name: 'I Thought Stonks Only Go Up',
    gallery: gallery('i-thought-stonks-only-go-up'),
    colour: 'green',
    theme: 'wojak-pepe',
  },
  {
    slug: 'inverse-cramer',
    name: 'Inverse Cramer',
    gallery: gallery('inverse-cramer'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'investing-is-easy',
    name: 'Investing Is Easy',
    gallery: gallery('investing-is-easy'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'its-fucking-over',
    name: 'It\'s Fucking Over',
    gallery: gallery('its-fucking-over'),
    colour: 'charcoal',
    theme: 'slogans',
    badge: 'new',
  },
  {
    slug: 'its-over',
    name: 'It\'s Over',
    gallery: gallery('its-over'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'jensun-reborn',
    name: 'Jensun Reborn',
    gallery: gallery('jensun-reborn'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'leopold-griffin',
    name: 'Leopold Griffin',
    gallery: gallery('leopold-griffin'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'load-bearing-stocks',
    name: 'Load Bearing Stocks',
    gallery: gallery('load-bearing-stocks'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'meowbe',
    name: 'Meowbe',
    gallery: gallery('meowbe'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'money-come-back',
    name: 'Come Back',
    gallery: gallery('money-come-back'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'monke',
    name: 'Monke',
    gallery: gallery('monke'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'my-bags-are-getting-heavy',
    name: 'My Bags Are Getting Heavy',
    gallery: gallery('my-bags-are-getting-heavy'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'no-crying-in-the-casino',
    name: 'No Crying in the Casino',
    gallery: gallery('no-crying-in-the-casino'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'no-crying-in-the-casino-pepe',
    name: 'No Crying in the Casino (Pepe)',
    gallery: gallery('no-crying-in-the-casino-pepe'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'not-a-loss-if-you-dont-sell',
    name: 'Not a Loss If You Don\'t Sell',
    gallery: gallery('not-a-loss-if-you-dont-sell'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'nuclear-weapon',
    name: 'Nuclear Weapon',
    gallery: gallery('nuclear-weapon'),
    colour: 'charcoal',
    theme: 'slogans',
  },
  {
    slug: 'one-day-dark',
    name: 'One Day (Dark)',
    gallery: gallery('one-day-dark'),
    colour: 'green',
    theme: 'trader-life',
  },
  {
    slug: 'one-day-light',
    name: 'One Day (Light)',
    gallery: gallery('one-day-light'),
    colour: 'green',
    theme: 'trader-life',
  },
  {
    slug: 'panic-sell',
    name: 'Panic Sell',
    gallery: gallery('panic-sell'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'pepe-green-candle',
    name: 'Pepe Green Candle',
    gallery: gallery('pepe-green-candle'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'red-light',
    name: 'Red Light Therapy',
    gallery: gallery('red-light'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'revenge-trader',
    name: 'Revenge Trader',
    gallery: gallery('revenge-trader'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'scared-bear',
    name: 'Scared Bear',
    gallery: gallery('scared-bear'),
    colour: 'black',
    theme: 'bagholders',
  },
  {
    slug: 'see-chart-below',
    name: 'See Chart Below',
    gallery: gallery('see-chart-below'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'sell',
    name: 'Sell',
    gallery: gallery('sell'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'short-squeeze',
    name: 'Short Squeeze',
    gallery: gallery('short-squeeze'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'shorted-bitcoin',
    name: 'Shorted Bitcoin',
    gallery: gallery('shorted-bitcoin'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'situational-unawareness',
    name: 'Situational Unawareness',
    gallery: gallery('situational-unawareness'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'stonks-only-go-up',
    name: 'Stonks Only Go Up',
    gallery: gallery('stonks-only-go-up'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
    badge: 'bestseller',
  },
  {
    slug: 'stop-loss',
    name: 'Stop Loss',
    gallery: gallery('stop-loss'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'take-profit',
    name: 'Take Profit',
    gallery: gallery('take-profit'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'tariff',
    name: '50% Tariff on China',
    gallery: gallery('tariff'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'the-trader',
    name: 'The Trader',
    gallery: gallery('the-trader'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'to-the-moon-charcoal',
    name: 'To the Moon',
    gallery: gallery('to-the-moon-charcoal'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'to-the-moon-cream',
    name: 'To the Moon',
    gallery: gallery('to-the-moon-cream'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'uncle-mojtaba',
    name: 'Uncle Mojtaba',
    gallery: gallery('uncle-mojtaba'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'wall-st-bull-and-bear',
    name: 'WALL ST Bull and Bear',
    gallery: gallery('wall-st-bull-and-bear'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'wall-street',
    name: 'Wall Street',
    gallery: gallery('wall-street'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'we-are-bagholders',
    name: 'We Are Bagholders',
    gallery: gallery('we-are-bagholders'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'we-had-a-good-thing',
    name: 'We Had a Good Thing',
    gallery: gallery('we-had-a-good-thing'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'what-are-your-moves',
    name: 'What Are Your Moves Tomorrow',
    gallery: gallery('what-are-your-moves'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'wsb',
    name: 'WallStreetBets',
    gallery: gallery('wsb'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: '999-amc',
    name: '$0.999 AMC',
    gallery: gallery('999-amc'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'a-good-time',
    name: 'Is Everybody Having a Good Time?',
    gallery: gallery('a-good-time'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'babe-im-already-getting-fucked',
    name: 'Babe, I\'m Already Getting Fucked',
    gallery: gallery('babe-im-already-getting-fucked'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'bagholder',
    name: 'Bagholder',
    gallery: gallery('bagholder'),
    colour: 'navy',
    theme: 'bagholders',
  },
] as const

/**
 * The design the seed promotes in the shop hero.
 *
 * The hero is an editorial choice, not a ranking: it is not picked by rating,
 * units sold or an active sale. The admin's "featured design" flag still wins;
 * this constant is the default and the fallback when that flag is missing.
 */
export const SHOP_HERO_SLUG = 'fuck-your-portfolio'

/**
 * The design the hero should show: the featured row first, then the seeded
 * hero, then the first design. Keeping the fallbacks means archiving or
 * unfeaturing everything cannot leave the header empty.
 */
export function pickShopHero(designs: readonly ShopDesign[]): ShopDesign | null {
  return (
    designs.find((design) => design.featured) ??
    designs.find((design) => design.slug === SHOP_HERO_SLUG) ??
    designs[0] ??
    null
  )
}

/**
 * The most bought design, with the best rated as the tie-break. This replaces
 * the manual "featured" pick: the hero is the design buyers actually choose,
 * not the one an admin happened to flag. Designs with no sale yet are ignored,
 * so an empty shop falls back to the editorial pick instead of showing zero.
 *
 * `unitsSold` is a plain map so this stays a pure function that can be tested
 * with concrete numbers; the server fills it from paid orders.
 */
export function pickPopularShopHero(
  designs: readonly ShopDesign[],
  unitsSold: Readonly<Record<string, number>>,
): ShopDesign | null {
  const ranked = designs
    .map((design, index) => ({
      design,
      index,
      units: unitsSold[design.slug] ?? 0,
      rating: design.rating?.average ?? 0,
      reviews: design.rating?.count ?? 0,
    }))
    .filter((row) => row.units > 0)
    .sort(
      (a, b) =>
        b.units - a.units ||
        b.rating - a.rating ||
        b.reviews - a.reviews ||
        a.index - b.index,
    )
  return ranked[0]?.design ?? null
}

/**
 * How long a design counts as new, and how many newest designs are tagged.
 * A single fresh seed would otherwise tag the whole catalogue as new.
 */
export const NEW_PRODUCT_BADGE_DAYS = 30
export const MAX_NEW_BADGES = 3

/** The minimum a design needs for the storefront to call it the most loved. */
export interface ShopBadgeCandidate {
  slug: string
  createdAt?: string | null
  rating?: ShopRatingSummary
}

/**
 * The badges the storefront shows, computed from buyer behaviour:
 *
 * - `bestseller` goes to the design with the most paid units (none when no
 *   design has sold yet);
 * - `most-loved` goes to the highest rated design with at least one review;
 * - `new` goes to up to three newest designs created in the last 30 days.
 *
 * One badge per design, strongest first: a design that sold best keeps the
 * bestseller tag even if it also launched recently. Pure so the rule can be
 * tested with concrete numbers; the server fills the inputs.
 */
export function pickShopBadges(
  designs: readonly ShopBadgeCandidate[],
  soldUnits: Readonly<Record<string, number>>,
  now: Date = new Date(),
): Record<string, ShopBadge> {
  const badges: Record<string, ShopBadge> = {}

  let bestSeller: ShopBadgeCandidate | null = null
  let bestUnits = 0
  for (const design of designs) {
    const units = soldUnits[design.slug] ?? 0
    if (units > bestUnits) {
      bestUnits = units
      bestSeller = design
    }
  }
  if (bestSeller) badges[bestSeller.slug] = 'bestseller'

  let mostLoved: ShopBadgeCandidate | null = null
  for (const design of designs) {
    const rating = design.rating
    if (!rating || rating.count <= 0) continue
    const current = mostLoved?.rating
    if (
      current === undefined ||
      rating.average > current.average ||
      (rating.average === current.average && rating.count > current.count)
    ) {
      mostLoved = design
    }
  }
  if (mostLoved && badges[mostLoved.slug] === undefined) {
    badges[mostLoved.slug] = 'most-loved'
  }

  const cutoff = now.getTime() - NEW_PRODUCT_BADGE_DAYS * 24 * 60 * 60 * 1000
  const fresh = designs
    .map((design, index) => ({
      design,
      index,
      created: design.createdAt ? Date.parse(design.createdAt) : Number.NaN,
    }))
    .filter((row) => Number.isFinite(row.created) && row.created >= cutoff)
    .sort((a, b) => b.created - a.created || a.index - b.index)

  let tagged = 0
  for (const row of fresh) {
    if (tagged >= MAX_NEW_BADGES) break
    if (badges[row.design.slug] !== undefined) continue
    badges[row.design.slug] = 'new'
    tagged += 1
  }

  return badges
}

/**
 * The rotating hero pool: the featured design first, then up to four other
 * designs in random order. The first slide is stable so a reload never swaps
 * the image the visitor is already looking at; only the later slides vary.
 *
 * This is selected on the server and passed into the client component, so the
 * server HTML and the hydrated tree use the same pool. Picking it again in an
 * effect caused every reload to flash from the featured shirt to a new set.
 * `random` is injectable so the shuffle can be tested with concrete values.
 */
export function pickShopHeroPool(
  designs: readonly ShopDesign[],
  count: number,
  random: () => number = Math.random,
  unitsSold: Readonly<Record<string, number>> = {},
): ShopDesign[] {
  if (count <= 0) return []
  const lead = pickPopularShopHero(designs, unitsSold) ?? pickShopHero(designs)
  if (!lead) return []
  const rest = designs.filter((design) => design.slug !== lead.slug)
  for (let index = rest.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    ;[rest[index], rest[swap]] = [rest[swap], rest[index]]
  }
  return [lead, ...rest].slice(0, count)
}

/**
 * The catalogue filters are one choice per group; null means every colour,
 * every theme and no rating floor. `query` is a free-text name search,
 * case-insensitive and trimmed. `minRating` keeps designs whose published
 * average is at least that value, so an unrated design never passes 3+ or 4+.
 * Results stay in catalogue order so the grid keeps its curated sequence.
 */
export function filterShopDesigns(
  designs: readonly ShopDesign[],
  colour: ShopColour | null,
  theme: ShopTheme | null,
  query = '',
  minRating: ShopRatingFilter | null = null,
): ShopDesign[] {
  const needle = query.trim().toLocaleLowerCase()
  return designs.filter(
    (design) =>
      (colour === null || design.colour === colour) &&
      (theme === null || design.theme === theme) &&
      (minRating === null ||
        (design.rating !== undefined &&
          design.rating.count > 0 &&
          design.rating.average >= minRating)) &&
      (needle === '' || design.name.toLocaleLowerCase().includes(needle)),
  )
}

/**
 * The catalogue order: its own curated sequence, alphabetical by print name,
 * or best rated first. A newly published design with no reviews stays near the
 * curated order instead of jumping to the top.
 */
export const SHOP_SORTS = ['curated', 'name', 'rating'] as const
export type ShopSort = (typeof SHOP_SORTS)[number]

/**
 * The minimum-star filters offered in the catalogue: every whole star, so a
 * buyer can narrow from "five only" down to "one and up".
 */
export const SHOP_RATING_FILTERS = [5, 4, 3, 2, 1] as const
export type ShopRatingFilter = (typeof SHOP_RATING_FILTERS)[number]

export function isShopRatingFilter(value: unknown): value is ShopRatingFilter {
  return (
    typeof value === 'number' &&
    (SHOP_RATING_FILTERS as readonly number[]).includes(value)
  )
}

/**
 * Applies the chosen order to an already filtered list. The curated order is
 * the catalogue's own sequence and is left untouched; the name order uses the
 * active locale so Hebrew and English sort by their own collation; the rating
 * order puts the highest average first, then the most reviewed, then leaves
 * the rest in curated order (Array.prototype.sort is stable).
 */
export function sortShopDesigns(
  designs: readonly ShopDesign[],
  sort: ShopSort,
  locale = 'en',
): ShopDesign[] {
  if (sort === 'curated') return [...designs]
  if (sort === 'rating') {
    const average = (design: ShopDesign) =>
      design.rating && design.rating.count > 0 ? design.rating.average : -1
    const count = (design: ShopDesign) =>
      design.rating && design.rating.count > 0 ? design.rating.count : 0
    return [...designs].sort(
      (a, b) => average(b) - average(a) || count(b) - count(a),
    )
  }
  return [...designs].sort((a, b) => a.name.localeCompare(b.name, locale))
}

export function findShopDesign(slug: string): ShopDesign | null {
  return SHOP_DESIGNS.find((design) => design.slug === slug) ?? null
}

export function isShopDesign(slug: unknown): slug is string {
  return typeof slug === 'string' && findShopDesign(slug) !== null
}

/**
 * A syntactically valid product slug. The client uses this for local cart and
 * wishlist storage, where the database catalogue is not available; the server
 * still checks that the product actually exists before charging.
 */
export function isShopSlugFormat(slug: unknown): slug is string {
  return typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80
}

export function isShopSize(value: unknown): value is ShopSize {
  return typeof value === 'string' && (SHOP_SIZES as readonly string[]).includes(value)
}
