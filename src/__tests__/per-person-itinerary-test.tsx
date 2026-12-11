import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { assembleItineraryProps, fetchActivityFormData, setActivityChoice, whoIsGoing, type ItinerarySourceData } from '@/data/itinerary';
import { ActivityFormScreen } from '@/features/itinerary/ActivityFormScreen';
import { GoingStrip } from '@/features/itinerary/GoingStrip';
import { ItineraryScreen, type ItineraryScreenProps } from '@/features/itinerary/ItineraryScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';
import type { Database } from '@/types/database';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

type ActivityRow = Database['public']['Tables']['itinerary_activities']['Row'];
const act = (o: Partial<ActivityRow> & { id: string }): ActivityRow => ({
  day_id: 'd1', time: '10:00:00', title: o.id, subtitle: null, kind: 'activity', position: 0, audience: 'everyone', ...o,
});
const person = (id: string) => ({ id, name: id.toUpperCase(), photoUrl: null });
const PEOPLE = ['me', 'ravi', 'meera', 'asha', 'kiran'].map(person);

const trip = {
  id: 't1', owner_id: 'me', destination: 'Goa', start_date: '2027-03-10', end_date: '2027-03-12', status: 'planning', currency: 'INR',
  budget_allocated_minor: 0, budget_committed_minor: 0, hero_image_url: null, plan_b_body: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
} as Database['public']['Tables']['trips']['Row'];

function props(activities: ActivityRow[], choices: ItinerarySourceData['choices'] = [], people = PEOPLE): Omit<ItineraryScreenProps, 'onBack'> {
  return assembleItineraryProps(
    { trip, days: [{ id: 'd1', trip_id: 't1', date: '2027-03-10', day_budget_minor: null }], activities, expenses: [], people, meId: 'me', choices },
    'en-IN',
  );
}

describe('who is going', () => {
  it('counts an Everyone activity as everyone, minus anyone who skipped', () => {
    const choices = new Map([['ravi', false]]);
    expect(whoIsGoing('everyone', PEOPLE, choices).map((p) => p.id)).toEqual(['me', 'meera', 'asha', 'kiran']);
  });

  it('counts an Optional activity as only the people who joined', () => {
    const choices = new Map([['ravi', true]]);
    expect(whoIsGoing('optional', PEOPLE, choices).map((p) => p.id)).toEqual(['ravi']);
  });

  it('puts someone who joined the trip later into Everyone plans, but not Optional ones', () => {
    const late = [...PEOPLE, person('new')];
    expect(whoIsGoing('everyone', late, new Map()).map((p) => p.id)).toContain('new');
    expect(whoIsGoing('optional', late, new Map()).map((p) => p.id)).not.toContain('new');
  });

  it('shows a plan as for everyone, with no counts, when the traveller list is missing', () => {
    const result = assembleItineraryProps({ trip, days: [{ id: 'd1', trip_id: 't1', date: '2027-03-10', day_budget_minor: null }], activities: [act({ id: 'a' })], expenses: [] }, 'en-IN');
    const a = result.days[0].activities[0];
    expect(a.split).toBeUndefined();
    expect(a.going).toBeUndefined();
  });

  it('marks a plan as split when it is optional or someone skipped, and tells you if you are going', () => {
    const result = props(
      [act({ id: 'all' }), act({ id: 'skipped' }), act({ id: 'opt', audience: 'optional' })],
      [{ activity_id: 'skipped', user_id: 'ravi', going: false }, { activity_id: 'skipped', user_id: 'me', going: false }, { activity_id: 'opt', user_id: 'ravi', going: true }],
    );
    const [all, skipped, opt] = result.days[0].activities;
    expect(all.split).toBe(false);
    expect(all.going).toBe(true);
    expect(skipped.split).toBe(true);
    expect(skipped.going).toBe(false);
    expect(skipped.goers).toHaveLength(3);
    expect(opt.going).toBe(false);
    expect(opt.goers?.map((p) => p.id)).toEqual(['ravi']);
    expect(opt.totalCount).toBe(5);
  });
});

