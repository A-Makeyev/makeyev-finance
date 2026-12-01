/**
 * The merch catalogue.
 *
 * A product is a design of the same shirt, so every design shares the size
 * range, the price and the per-size stock: the blank is what is stocked, and
 * the print is what varies. Adding a design is one entry here plus its photos
 * in `public/merch/shirt-collection/gallery/`; it never becomes another
 * checkout flow.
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
export const MAX_CART_LINES = 8
export const MAX_CART_QUANTITY = 10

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

export type ShopBadge = 'bestseller' | 'new' | 'limited'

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

/** The print series the buyer can filter by. */
export const SHOP_THEMES = [
  'bulls-bears',
  'bagholders',
  'wojak-pepe',
  'trader-life',
  'slogans',
] as const

export type ShopTheme = (typeof SHOP_THEMES)[number]

export function isShopTheme(value: unknown): value is ShopTheme {
  return typeof value === 'string' && (SHOP_THEMES as readonly string[]).includes(value)
}

/**
 * Every slide is photographed on the same 4:5 product surface, so the frame,
 * the card and the photo share one shape and one background colour.
 */
export const SHOP_IMAGE_WIDTH = 900
export const SHOP_IMAGE_HEIGHT = 1125

/**
 * The design's slides, in viewing order: back, front, and optionally a print
 * close-up. The first one is also the catalogue card image, because the back
 * carries the large print.
 */
export type ShopGallery = readonly [string, string, ...string[]]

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
  /** Print series, used by the catalogue filter. */
  theme: ShopTheme
  badge?: ShopBadge
  /** Promoted in the shop hero. Exactly one design should carry it. */
  featured?: boolean
}

const gallery = (slug: string): ShopGallery => [
  `/merch/shirt-collection/gallery/${slug}-back.webp`,
  `/merch/shirt-collection/gallery/${slug}-front.webp`,
]

