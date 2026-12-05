import handoff from '../../docs/design/mobile/design-tokens.json';
import tokensJson from '@/theme/tokens.json';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

import { repoPath } from '@/test-utils/read-repo-file';

describe('design tokens', () => {
  it('match the approved handoff exactly (colours, spacing, radius)', () => {
    expect(tokensJson.colors).toEqual(handoff.colors);
    expect(tokensJson.spacing).toEqual(handoff.spacing);
    expect(tokensJson.radius).toEqual(handoff.radius);
  });

  it('expose exactly the eight base colours and the two meaning colours', () => {
    expect(Object.keys(colors)).toHaveLength(10);
    expect(spacing).toEqual({ grid: 8, screenMargin: 20, touchTarget: 48 });
    expect(radius).toEqual({ card: 18 });
  });

  it('load only the approved font weights', () => {
    expect(Object.values(fonts).sort()).toEqual(
      ['Inter_400Regular', 'Inter_500Medium', 'Inter_600SemiBold', 'Manrope_600SemiBold', 'Manrope_700Bold'].sort()
    );
  });

  it('give Tailwind only the approved colours (default palette removed)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const tailwind = require(repoPath('tailwind.config.js'));
    const twColors = { ...tailwind.theme.colors };
    expect(twColors.transparent).toBe('transparent');
    delete twColors.transparent;
    expect(Object.values(twColors).sort()).toEqual(Object.values(handoff.colors).sort());
    expect(tailwind.theme.extend.borderRadius.card).toBe('18px');
    expect(tailwind.theme.extend.spacing.screen).toBe('20px');
    expect(tailwind.theme.extend.minHeight.touch).toBe('48px');
  });
});
