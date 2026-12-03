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
 * The design's slides, in viewing order: back first, then the front when the
 * design has a second photo. A design photographed on one side only uses the
 * side it has. The first slide is also the catalogue card image, because the
 * back carries the large print when there is one.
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
  /** Print series, used by the catalogue filter. */
  theme: ShopTheme
  badge?: ShopBadge
  /** Promoted in the shop hero. Exactly one design should carry it. */
  featured?: boolean
}

const gallery = (slug: string): ShopGallery => [
  `/merch/shirt-collection/${slug}-back.png`,
  `/merch/shirt-collection/${slug}-front.png`,
]

/** A design photographed on one side only. */
const backOnly = (slug: string): ShopGallery => [
  `/merch/shirt-collection/${slug}-back.png`,
]

/** A design with a front photo only, until a back photo exists. */
const frontOnly = (slug: string): ShopGallery => [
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
    slug: 'bought-the-dip',
    name: 'Bought the Dip',
    gallery: backOnly('bought-the-dip'),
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
    colour: 'green',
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
    name: 'We Are Bagholders',
    gallery: gallery('we-are-bagholders'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'my-bags-are-getting-heavy',
    name: 'My Bags Are Getting Heavy',
    gallery: gallery('my-bags-are-getting-heavy'),
    colour: 'green',
    theme: 'bagholders',
  },
  {
    slug: 'not-a-loss-if-you-dont-sell',
    name: "Not a Loss If You Don't Sell",
    gallery: backOnly('not-a-loss-if-you-dont-sell'),
    colour: 'black',
    theme: 'slogans',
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
    name: "Meowbe I Should've Sold",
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
    slug: 'bear-tear',
    name: 'Bear Tear',
    gallery: gallery('bear-tear'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'wall-street-bull',
    name: 'Wall Street Bull',
    gallery: backOnly('wall-street-bull'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'wall-st-bull-and-bear',
    name: 'WALL ST Bull and Bear',
    gallery: gallery('wall-st-bull-and-bear'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'to-the-moon-cream',
    name: 'To the Moon',
    gallery: gallery('to-the-moon-cream'),
    colour: 'cream',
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
    slug: 'a-good-time',
    name: 'Is Everybody Having a Good Time?',
    gallery: gallery('a-good-time'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'what-are-your-moves',
    name: 'What Are Your Moves Tomorrow',
    gallery: gallery('what-are-your-moves'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'the-trader',
    name: 'The Trader',
    gallery: gallery('the-trader'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'its-fucking-over',
    name: "It's Fucking Over",
    gallery: gallery('its-fucking-over'),
    colour: 'black',
    theme: 'slogans',
    badge: 'new',
  },
  {
    slug: 'babe-im-already-getting-fucked',
    name: "Babe, I'm Already Getting Fucked",
    gallery: gallery('babe-im-already-getting-fucked'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'palantir-will-be-back',
    name: 'Palantir Will Be Back',
    gallery: gallery('palantir-will-be-back'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'green-candle',
    name: 'Green Candle',
    gallery: gallery('green-candle'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'ai-godfather',
    name: 'AI Godfather',
    gallery: gallery('ai-godfather'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'bagholder',
    name: 'Bagholder',
    gallery: gallery('bagholder'),
    colour: 'navy',
    theme: 'bagholders',
  },
  {
    slug: 'bear-extinction',
    name: 'Bear Extinction',
    gallery: gallery('bear-extinction'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'bear-stearns',
    name: 'Bear Stearns',
    gallery: frontOnly('bear-stearns'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'bought-sold',
    name: 'Bought / Sold',
    gallery: gallery('bought-sold'),
    colour: 'navy',
    theme: 'trader-life',
  },
  {
    slug: 'bull-and-bear-charge',
    name: 'Bull and Bear Charge',
    gallery: gallery('bull-and-bear-charge'),
    colour: 'black',
    theme: 'bulls-bears',
  },
  {
    slug: 'bull-and-bear-smoke',
    name: 'Bull and Bear Smoke',
    gallery: gallery('bull-and-bear-smoke'),
    colour: 'black',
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
    slug: 'buy-the-market-and-do-nothing',
    name: 'Buy the Market and Do Nothing',
    gallery: gallery('buy-the-market-and-do-nothing'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'community-member',
    name: 'Community Member',
    gallery: gallery('community-member'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'diamond-hands',
    name: 'Diamond Hands',
    gallery: gallery('diamond-hands'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'dont-sell-take-a-screenshot',
    name: "Don't Sell, Take a Screenshot",
    gallery: gallery('dont-sell-take-a-screenshot'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'extreme-fear',
    name: 'Extreme Fear',
    gallery: gallery('extreme-fear'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'fa-fo',
    name: 'FAFO',
    gallery: gallery('fa-fo'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'fries-in-the-bag-now',
    name: 'Fries in the Bag Now',
    gallery: gallery('fries-in-the-bag-now'),
    colour: 'burgundy',
    theme: 'bagholders',
  },
  {
    slug: 'healthy-pullback',
    name: 'Healthy Pullback',
    gallery: gallery('healthy-pullback'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'how-is-trading-going',
    name: 'How Is Trading Going?',
    gallery: gallery('how-is-trading-going'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'how-it-started',
    name: 'How It Started',
    gallery: gallery('how-it-started'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'its-over',
    name: "It's Over",
    gallery: gallery('its-over'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'ken-liquidated-leopold',
    name: 'Ken Liquidated Leopold',
    gallery: gallery('ken-liquidated-leopold'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'monke-money-back',
    name: 'Monke Just Wants Its Money Back',
    gallery: gallery('monke-money-back'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'nuclear-weapon',
    name: 'Nuclear Weapon',
    gallery: gallery('nuclear-weapon'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'panic-sell',
    name: 'Panic Sell',
    gallery: gallery('panic-sell'),
    colour: 'black',
    theme: 'wojak-pepe',
  },
  {
    slug: 'pepe-doorway',
    name: 'Pepe Doorway',
    gallery: gallery('pepe-doorway'),
    colour: 'cream',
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
    slug: 'red-light-therapy',
    name: 'Red Light Therapy',
    gallery: gallery('red-light-therapy'),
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
    slug: 'situational-unawareness',
    name: 'Situational Unawareness',
    gallery: gallery('situational-unawareness'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'stop-loss',
    name: 'Stop Loss',
    gallery: gallery('stop-loss'),
    colour: 'charcoal',
    theme: 'trader-life',
  },
  {
    slug: 'tariff-on-china',
    name: '50% Tariff on China',
    gallery: gallery('tariff-on-china'),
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
    slug: 'us-economy',
    name: 'US Economy',
    gallery: frontOnly('us-economy'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'wall-st',
    name: 'WALL ST',
    gallery: gallery('wall-st'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'wall-st-betz',
    name: 'WALL ST BETZ',
    gallery: gallery('wall-st-betz'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'wallstreetbets-dashboard',
    name: 'WallStreetBets',
    gallery: gallery('wallstreetbets-dashboard'),
    colour: 'black',
    theme: 'trader-life',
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
