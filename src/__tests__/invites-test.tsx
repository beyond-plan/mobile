import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createInviteLink, fetchInviteData, inviteMessage, InviteJoinError, joinTripWithInvite, parseInviteToken } from '@/data/invites';
import { InviteScreen, type InviteScreenProps } from '@/features/invites/InviteScreen';
import { JoinTripScreen, type JoinTripScreenProps } from '@/features/invites/JoinTripScreen';
import { TripsScreen } from '@/features/trips/TripsScreen';
import { clearPendingInvite, peekPendingInvite, rememberPendingInvite } from '@/lib/pendingInvite';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const TOKEN = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';
const TRIP = { id: 'trip-1', destination: 'Switzerland' };

describe('invite links', () => {
  it('finds the token in a pasted app link, web link or bare token', () => {
    expect(parseInviteToken(`jenny://invite/${TOKEN}`)).toBe(TOKEN);
    expect(parseInviteToken(`Join my trip: http://localhost:8091/invite/${TOKEN.toUpperCase()} thanks`)).toBe(TOKEN);
    expect(parseInviteToken(TOKEN)).toBe(TOKEN);
    expect(parseInviteToken('jenny://invite/not-a-token')).toBeNull();
    expect(parseInviteToken('')).toBeNull();
  });

  it('shares the link with a paste-it-in-the-app fallback', () => {
    expect(inviteMessage('Switzerland', `jenny://invite/${TOKEN}`)).toBe(
      `Join my Switzerland trip on Jenny: jenny://invite/${TOKEN}\n\nIf the link doesn't open, copy it and paste it in Jenny under Trips → Join a trip.`,
    );
  });

  it('treats an expired link as no link', async () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const live = fakeSupabase({ 'trips.select': [{ data: TRIP }], 'trip_invites.select': [{ data: { token: TOKEN, expires_at: '2026-12-11T00:00:00Z' } }] });
    expect((await fetchInviteData(live.client, 'trip-1', now)).invite).toEqual({ token: TOKEN, expiresAt: '2026-12-11T00:00:00Z' });
    const expired = fakeSupabase({ 'trips.select': [{ data: TRIP }], 'trip_invites.select': [{ data: { token: TOKEN, expires_at: '2026-12-09T00:00:00Z' } }] });
    expect((await fetchInviteData(expired.client, 'trip-1', now)).invite).toBeNull();
  });

  it('replaces the link by removing the old one and letting the database make a new one', async () => {
    const { client, calls } = fakeSupabase({
      'trip_invites.delete': [{}],
      'trip_invites.insert': [{ data: { token: TOKEN, expires_at: '2026-12-10T00:00:00Z' } }],
    });
    await expect(createInviteLink(client, 'trip-1')).resolves.toEqual({ token: TOKEN, expiresAt: '2026-12-10T00:00:00Z' });
    expect(calls[0]).toMatchObject({ op: 'delete', filters: [['eq', 'trip_id', 'trip-1']] });
    // Only the trip id is sent: the token, expiry and creator always come from the database.
    expect(calls[1].values).toEqual({ trip_id: 'trip-1' });
  });

  it('uses the other member’s link if both create one at the same moment', async () => {
    const { client } = fakeSupabase({
      'trip_invites.delete': [{}],
      'trip_invites.insert': [{ error: { code: '23505', message: 'duplicate' } }],
      'trip_invites.select': [{ data: { token: TOKEN, expires_at: '2026-12-10T00:00:00Z' } }],
    });
    await expect(createInviteLink(client, 'trip-1')).resolves.toEqual({ token: TOKEN, expiresAt: '2026-12-10T00:00:00Z' });
  });
});

describe('joining', () => {
  function rpcClient(result: { data?: unknown; error?: { code?: string; message: string } }) {
    const rpc = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
    return { client: { rpc } as never, rpc };
  }

  it('joins through the database function and returns the trip', async () => {
    const { client, rpc } = rpcClient({ data: 'trip-1' });
    await expect(joinTripWithInvite(client, TOKEN)).resolves.toBe('trip-1');
    expect(rpc).toHaveBeenCalledWith('join_trip_with_invite', { p_token: TOKEN });
  });

  it('explains an invalid or expired link', async () => {
    const { client } = rpcClient({ error: { code: 'P0002', message: 'invalid' } });
    const attempt = joinTripWithInvite(client, TOKEN);
    await expect(attempt).rejects.toBeInstanceOf(InviteJoinError);
    await expect(attempt).rejects.toThrow('This invite link is invalid or has expired. Ask for a new one.');
  });

  it('remembers a link opened while signed out until the invite screen clears it', () => {
    expect(peekPendingInvite()).toBeNull();
    rememberPendingInvite(TOKEN);
    expect(peekPendingInvite()).toBe(TOKEN);
    expect(peekPendingInvite()).toBe(TOKEN);
    clearPendingInvite();
    expect(peekPendingInvite()).toBeNull();
  });
});

