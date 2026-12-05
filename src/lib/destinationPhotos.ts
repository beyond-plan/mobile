import type { ImageSourcePropType } from 'react-native';

/**
 * Destination photos, one per suggested destination in src/data/destinations.ts — see
 * assets/images/destinations/CREDITS.md for source/photographer/license per photo. Any other
 * destination gets the one general travel photo (user decision 2026-12-05).
 */
export const DESTINATION_PHOTOS: Record<string, ImageSourcePropType> = {
  Switzerland: require('../../assets/images/destinations/switzerland-grimsel-pass.jpg'),
  Dubai: require('../../assets/images/destinations/dubai-skyline.jpg'),
  Paris: require('../../assets/images/destinations/paris-eiffel-tower.jpg'),
  London: require('../../assets/images/destinations/london-tower-bridge.jpg'),
  Rome: require('../../assets/images/destinations/rome-colosseum.jpg'),
  Tokyo: require('../../assets/images/destinations/tokyo-shibuya-sky.jpg'),
  Kyoto: require('../../assets/images/destinations/kyoto-fushimi-inari.jpg'),
  Bali: require('../../assets/images/destinations/bali-tegalalang-rice-terrace.jpg'),
  'New York': require('../../assets/images/destinations/new-york-skyline.jpg'),
  Singapore: require('../../assets/images/destinations/singapore-marina-bay-sands.jpg'),
  Bangkok: require('../../assets/images/destinations/bangkok-wat-arun.jpg'),
  Barcelona: require('../../assets/images/destinations/barcelona-sagrada-familia.jpg'),
  Amsterdam: require('../../assets/images/destinations/amsterdam-canal-houses.jpg'),
  Istanbul: require('../../assets/images/destinations/istanbul-hagia-sophia.jpg'),
  Maldives: require('../../assets/images/destinations/maldives-noonu-atoll.jpg'),
  Sydney: require('../../assets/images/destinations/sydney-opera-house.jpg'),
  'Cape Town': require('../../assets/images/destinations/cape-town-table-mountain.jpg'),
  Santorini: require('../../assets/images/destinations/santorini-oia.jpg'),
  Reykjavik: require('../../assets/images/destinations/reykjavik-hallgrimskirkja.jpg'),
  Marrakesh: require('../../assets/images/destinations/marrakesh-spice-market.jpg'),
};

export const GENERAL_TRAVEL_PHOTO: ImageSourcePropType = require('../../assets/images/destinations/general-airplane-wing.jpg');

/** The photo for a destination, and what to call it: the general one isn't a picture of the place. */
export function destinationPhoto(destination: string): { source: ImageSourcePropType; label: string; general: boolean } {
  const own = Object.prototype.hasOwnProperty.call(DESTINATION_PHOTOS, destination) ? DESTINATION_PHOTOS[destination] : undefined;
  return own
    ? { source: own, label: `${destination} destination photo`, general: false }
    : { source: GENERAL_TRAVEL_PHOTO, label: 'General travel photo', general: true };
}
