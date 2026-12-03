import {
  addActivity,
  deleteActivity,
  fetchActivityFormData,
  normalizeTime,
  updateActivity,
  validateActivityInput,
  type ActivityInput,
  type ActivityTrip,
} from '@/data/itinerary';

/**
 * Minimal Supabase stand-in: every awaited query records {table, op, filters, values} and resolves
 * to the next queued response for that table+op ('select' | 'insert' | 'update' | 'delete').
 */
type Call = { table: string; op: string; values?: unknown; filters: [string, string, unknown][] };
type Response = { data?: unknown; error?: { code?: string; message: string } | null; count?: number };

function fakeClient(queue: Record<string, Response[]>) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const call: Call = { table, op: 'select', filters: [] };
    const builder: Record<string, unknown> = {
      select: () => builder,
      insert: (values: unknown) => ((call.op = 'insert'), (call.values = values), builder),
      update: (values: unknown) => ((call.op = 'update'), (call.values = values), builder),
      delete: () => ((call.op = 'delete'), builder),
      eq: (col: string, val: unknown) => (call.filters.push(['eq', col, val]), builder),
      is: (col: string, val: unknown) => (call.filters.push(['is', col, val]), builder),
      single: () => builder,
      maybeSingle: () => builder,
      then: (resolve: (r: Response) => void) => {
        calls.push(call);
        const next = queue[`${table}.${call.op}`]?.shift() ?? { data: null, error: null };
        resolve({ data: null, error: null, ...next });
      },
    };
    return builder;
  };
  return { client: { from } as never, calls };
}

const TRIP: ActivityTrip = { id: 'trip-1', destination: 'Switzerland', startDate: '2026-06-10', endDate: '2026-06-20' };
const INPUT: ActivityInput = { kind: 'flight', title: ' Fly to Zurich ', subtitle: '  ', date: '2026-06-10', time: '8:05' };

describe('normalizeTime', () => {
  it('accepts 24-hour times and pads the hour', () => {
    expect(normalizeTime('8:05')).toBe('08:05');
    expect(normalizeTime(' 23:59 ')).toBe('23:59');
  });
  it('rejects anything else', () => {
    for (const bad of ['24:00', '12:60', '8', '8am', '']) expect(normalizeTime(bad)).toBeNull();
  });
});

describe('validateActivityInput', () => {
  it('accepts a complete activity within the trip dates', () => {
    expect(validateActivityInput(INPUT, TRIP, 'en-IN')).toBeNull();
  });

  it('requires a title, a date and a time', () => {
    expect(validateActivityInput({ ...INPUT, title: ' ', date: '', time: '' }, TRIP, 'en-IN')).toEqual({
      title: 'Enter a title.',
      date: 'Enter a date.',
      time: 'Enter a time.',
    });
  });

  it('rejects dates outside the trip, naming the trip dates', () => {
    expect(validateActivityInput({ ...INPUT, date: '2026-06-21' }, TRIP, 'en-IN')?.date).toBe(
      'Pick a date within your trip (Jun 10 – Jun 20).',
    );
    expect(validateActivityInput({ ...INPUT, date: '2026-02-30' }, TRIP, 'en-IN')?.date).toBe('Enter a valid date (YYYY-MM-DD).');
  });

  it('explains that a dateless trip needs dates first (the database rejects days for it)', () => {
    expect(validateActivityInput(INPUT, { ...TRIP, startDate: null, endDate: null }, 'en-IN')?.date).toBe(
      'This trip needs dates before you can plan its days.',
    );
  });

  it('rejects a non-24-hour time', () => {
    expect(validateActivityInput({ ...INPUT, time: '8pm' }, TRIP, 'en-IN')?.time).toBe('Enter a 24-hour time (HH:MM).');
  });
});

describe('addActivity', () => {
  it('reuses the existing day for that date and saves trimmed values', async () => {
    const { client, calls } = fakeClient({
      'itinerary_days.select': [{ data: { id: 'day-1' } }],
      'itinerary_activities.insert': [{ data: { id: 'act-1' } }],
    });
    await expect(addActivity(client, 'trip-1', INPUT)).resolves.toBe('act-1');
    expect(calls.map((c) => `${c.table}.${c.op}`)).toEqual(['itinerary_days.select', 'itinerary_activities.insert']);
    expect(calls[1].values).toEqual({ day_id: 'day-1', kind: 'flight', title: 'Fly to Zurich', subtitle: null, time: '08:05' });
  });

  it('creates the day the first time a date is used', async () => {
    const { client, calls } = fakeClient({
      'itinerary_days.select': [{ data: null }],
      'itinerary_days.insert': [{ data: { id: 'day-new' } }],
      'itinerary_activities.insert': [{ data: { id: 'act-1' } }],
    });
    await addActivity(client, 'trip-1', INPUT);
    expect(calls[1]).toMatchObject({ table: 'itinerary_days', op: 'insert', values: { trip_id: 'trip-1', date: '2026-06-10' } });
    expect((calls[2].values as { day_id: string }).day_id).toBe('day-new');
  });

  it('uses the other save’s day when creating the day loses a race (unique violation)', async () => {
    const { client } = fakeClient({
      'itinerary_days.select': [{ data: null }, { data: { id: 'day-raced' } }],
      'itinerary_days.insert': [{ error: { code: '23505', message: 'duplicate' } }],
      'itinerary_activities.insert': [{ data: { id: 'act-1' } }],
    });
    await expect(addActivity(client, 'trip-1', INPUT)).resolves.toBe('act-1');
  });

  it('removes a day it just created when the activity insert fails', async () => {
    const { client, calls } = fakeClient({
      'itinerary_days.select': [{ data: null }],
      'itinerary_days.insert': [{ data: { id: 'day-new' } }],
      'itinerary_activities.insert': [{ error: { message: 'denied' } }],
      'itinerary_activities.select': [{ count: 0 }],
      'itinerary_days.delete': [{}],
    });
    await expect(addActivity(client, 'trip-1', INPUT)).rejects.toEqual({ message: 'denied' });
    const del = calls.find((c) => c.table === 'itinerary_days' && c.op === 'delete');
    expect(del?.filters).toEqual([
      ['eq', 'id', 'day-new'],
      ['is', 'day_budget_minor', null],
    ]);
  });
});

