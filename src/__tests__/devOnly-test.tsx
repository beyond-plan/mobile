import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { devOnly } from '@/lib/devOnly';

jest.mock('expo-router', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => <MockText>{`redirect:${href}`}</MockText> };
});

const Page = () => <Text>developer page</Text>;

it('shows the page in development builds', async () => {
  const Route = devOnly(Page, () => true);
  await render(<Route />);
  expect(screen.getByText('developer page')).toBeTruthy();
});

it('redirects to Home in production builds', async () => {
  const Route = devOnly(Page, () => false);
  await render(<Route />);
  expect(screen.getByText('redirect:/')).toBeTruthy();
  expect(screen.queryByText('developer page')).toBeNull();
});