export const SHOP_DESIGNS: readonly ShopDesign[] = [
  {
    slug: 'are-you-gonna-short-that',
    name: 'Are You Gonna Short That',
    gallery: gallery('are-you-gonna-short-that'),
    colour: 'black',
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
    slug: 'bought-the-dip',
    name: 'Bought the Dip',
    gallery: gallery('bought-the-dip'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'bull-liquidator',
    name: 'Bull Liquidator',
    gallery: gallery('bull-liquidator'),
    colour: 'navy',
    theme: 'bulls-bears',
  },
  {
    slug: 'dead-bear-bounce',
    name: 'Dead Bear Bounce',
    gallery: gallery('dead-bear-bounce'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'i-thought-stonks-only-go-up',
    name: 'I Thought Stonks Only Go Up',
    gallery: gallery('i-thought-stonks-only-go-up'),
    colour: 'green',
    theme: 'wojak-pepe',
  },
  {
    slug: '999-amc',
    name: '$0.999 AMC',
    gallery: gallery('999-amc'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'stonks-only-go-up',
    name: 'Stonks Only Go Up',
    gallery: gallery('stonks-only-go-up'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
    badge: 'bestseller',
    featured: true,
  },
  {
    slug: 'uncle-mojtaba',
    name: 'Uncle Mojtaba',
    gallery: gallery('uncle-mojtaba'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'we-are-bagholders',
    name: 'My Bags Are Getting Heavy',
    gallery: gallery('we-are-bagholders'),
    colour: 'green',
    theme: 'bagholders',
  },
  {
    slug: 'not-a-loss-if-you-dont-sell',
    name: "Not a Loss If You Don't Sell",
    gallery: gallery('not-a-loss-if-you-dont-sell'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'american-bear',
    name: 'American Bear',
    gallery: gallery('american-bear'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'load-bearing-stocks',
    name: 'Load Bearing Stocks',
    gallery: gallery('load-bearing-stocks'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'market-open-eyes-closed',
    name: 'Investing Is Easy',
    gallery: gallery('market-open-eyes-closed'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'long-term',
    name: "Maybe I Should've Sold",
    gallery: gallery('long-term'),
    colour: 'navy',
    theme: 'trader-life',
  },
  {
    slug: 'pepe-green-candle',
    name: 'Pepe Green Candle',
    gallery: gallery('pepe-green-candle'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'money-come-back',
    name: 'Come Back',
    gallery: gallery('money-come-back'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'see-chart-below',
    name: 'See Chart Below',
    gallery: gallery('see-chart-below'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'no-crying-in-the-casino',
    name: 'No Crying in the Casino',
    gallery: gallery('no-crying-in-the-casino'),
    colour: 'cream',
    theme: 'slogans',
    badge: 'new',
  },
  {
    slug: 'shorted-bitcoin',
    name: 'Shorted Bitcoin',
    gallery: gallery('shorted-bitcoin'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'fuck-your-portfolio',
    name: 'Fuck Your Portfolio',
    gallery: gallery('fuck-your-portfolio'),
    colour: 'black',
    theme: 'slogans',
    badge: 'limited',
  },
  {
    slug: 'jensun-reborn',
    name: 'Jensun Reborn',
    gallery: gallery('jensun-reborn'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'we-had-a-good-thing',
    name: 'We Had a Good Thing',
    gallery: gallery('we-had-a-good-thing'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'monke-money-back',
    name: "Monke Just Wants Its Money Back",
    gallery: gallery('monke-money-back'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'bull-and-bear-smoke',
    name: 'Bull and Bear Smoke',
    gallery: gallery('bull-and-bear-smoke'),
    colour: 'black',
    theme: 'bulls-bears',
  },
  {
    slug: 'how-it-started',
    name: 'How It Started',
    gallery: gallery('how-it-started'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'situational-unawareness',
    name: 'Situational Unawareness',
    gallery: gallery('situational-unawareness'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'bear-extinction',
    name: 'Bear Extinction',
    gallery: gallery('bear-extinction'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'bear-tear',
    name: 'Bear Tear',
    gallery: gallery('bear-tear'),
    colour: 'black',
    theme: 'bagholders',
  },
  {
    slug: 'wall-st-betz',
    name: 'WALL ST BETZ',
    gallery: gallery('wall-st-betz'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'up-005',
    name: '+0.05%',
    gallery: gallery('up-005'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'buy-the-dip',
    name: 'Buy the Dip',
    gallery: gallery('buy-the-dip'),
    colour: 'black',
    theme: 'bagholders',
  },
  {
    slug: 'pepe-doorway',
    name: 'Pepe Doorway',
    gallery: gallery('pepe-doorway'),
    colour: 'cream',
    theme: 'wojak-pepe',
  },
  {
    slug: 'ken-liquidated-leopold',
    name: 'Ken Liquidated Leopold',
    gallery: gallery('ken-liquidated-leopold'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'wall-st',
    name: 'WALL ST',
    gallery: gallery('wall-st'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'buy-the-market-and-do-nothing',
    name: 'Buy the Market and Do Nothing',
    gallery: gallery('buy-the-market-and-do-nothing'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'short-vs-long',
    name: 'Short vs Long',
    gallery: gallery('short-vs-long'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'pepe-doorway-black',
    name: 'Pepe Doorway',
    gallery: gallery('pepe-doorway-black'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'tariff-on-china',
    name: '50% Tariff on China',
    gallery: gallery('tariff-on-china'),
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
    slug: 'green-candle',
    name: 'Green Candle',
    gallery: gallery('green-candle'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'a-good-time',
    name: 'Is Everybody Having a Good Time?',
    gallery: gallery('a-good-time'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'bear-stearns',
    name: 'Bear Stearns',
    gallery: gallery('bear-stearns'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'wall-st-bull-and-bear',
    name: 'WALL ST Bull and Bear',
    gallery: gallery('wall-st-bull-and-bear'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'wall-street-bull',
    name: 'Wall Street Bull',
    gallery: gallery('wall-street-bull'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'what-are-your-moves',
    name: 'What Are Your Moves Tomorrow',
    gallery: gallery('what-are-your-moves'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'nuclear-weapon',
    name: 'Nuclear Weapon',
    gallery: gallery('nuclear-weapon'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'to-the-moon-charcoal',
    name: 'To the Moon',
    gallery: gallery('to-the-moon-charcoal'),
    colour: 'charcoal',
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
    slug: 'to-the-moon-black',
    name: 'To the Moon',
    gallery: gallery('to-the-moon-black'),
    colour: 'black',
    theme: 'slogans',
  },
] as const

/**
 * The catalogue filters are one choice per group; null means every colour and
 * every theme. `query` is a free-text name search, case-insensitive and
 * trimmed. Results stay in catalogue order so the grid keeps its curated
 * sequence.
 */
export function filterShopDesigns(
  designs: readonly ShopDesign[],
  colour: ShopColour | null,
  theme: ShopTheme | null,
  query = '',
): ShopDesign[] {
  const needle = query.trim().toLocaleLowerCase()
  return designs.filter(
    (design) =>
      (colour === null || design.colour === colour) &&
      (theme === null || design.theme === theme) &&
      (needle === '' || design.name.toLocaleLowerCase().includes(needle)),
  )
}

/** The catalogue order, or alphabetical by print name. */
export const SHOP_SORTS = ['curated', 'name'] as const
export type ShopSort = (typeof SHOP_SORTS)[number]

/**
 * Applies the chosen order to an already filtered list. The curated order is
 * the catalogue's own sequence and is left untouched; the name order uses the
 * active locale so Hebrew and English sort by their own collation.
 */
export function sortShopDesigns(
  designs: readonly ShopDesign[],
  sort: ShopSort,
  locale = 'en',
): ShopDesign[] {
  if (sort === 'curated') return [...designs]
  return [...designs].sort((a, b) => a.name.localeCompare(b.name, locale))
}

export function findShopDesign(slug: string): ShopDesign | null {
  return SHOP_DESIGNS.find((design) => design.slug === slug) ?? null
}

export function isShopDesign(slug: unknown): slug is string {
  return typeof slug === 'string' && findShopDesign(slug) !== null
}

export function isShopSize(value: unknown): value is ShopSize {
  return typeof value === 'string' && (SHOP_SIZES as readonly string[]).includes(value)
}