describe('GoingStrip', () => {
  it('shows three faces, the overflow and the count', async () => {
    await renderScreen(<GoingStrip people={PEOPLE.slice(0, 5)} total={5} testID="s" />);
    expect(screen.getByTestId('s-count')).toHaveTextContent('5/5');
    expect(screen.getByText('+2')).toBeTruthy();
  });

  it('says no one yet when nobody is going', async () => {
    await renderScreen(<GoingStrip people={[]} total={5} testID="s" />);
    expect(screen.getByTestId('s-none')).toHaveTextContent('No one yet');
  });
});

describe('Itinerary with split plans', () => {
  const split = () =>
    props(
      [
        act({ id: 'breakfast', time: '08:00:00' }),
        act({ id: 'scuba', time: '10:00:00', audience: 'optional' }),
        act({ id: 'cooking', time: '10:00:00', audience: 'optional' }),
        act({ id: 'lunch', time: '13:00:00' }),
      ],
      [
        { activity_id: 'scuba', user_id: 'me', going: true },
        { activity_id: 'scuba', user_id: 'ravi', going: true },
        { activity_id: 'cooking', user_id: 'meera', going: true },
      ],
    );

  it('keeps a normal day plain: no summary, no filter, no counts', async () => {
    await renderScreen(<ItineraryScreen {...props([act({ id: 'a' }), act({ id: 'b', time: '12:00:00' })])} onBack={() => {}} />);
    expect(screen.queryByTestId('itinerary-day-summary')).toBeNull();
    expect(screen.queryByTestId('filter-mine')).toBeNull();
    expect(screen.queryByTestId('going-a')).toBeNull();
  });

  it('shows the summary, counts, a Same time label and a Join button for plans you are not in', async () => {
    await renderScreen(<ItineraryScreen {...split()} onBack={() => {}} onChoose={async () => {}} />);
    expect(screen.getByTestId('itinerary-day-summary')).toHaveTextContent(/4 plans · you're in 3/);
    expect(screen.getByTestId('going-scuba-count')).toHaveTextContent('2/5');
    expect(screen.getByTestId('going-cooking-count')).toHaveTextContent('1/5');
    expect(screen.getByTestId('timeline-group-scuba')).toHaveTextContent('Same time');
    expect(screen.queryByTestId('timeline-group-cooking')).toBeNull();
    expect(screen.getByTestId('choose-cooking')).toHaveTextContent('Join');
    expect(screen.getByTestId('choose-scuba')).toHaveTextContent('Going');
    // Plans everyone is going to keep their plain row.
    expect(screen.queryByTestId('choose-lunch')).toBeNull();
    expect(screen.queryByTestId('going-lunch')).toBeNull();
  });

  it('lets any traveller join and skip for themselves', async () => {
    const onChoose = jest.fn().mockResolvedValue(undefined);
    await renderScreen(<ItineraryScreen {...split()} onBack={() => {}} onChoose={onChoose} />);
    await fireEvent.press(screen.getByTestId('choose-cooking'));
    await waitFor(() => expect(onChoose).toHaveBeenCalledWith('cooking', true));
    await fireEvent.press(screen.getByTestId('choose-scuba'));
    await waitFor(() => expect(onChoose).toHaveBeenCalledWith('scuba', false));
  });

  it('says so when a choice could not be saved', async () => {
    await renderScreen(<ItineraryScreen {...split()} onBack={() => {}} onChoose={() => Promise.reject(new Error('offline'))} />);
    await fireEvent.press(screen.getByTestId('choose-cooking'));
    expect(await screen.findByTestId('itinerary-choice-error')).toBeTruthy();
  });

  it('hides plans you are not in under Mine, and Show others brings them back', async () => {
    await renderScreen(<ItineraryScreen {...split()} onBack={() => {}} onChoose={async () => {}} />);
    await fireEvent.press(screen.getByTestId('filter-mine'));
    expect(screen.queryByTestId('timeline-cooking')).toBeNull();
    expect(screen.getByTestId('timeline-scuba')).toBeTruthy();
    expect(screen.getByTestId('itinerary-show-others')).toHaveTextContent('Show 1 other');
    await fireEvent.press(screen.getByTestId('itinerary-show-others'));
    expect(screen.getByTestId('timeline-cooking')).toBeTruthy();
  });

  it('gives a split plan a spoken summary', async () => {
    await renderScreen(<ItineraryScreen {...split()} onBack={() => {}} onChoose={async () => {}} onOpenActivity={() => {}} />);
    expect(screen.getByTestId('timeline-cooking').props.accessibilityLabel).toMatch(/You're not going\. 1 of 5 going\./);
  });
});

describe('setActivityChoice and the activity form data', () => {
  it('sets only your own choice, through the database function', async () => {
    const { client, calls } = fakeSupabase({});
    await setActivityChoice(client, 'act-1', true);
    expect(calls[0]).toMatchObject({ table: 'rpc', op: 'set_activity_choice', values: { p_activity_id: 'act-1', p_going: true } });
    // There is no way to name another person: the function has no user argument.
    expect(Object.keys(calls[0].values as object)).toEqual(['p_activity_id', 'p_going']);
  });

  it('raises when the database refuses', async () => {
    const { client } = fakeSupabase({ 'rpc.set_activity_choice': [{ error: { code: '42501', message: "You aren't on this trip." } }] });
    await expect(setActivityChoice(client, 'act-1', true)).rejects.toMatchObject({ code: '42501' });
  });

  it('loads who is going for the activity being edited', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 't1', destination: 'Goa', start_date: '2027-03-10', end_date: '2027-03-12' } }],
      'itinerary_activities.select': [{ data: act({ id: 'a1', audience: 'optional' }) }],
      'itinerary_days.select': [{ data: { id: 'd1', date: '2027-03-10', trip_id: 't1' } }],
      'rpc.list_trip_travellers': [{ data: [{ user_id: 'me', display_name: 'Me', avatar_path: null, is_owner: true, joined_at: '2026-01-01T00:00:00Z' }, { user_id: 'ravi', display_name: 'Ravi', avatar_path: null, is_owner: false, joined_at: '2026-01-02T00:00:00Z' }] }],
      'rpc.list_activity_choices': [{ data: [{ activity_id: 'a1', user_id: 'ravi', going: true }] }],
    });
    const source = await fetchActivityFormData(client, 't1', 'a1', 'me');
    expect(source.existing?.input.audience).toBe('optional');
    expect(source.existing?.going?.meGoing).toBe(false);
    expect(source.existing?.going?.people.map((p) => [p.id, p.going, p.isMe])).toEqual([['me', false, true], ['ravi', true, false]]);
  });
});

