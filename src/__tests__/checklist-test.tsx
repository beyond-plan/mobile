import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  addChecklistItem,
  deleteChecklistItem,
  fetchChecklistData,
  nextPosition,
  setChecklistItemDone,
  validateChecklistLabel,
} from '@/data/checklist';
import { ChecklistScreen, type ChecklistScreenProps } from '@/features/checklist/ChecklistScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('checklist data', () => {
  it('loads the trip and its items in order, as done/not done', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 'trip-1', destination: 'Switzerland' } }],
      'checklist_items.select': [{ data: [{ id: 'c1', trip_id: 'trip-1', label: 'Passport', is_completed: true, position: 0 }] }],
    });
    await expect(fetchChecklistData(client, 'trip-1')).resolves.toEqual({
      trip: { id: 'trip-1', destination: 'Switzerland' },
      items: [{ id: 'c1', label: 'Passport', done: true, position: 0 }],
    });
  });

  it('requires a label and adds new items at the end', async () => {
    expect(validateChecklistLabel('  ')).toBe('Enter an item.');
    expect(validateChecklistLabel('Passport')).toBeNull();
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([{ id: 'a', label: 'a', done: false, position: 4 }, { id: 'b', label: 'b', done: false, position: 1 }])).toBe(5);

    const { client, calls } = fakeSupabase({
      'checklist_items.insert': [{ data: { id: 'c2', trip_id: 'trip-1', label: 'Insurance', is_completed: false, position: 5 } }],
    });
    await expect(addChecklistItem(client, 'trip-1', '  Insurance ', 5)).resolves.toEqual({ id: 'c2', label: 'Insurance', done: false, position: 5 });
    expect(calls[0].values).toEqual({ trip_id: 'trip-1', label: 'Insurance', position: 5 });
  });

  it('ticks and removes items, failing when no row changed', async () => {
    const tick = fakeSupabase({ 'checklist_items.update': [{ data: [{ id: 'c1' }] }] });
    await setChecklistItemDone(tick.client, 'c1', true);
    expect(tick.calls[0]).toMatchObject({ op: 'update', values: { is_completed: true }, filters: [['eq', 'id', 'c1']] });

    const denied = fakeSupabase({ 'checklist_items.update': [{ data: [] }], 'checklist_items.delete': [{ data: [] }] });
    await expect(setChecklistItemDone(denied.client, 'c1', true)).rejects.toThrow('not found or not editable');
    await expect(deleteChecklistItem(denied.client, 'c1')).rejects.toThrow('not found or not removable');

    const removed = fakeSupabase({ 'checklist_items.delete': [{ data: [{ id: 'c1' }] }] });
    await expect(deleteChecklistItem(removed.client, 'c1')).resolves.toBeUndefined();
  });
});

describe('ChecklistScreen', () => {
  function baseProps(overrides: Partial<ChecklistScreenProps> = {}): ChecklistScreenProps {
    return {
      destination: 'Switzerland',
      items: [
        { id: 'c1', label: 'Passport', done: true, position: 0 },
        { id: 'c2', label: 'Insurance', done: false, position: 1 },
      ],
      busyIds: new Set(),
      newLabel: '',
      onNewLabelChange: jest.fn(),
      newLabelError: null,
      adding: false,
      onAdd: jest.fn(),
      onToggle: jest.fn(),
      onRemove: jest.fn(),
      errorMessage: null,
      onBack: jest.fn(),
      ...overrides,
    };
  }

  it('shows progress and each item’s state, and toggles on tap', async () => {
    const onToggle = jest.fn();
    await renderScreen(<ChecklistScreen {...baseProps({ onToggle })} />);
    expect(screen.getByText('1 of 2 done')).toBeTruthy();
    expect(screen.getByTestId('checklist-toggle-c1').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('checklist-toggle-c2').props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(screen.getByTestId('checklist-toggle-c2'));
    expect(onToggle).toHaveBeenCalledWith('c2');
  });

  it('ignores taps on an item that is still saving', async () => {
    const onToggle = jest.fn();
    await renderScreen(<ChecklistScreen {...baseProps({ onToggle, busyIds: new Set(['c2']) })} />);
    await fireEvent.press(screen.getByTestId('checklist-toggle-c2'));
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('removes an item only on a second tap', async () => {
    const onRemove = jest.fn();
    await renderScreen(<ChecklistScreen {...baseProps({ onRemove })} />);
    await fireEvent.press(screen.getByTestId('checklist-remove-c1'));
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByText('Tap to remove')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('checklist-remove-c1'));
    expect(onRemove).toHaveBeenCalledWith('c1');
  });

  it('adds an item and shows its error, with an empty state when there are none', async () => {
    const onAdd = jest.fn();
    await renderScreen(<ChecklistScreen {...baseProps({ items: [], onAdd, newLabelError: 'Enter an item.' })} />);
    expect(screen.getByText('Nothing on the checklist yet.')).toBeTruthy();
    expect(screen.queryByTestId('checklist-progress')).toBeNull();
    expect(screen.getByText('Enter an item.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('checklist-add'));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