describe('InviteScreen', () => {
  function baseProps(overrides: Partial<InviteScreenProps> = {}): InviteScreenProps {
    return {
      destination: 'Switzerland',
      link: `jenny://invite/${TOKEN}`,
      expiresLabel: 'Dec 10',
      working: false,
      errorMessage: null,
      onCreate: jest.fn(),
      onShare: jest.fn(),
      onReset: jest.fn(),
      onBack: jest.fn(),
      ...overrides,
    };
  }

  it('offers to create a link when there is none', async () => {
    const onCreate = jest.fn();
    await renderScreen(<InviteScreen {...baseProps({ link: null, expiresLabel: null, onCreate })} />);
    expect(screen.queryByTestId('invite-share')).toBeNull();
    await fireEvent.press(screen.getByTestId('invite-create'));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('shows and shares the link, and resets only on a second tap', async () => {
    const onShare = jest.fn();
    const onReset = jest.fn();
    await renderScreen(<InviteScreen {...baseProps({ onShare, onReset })} />);
    expect(screen.getByText(`jenny://invite/${TOKEN}`)).toBeTruthy();
    expect(screen.getByText('Anyone with this link can join until Dec 10.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('invite-share'));
    expect(onShare).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('invite-reset'));
    expect(onReset).not.toHaveBeenCalled();
    expect(screen.getByText('Tap again: the current link will stop working')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('invite-reset'));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

describe('JoinTripScreen', () => {
  function baseProps(overrides: Partial<JoinTripScreenProps> = {}): JoinTripScreenProps {
    return {
      fromLink: true,
      pastedLink: '',
      onPastedLinkChange: jest.fn(),
      signedIn: true,
      joining: false,
      errorMessage: null,
      onJoin: jest.fn(),
      onSignIn: jest.fn(),
      onBack: jest.fn(),
      ...overrides,
    };
  }

  it('joins from a link without asking for it again', async () => {
    const onJoin = jest.fn();
    await renderScreen(<JoinTripScreen {...baseProps({ onJoin })} />);
    expect(screen.queryByTestId('join-link-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('join-submit'));
    expect(onJoin).toHaveBeenCalledTimes(1);
  });

  it('asks for the pasted link, and shows errors', async () => {
    await renderScreen(<JoinTripScreen {...baseProps({ fromLink: false, errorMessage: "That doesn't look like a Jenny invite link." })} />);
    expect(screen.getByTestId('join-link-input')).toBeTruthy();
    expect(screen.getByText("That doesn't look like a Jenny invite link.")).toBeTruthy();
  });

  it('asks a signed-out person to sign in first', async () => {
    const onSignIn = jest.fn();
    await renderScreen(<JoinTripScreen {...baseProps({ signedIn: false, onSignIn })} />);
    expect(screen.queryByTestId('join-submit')).toBeNull();
    await fireEvent.press(screen.getByTestId('join-sign-in'));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});

describe('TripsScreen invite entry and rows', () => {
  it('offers Join a trip and opens trips from their rows', async () => {
    const onJoinTrip = jest.fn();
    const onOpenTrip = jest.fn();
    await renderScreen(
      <TripsScreen
        trips={[{ id: 't1', destination: 'Paris', dateRange: 'Dates not set' }]}
        errorMessage={null}
        onCreateTrip={jest.fn()}
        onRetry={jest.fn()}
        onJoinTrip={onJoinTrip}
        onOpenTrip={onOpenTrip}
      />,
    );
    await fireEvent.press(screen.getByTestId('trips-join'));
    expect(onJoinTrip).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('trips-row-t1'));
    expect(onOpenTrip).toHaveBeenCalledWith('t1');
  });
});
