import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

/**
 * Wraps a developer-only page (component gallery, styling spike) so it exists only in development
 * builds. In production builds (`__DEV__` is false) its URL redirects to Home instead. User decision
 * 2026-12-04: hide these pages in production rather than delete them.
 */
export function devOnly(Page: ComponentType, isDev: () => boolean = () => __DEV__) {
  function DevOnlyPage() {
    if (!isDev()) return <Redirect href="/" />;
    return <Page />;
  }
  DevOnlyPage.displayName = `DevOnly(${Page.displayName ?? Page.name ?? 'Page'})`;
  return DevOnlyPage;
}