describe('Activity form: audience and who is going', () => {
  const base = {
    mode: 'edit' as const, destination: 'Goa', tripDateRange: 'Mar 10 – Mar 12', kind: 'activity' as const, onKindChange: () => {}, title: 'Dive', onTitleChange: () => {},
    subtitle: '', onSubtitleChange: () => {}, date: '2027-03-10', onDateChange: () => {}, time: '10:00', onTimeChange: () => {}, fieldErrors: null, errorMessage: null,
    submitting: false, onSubmit: () => {}, onBack: () => {},
  };

  it('warns that changing who it is for clears joins and skips', async () => {
    await renderScreen(<ActivityFormScreen {...base} audience="optional" savedAudience="everyone" onAudienceChange={() => {}} />);
    expect(screen.getByTestId('activity-form-audience-warning')).toBeTruthy();
  });

  it('does not warn when the audience is unchanged', async () => {
    await renderScreen(<ActivityFormScreen {...base} audience="everyone" savedAudience="everyone" onAudienceChange={() => {}} />);
    expect(screen.queryByTestId('activity-form-audience-warning')).toBeNull();
  });

  it('lists who is going and lets a traveller who is not the owner join', async () => {
    const onChoose = jest.fn().mockResolvedValue(undefined);
    const going = { meGoing: false, people: [{ ...person('me'), going: false, isMe: true }, { ...person('ravi'), going: true, isMe: false }] };
    await renderScreen(<ActivityFormScreen {...base} audience="optional" onAudienceChange={() => {}} going={going} onChoose={onChoose} />);
    expect(screen.getByTestId('activity-form-person-ravi')).toHaveTextContent(/RAVI.*Going/);
    expect(screen.getByTestId('activity-form-person-me')).toHaveTextContent(/You.*Not going/);
    await fireEvent.press(screen.getByTestId('activity-form-choose'));
    await waitFor(() => expect(onChoose).toHaveBeenCalledWith(true));
  });
});