describe('updateActivity', () => {
  it('moves the activity to the new date and removes the old day once empty', async () => {
    const { client, calls } = fakeClient({
      'itinerary_days.select': [{ data: { id: 'day-2' } }],
      'itinerary_activities.update': [{ data: [{ id: 'act-1' }] }],
      'itinerary_activities.select': [{ count: 0 }],
      'itinerary_days.delete': [{}],
    });
    await updateActivity(client, 'trip-1', 'act-1', 'day-1', { ...INPUT, date: '2026-06-11' });
    expect((calls[1].values as { day_id: string }).day_id).toBe('day-2');
    expect(calls.find((c) => c.op === 'delete')?.filters[0]).toEqual(['eq', 'id', 'day-1']);
  });

  it('keeps the old day while it still has activities', async () => {
    const { client, calls } = fakeClient({
      'itinerary_days.select': [{ data: { id: 'day-2' } }],
      'itinerary_activities.update': [{ data: [{ id: 'act-1' }] }],
      'itinerary_activities.select': [{ count: 2 }],
    });
    await updateActivity(client, 'trip-1', 'act-1', 'day-1', { ...INPUT, date: '2026-06-11' });
    expect(calls.some((c) => c.op === 'delete')).toBe(false);
  });

  it('fails when no row was changed (row-level security skips it silently)', async () => {
    const { client } = fakeClient({
      'itinerary_days.select': [{ data: { id: 'day-1' } }],
      'itinerary_activities.update': [{ data: [] }],
    });
    await expect(updateActivity(client, 'trip-1', 'act-1', 'day-1', INPUT)).rejects.toThrow('not found or not editable');
  });
});

describe('deleteActivity', () => {
  it('deletes the activity, then its day if that was the last one', async () => {
    const { client, calls } = fakeClient({
      'itinerary_activities.delete': [{ data: [{ id: 'act-1' }] }],
      'itinerary_activities.select': [{ count: 0 }],
      'itinerary_days.delete': [{}],
    });
    await deleteActivity(client, 'act-1', 'day-1');
    expect(calls.map((c) => `${c.table}.${c.op}`)).toEqual(['itinerary_activities.delete', 'itinerary_activities.select', 'itinerary_days.delete']);
  });

  it('fails when nothing was deleted', async () => {
    const { client } = fakeClient({ 'itinerary_activities.delete': [{ data: [] }] });
    await expect(deleteActivity(client, 'act-1', 'day-1')).rejects.toThrow('not found or not removable');
  });

  it('still succeeds if removing the empty day fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { client } = fakeClient({
      'itinerary_activities.delete': [{ data: [{ id: 'act-1' }] }],
      'itinerary_activities.select': [{ error: { message: 'network' } }],
    });
    await expect(deleteActivity(client, 'act-1', 'day-1')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('fetchActivityFormData', () => {
  it('loads the trip dates and, when editing, the activity as form values', async () => {
    const { client } = fakeClient({
      'trips.select': [{ data: { id: 'trip-1', destination: 'Switzerland', start_date: '2026-06-10', end_date: '2026-06-20' } }],
      'itinerary_activities.select': [
        { data: { id: 'act-1', day_id: 'day-1', time: '08:05:00', title: 'Fly', subtitle: null, kind: 'flight', position: 0 } },
      ],
      'itinerary_days.select': [{ data: { id: 'day-1', date: '2026-06-10', trip_id: 'trip-1' } }],
    });
    const result = await fetchActivityFormData(client, 'trip-1', 'act-1');
    expect(result.trip).toEqual(TRIP);
    expect(result.existing).toEqual({
      id: 'act-1',
      dayId: 'day-1',
      input: { kind: 'flight', title: 'Fly', subtitle: '', date: '2026-06-10', time: '08:05' },
    });
  });

  it('refuses an activity that belongs to a different trip', async () => {
    const { client } = fakeClient({
      'trips.select': [{ data: { id: 'trip-1', destination: 'Switzerland', start_date: '2026-06-10', end_date: '2026-06-20' } }],
      'itinerary_activities.select': [{ data: { id: 'act-1', day_id: 'day-x', time: '08:05:00', title: 'Fly', subtitle: null, kind: 'flight', position: 0 } }],
      'itinerary_days.select': [{ data: { id: 'day-x', date: '2026-06-10', trip_id: 'other-trip' } }],
    });
    await expect(fetchActivityFormData(client, 'trip-1', 'act-1')).rejects.toThrow('does not belong to this trip');
  });
});
