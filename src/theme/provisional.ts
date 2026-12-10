/**
 * PROVISIONAL VALUES — NOT APPROVED.
 *
 * The Tomo handoff specifies colours, fonts/weights, the 20 dp margin, 8 dp grid, 18 dp card radius
 * and 48 dp touch target, but NOT text sizes, line heights, icon sizes, stroke widths or component
 * dimensions. The screenshots have unknown pixel density, so these values are deliberately NOT
 * derived from them. They are neutral placeholders (8 dp grid multiples where possible, otherwise a
 * conventional type scale) chosen only so components render and fit at the 393 dp reference width.
 *
 * Every value here is listed as unresolved in the F6 review. Replace with approved measurements;
 * components read sizes only from this file so the change is made in one place.
 */
export const provisional = {
  /**
   * Font size / line height per text variant (dp). Weights are APPROVED (see AppText); sizes are not.
   */
  type: {
    // 32 dp Manrope needs a taller line box than 40 or its glyphs overflow (measured on web, F6).
    screenTitle: { fontSize: 32, lineHeight: 44 },
    /* Redesign scale (2026-12-05). Nothing below 12. */
    display: { fontSize: 34, lineHeight: 44 },
    title: { fontSize: 24, lineHeight: 32 },
    heading: { fontSize: 18, lineHeight: 24 },
    overline: { fontSize: 12, lineHeight: 16 },
    amountHero: { fontSize: 40, lineHeight: 52 },
    sectionHeading: { fontSize: 20, lineHeight: 28 },
    cardHeading: { fontSize: 18, lineHeight: 24 },
    /** Destination name on the Home Next Trip card (a card heading, shown large). */
    heroHeading: { fontSize: 28, lineHeight: 36 },
    figureLarge: { fontSize: 32, lineHeight: 44 },
    figure: { fontSize: 24, lineHeight: 32 },
    figureSmall: { fontSize: 16, lineHeight: 24 },
    /** Figures in two-up rows (Itinerary Day Budget / Remaining). Sized so ₹12,000 fits at 393 dp. */
    figureCompact: { fontSize: 20, lineHeight: 28 },
    /** Figures in three-up metric rows (Budget Spent / Committed / Remaining). */
    figureMetric: { fontSize: 15, lineHeight: 20 },
    /** Compact Trip Essentials labels so titles remain on one line on two-column cards. */
    tripEssentialTitle: { fontSize: 13, lineHeight: 18 },
    tripEssentialValue: { fontSize: 11, lineHeight: 14 },
    tripOverviewActionLabel: { fontSize: 10, lineHeight: 14 },
    body: { fontSize: 16, lineHeight: 24 },
    label: { fontSize: 14, lineHeight: 20 },
    control: { fontSize: 14, lineHeight: 20 },
    labelEmphasis: { fontSize: 14, lineHeight: 20 },
    caption: { fontSize: 12, lineHeight: 16 },
    /** Compact size for the dense status filter row so labels fit at 393 dp. */
    filterLabel: { fontSize: 13, lineHeight: 18 },
  },
  /** The logo picture's height (its width follows the picture). */
  logo: {
    row: { height: 40 },
    stacked: { height: 110 },
  },
  icon: { size: 24, smallSize: 16, strokeWidth: 1.75 },
  /** Loading placeholder block heights. */
  placeholder: { large: 152, small: 72 },
  /** Height of buttons and form fields. */
  control: { height: 52 },
  /** Redesigned screens: space between sections, within a section, and letter spacing of overlines. */
  layout: { stack: 20, section: 32, group: 12, overlineTracking: 1.4 },
  /** Redesigned photo areas. */
  hero: { onboarding: 460, empty: 400, signIn: 280, listCard: 168, home: 380, trip: 360, cardWidth: 168, cardHeight: 216 },
  /** Round action buttons with a label underneath. */
  actionCircle: 60,
  tabIndicator: { width: 60, height: 32 },
  /** Short ivory marker on the tab bar's top rule, above the active tab. */
  tabMarker: { position: 'absolute', top: 0, width: 28, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  /** Card inner padding (8 dp grid). */
  cardPadding: 16,
  /** Vertical gap between stacked sections/cards (8 dp grid). */
  stackGap: 16,
  /** Profile photo circle: in cards, and on Edit profile. */
  avatar: { size: 48, largeSize: 96, barSize: 40, smallSize: 28 },
  /** Square icon well edge length. */
  iconWell: 48,
  /** Larger icon well / destination thumbnail (Budget trip cards, Home trip rows). */
  iconWellLarge: 56,
  /** Home Next Trip card height (destination-photo area; photo is a missing asset). */
  heroCardHeight: 232,
  /** Trip Overview hero is shorter than the Home feature card. PROVISIONAL. */
  tripOverviewHeroHeight: 152,
  /** Compact Trip Overview quick action tiles. PROVISIONAL. */
  tripOverviewQuickAction: { paddingVertical: 12, paddingHorizontal: 2, iconSize: 20 },
  /** Compact two-column Trip Essentials cards. PROVISIONAL. */
  tripEssentials: { padding: 8, iconWellSize: 32, iconSize: 18 },
  /** Gap between the bottom tab bar and the device's bottom safe-area edge. */
  tabBarBottomGap: 8,
  /** size: standard ring; compactSize: ring sharing a row with two figures (Itinerary). */
  ring: { size: 72, compactSize: 64, strokeWidth: 7 },
  progressBar: { height: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 8 },
  /** Shortcut card: gap between cards, inner padding, and its icon well and icon sizes. */
  shortcutTile: { gap: 8, padding: 12, iconWell: 40, iconSize: 20 },
  /** Status filter: inner padding per option. */
  filter: { optionPaddingHorizontal: 4, trackPadding: 4 },
  /**
   * Itinerary day selector: number of equal-width day cards visible across the screen width (the
   * reference composition shows five); more days scroll horizontally at the same width.
   */
  daySelector: { visibleDays: 5, gap: 8, paddingVertical: 8, paddingHorizontal: 4 },
  /** Pressed feedback: opacity only (no colour change), per the F6 decision. */
  pressedOpacity: 0.6,
  /**
   * Disabled/unavailable treatment: dim the whole control, since the token set has no disabled colour.
   * First used by Button (chat-approved 2026-11-21); reused for "Coming soon" controls (user decision,
   * 2026-12-03).
   */
  unavailableOpacity: 0.6,
  divider: { thickness: 1 },
  timeline: { nodeSize: 10, lineWidth: 2 },
  /** Sign-in/create-account/password-reset forms (no approved reference exists yet). */
  textField: { labelGap: 4, errorGap: 4 },
} as const;
