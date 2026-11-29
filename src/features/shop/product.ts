/**
 * The merch catalogue.
 *
 * A product is a design of the same shirt, so every design shares the size
 * range, the price and the per-size stock: the blank is what is stocked, and
 * the print is what varies. Adding a design is one entry here plus its name in
 * the translation files; it never becomes another checkout flow.
 *
 * The price is deliberately NOT part of this module: it is read from the
 * server environment by `src/server/shop/config.ts`, because a price in client
 * data would also be a price the client could edit. Display names and
 * descriptions live in the translation files.
 */

export const SHOP_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const

export type ShopSize = (typeof SHOP_SIZES)[number]

/** A single order line is capped so a mistyped quantity cannot become a huge charge. */
export const MAX_SHOP_QUANTITY = 5

/** The cart is capped so one request cannot reserve an unreasonable amount. */
export const MAX_CART_LINES = 8
export const MAX_CART_QUANTITY = 10

/** A single admin restock is capped so a typo cannot invent a huge inventory. */
export const MAX_RESTOCK_QUANTITY = 500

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

/**
 * Every design is photographed on the same 4:5 product surface, so the frame,
 * the card and the photo share one shape and one background colour.
 */
export const SHOP_IMAGE_WIDTH = 900
export const SHOP_IMAGE_HEIGHT = 1125

/**
 * The design's slides, in viewing order: front, back, print close-up. The
 * first one is also the catalogue card image.
 */
export type ShopGallery = readonly [string, string, string]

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
  `/merch/shirt-collection/gallery/${slug}-front.webp`,
  `/merch/shirt-collection/gallery/${slug}-back.webp`,
  `/merch/shirt-collection/gallery/${slug}-detail.webp`,
]

export const SHOP_DESIGNS: readonly ShopDesign[] = [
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
    slug: 'buy-high-sell-low',
    name: 'Buy High, Sell Low',
    gallery: gallery('buy-high-sell-low'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'bought-the-dip',
    name: 'Bought the Dip',
    gallery: gallery('bought-the-dip'),
    colour: 'charcoal',
    theme: 'bagholders',
    badge: 'new',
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
    badge: 'bestseller',
  },
  {
    slug: 'no-crying-in-the-casino',
    name: 'No Crying in the Casino',
    gallery: gallery('no-crying-in-the-casino'),
    colour: 'charcoal',
    theme: 'slogans',
  },
  {
    slug: 'buy-low-sell-lower',
    name: 'Buy Low, Sell Lower',
    gallery: gallery('buy-low-sell-lower'),
    colour: 'cream',
    theme: 'bagholders',
  },
  {
    slug: 'bagholder-spotted',
    name: 'Bagholder Spotted',
    gallery: gallery('bagholder-spotted'),
    colour: 'charcoal',
    theme: 'bagholders',
    badge: 'limited',
  },
  {
    slug: 'are-you-gonna-short-that',
    name: 'Are You Gonna Short That',
    gallery: gallery('are-you-gonna-short-that'),
    colour: 'black',
    theme: 'bulls-bears',
  },
  {
    slug: 'bagholder',
    name: 'Bagholder',
    gallery: gallery('bagholder'),
    colour: 'navy',
    theme: 'bagholders',
  },
  {
    slug: 'bear-annihilator',
    name: 'Bear Annihilator',
    gallery: gallery('bear-annihilator'),
    colour: 'green',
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
    slug: 'dead-bear-bounce',
    name: 'Dead Bear Bounce',
    gallery: gallery('dead-bear-bounce'),
    colour: 'charcoal',
    theme: 'bulls-bears',
  },
  {
    slug: 'fries-in-the-bag-now',
    name: 'Fries in the Bag Now',
    gallery: gallery('fries-in-the-bag-now'),
    colour: 'burgundy',
    theme: 'bagholders',
  },
  {
    slug: 'i-thought-stonks-only-go-up',
    name: 'I Thought Stonks Only Go Up',
    gallery: gallery('i-thought-stonks-only-go-up'),
    colour: 'green',
    theme: 'wojak-pepe',
  },
  {
    slug: 'meme-stock',
    name: 'Meme Stock',
    gallery: gallery('meme-stock'),
    colour: 'cream',
    theme: 'slogans',
  },
  {
    slug: 'red-light-therapy',
    name: 'Red Light Therapy',
    gallery: gallery('red-light-therapy'),
    colour: 'black',
    theme: 'trader-life',
  },
  {
    slug: 'revenge-trader',
    name: 'Revenge Trader',
    gallery: gallery('revenge-trader'),
    colour: 'cream',
    theme: 'trader-life',
  },
  {
    slug: 'uncle-mojtaba',
    name: 'Uncle Mojtaba',
    gallery: gallery('uncle-mojtaba'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'stop-loss',
    name: 'Stop Loss',
    gallery: gallery('stop-loss'),
    colour: 'charcoal',
    theme: 'slogans',
  },
  {
    slug: 'we-are-bagholders',
    name: 'My Bags Are Getting Heavy',
    gallery: gallery('we-are-bagholders'),
    colour: 'green',
    theme: 'bagholders',
  },
  {
    slug: 'promoted-to-community-member',
    name: 'Promoted to Community Member',
    gallery: gallery('promoted-to-community-member'),
    colour: 'cream',
    theme: 'wojak-pepe',
  },
  {
    slug: 'not-a-loss-if-you-dont-sell',
    name: "Not a Loss If You Don't Sell",
    gallery: gallery('not-a-loss-if-you-dont-sell'),
    colour: 'black',
    theme: 'slogans',
  },
  {
    slug: 'we-are-bagholders-wojak-group',
    name: 'We Are Bagholders',
    gallery: gallery('we-are-bagholders-wojak-group'),
    colour: 'charcoal',
    theme: 'bagholders',
  },
  {
    slug: 'welcome-back-diamond-hands',
    name: 'Welcome Back, Diamond Hands',
    gallery: gallery('welcome-back-diamond-hands'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'american-bear',
    name: 'American Bear',
    gallery: gallery('american-bear'),
    colour: 'cream',
    theme: 'bulls-bears',
  },
  {
    slug: 'short-squeeze',
    name: 'Short Squeeze',
    gallery: gallery('short-squeeze'),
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
    name: 'Market Open, Eyes Closed',
    gallery: gallery('market-open-eyes-closed'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
  },
  {
    slug: 'long-term',
    name: 'Long Term',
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
    name: 'Money Come Back',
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
    slug: 'green-market-selfie',
    name: 'Green Market Selfie',
    gallery: gallery('green-market-selfie'),
    colour: 'charcoal',
    theme: 'wojak-pepe',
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

export function findShopDesign(slug: string): ShopDesign | null {
  return SHOP_DESIGNS.find((design) => design.slug === slug) ?? null
}

export function isShopDesign(slug: unknown): slug is string {
  return typeof slug === 'string' && findShopDesign(slug) !== null
}

export function isShopSize(value: unknown): value is ShopSize {
  return typeof value === 'string' && (SHOP_SIZES as readonly string[]).includes(value)
}
