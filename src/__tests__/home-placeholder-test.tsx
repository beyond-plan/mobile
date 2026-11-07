import { render, screen } from '@testing-library/react-native';
import { DarkTheme, ThemeProvider } from 'expo-router';

import HomePlaceholder from '@/app/(tabs)/index';

// Tooling smoke test: proves jest-expo, TypeScript paths and RNTL work together.
describe('HomePlaceholder', () => {
  it('renders the VORA placeholder', async () => {
    // RNTL v14: render is async.
    await render(
      <ThemeProvider value={DarkTheme}>
        <HomePlaceholder />
      </ThemeProvider>
    );

    expect(screen.getByText('VORA')).toBeTruthy();
  });
});
