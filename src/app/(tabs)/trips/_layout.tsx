import { Stack } from 'expo-router';

// The Trips list is always the base of this stack, so opening an itinerary from Home yields
// [Trips, Itinerary]. Without it the stack held only the itinerary and the Trips tab kept showing a
// stale itinerary after navigating back (found in web verification).
export const unstable_settings = {
  anchor: 'index',
};

/** Trips tab stack: the tab bar stays visible on trip screens such as Itinerary. */
export default function TripsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
