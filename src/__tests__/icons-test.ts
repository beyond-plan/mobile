import * as Lucide from 'lucide-react-native';

import * as registry from '@/components/ui/icons';
import { readRepoFile } from '@/test-utils/read-repo-file';

// Every Lucide name in the handoff's icon mapping must exist in the installed package,
// and the app's icon registry must contain exactly those icons.
const mapping = readRepoFile('docs/design/mobile/icon-mapping.md');
const names = [...new Set([...mapping.matchAll(/`([A-Z][A-Za-z0-9]+)`/g)].map((m) => m[1]))].sort();

describe('Lucide icon mapping', () => {
  it('lists icons to check', () => {
    expect(names.length).toBeGreaterThanOrEqual(20);
  });

  it.each(names)('%s is exported by lucide-react-native', (name) => {
    expect((Lucide as Record<string, unknown>)[name]).toBeDefined();
  });

  it('registry exports exactly the mapped icons', () => {
    expect(Object.keys(registry).sort()).toEqual(names);
  });

  it.each(names)('registry %s is the same Lucide icon as the package export', (name) => {
    const fromRegistry = (registry as Record<string, { displayName?: string }>)[name];
    const fromPackage = (Lucide as Record<string, { displayName?: string }>)[name];
    expect(fromRegistry).toBeDefined();
    expect(fromRegistry.displayName).toBe(fromPackage.displayName);
  });
});
