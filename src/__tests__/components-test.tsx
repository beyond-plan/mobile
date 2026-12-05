import { fireEvent, render, screen } from '@testing-library/react-native';
import { Bell, House, Layers2 } from '@/components/ui/icons';

import {
  AppText,
  DaySelector,
  IconButton,
  ProgressBar,
  ProgressRing,
  SegmentedFilter,
  ShortcutTile,
  TabBar,
  Wordmark,
  type TextVariant,
} from '@/components/ui';

describe('shared UI components', () => {
  it('IconButton without onPress is presentational (not announced as a button)', async () => {
    await render(<IconButton icon={Bell} accessibilityLabel="Notifications" testID="bell" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('IconButton with onPress is a labelled button', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon={Bell} accessibilityLabel="Notifications" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Notifications' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ShortcutTile is presentational unless onPress is given', async () => {
    await render(<ShortcutTile icon={House} title="Expenses" helper="Split & settle" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('ProgressRing exposes a text equivalent and clamped value', async () => {
    await render(<ProgressRing value={1.4} label="140%" accessibilityLabel="Over budget, 140 percent spent" />);
    const ring = screen.getByLabelText('Over budget, 140 percent spent');
    expect([ring.props['aria-valuemin'], ring.props['aria-valuemax'], ring.props['aria-valuenow']]).toEqual([0, 100, 100]);
    expect(screen.getByText('140%')).toBeTruthy();
  });

  it('ProgressBar clamps negative values to 0', async () => {
    await render(<ProgressBar value={-0.2} accessibilityLabel="budget used" />);
    expect(screen.getByLabelText('budget used').props['aria-valuenow']).toBe(0);
  });

  it('SegmentedFilter marks the selected option and reports changes', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedFilter
        options={[
          { key: 'all', label: 'All Trips' },
          { key: 'active', label: 'Active' },
        ]}
        value="all"
        onChange={onChange}
        accessibilityLabel="Trip status"
      />
    );
    expect(screen.getByRole('tab', { selected: true })).toBe(screen.getByTestId('filter-all'));
    await fireEvent.press(screen.getByTestId('filter-active'));
    expect(onChange).toHaveBeenCalledWith('active');
  });

  it('SegmentedFilter without onChange is presentational (no roles, no press handling)', async () => {
    await render(
      <SegmentedFilter
        options={[
          { key: 'all', label: 'All Trips' },
          { key: 'active', label: 'Active' },
        ]}
        value="all"
        accessibilityLabel="Trip status filter"
      />
    );
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('tablist')).toHaveLength(0);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(String(screen.getByTestId('filter-all').props.className)).toContain('bg-ivory-primary');
  });

  it('DaySelector reports the selected day', async () => {
    const onSelect = jest.fn();
    await render(
      <DaySelector
        days={[
          { key: 'a', weekday: 'Tue', date: 'Jun 10' },
          { key: 'b', weekday: 'Wed', date: 'Jun 11' },
        ]}
        selectedKey="a"
        onSelect={onSelect}
      />
    );
    await fireEvent.press(screen.getByTestId('day-b'));
    expect(onSelect).toHaveBeenCalledWith('b');
  });

  it('TabBar shows exactly the supplied tabs with labels', async () => {
    const onSelect = jest.fn();
    await render(
      <TabBar
        items={[
          { key: 'home', label: 'Home', icon: House },
          { key: 'budget', label: 'Budget', icon: Layers2 },
        ]}
        activeKey="home"
        onSelect={onSelect}
      />
    );
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(screen.getByRole('tab', { selected: true })).toBe(screen.getByTestId('tab-home'));
    await fireEvent.press(screen.getByTestId('tab-budget'));
    expect(onSelect).toHaveBeenCalledWith('budget');
  });

  it('DaySelector gives every day card the same width (5 visible fill the row)', async () => {
    await render(
      <DaySelector
        days={['a', 'b', 'c', 'd', 'e', 'f'].map((k, i) => ({ key: k, weekday: `D${i}`, date: `Jun 1${i}` }))}
        selectedKey="a"
        onSelect={() => {}}
      />
    );
    await fireEvent(screen.getByTestId('day-selector'), 'layout', { nativeEvent: { layout: { width: 353 } } });
    const widths = ['a', 'b', 'c', 'd', 'e', 'f'].map((k) => {
      const flat = [screen.getByTestId(`day-${k}`).props.style].flat(Infinity) as ({ width?: number } | null)[];
      return flat.find((s) => s && typeof s.width === 'number')?.width;
    });
    // (353 - 4 gaps × 8) / 5 = 64.2 for every card, including the scrolled sixth.
    expect(new Set(widths)).toEqual(new Set([64.2]));
  });

  it('shortcut tiles and filter labels never truncate (no numberOfLines)', async () => {
    await render(
      <>
        <ShortcutTile icon={House} title="Documents" helper="Visas, tickets & more" />
        <SegmentedFilter
          options={[{ key: 'c', label: 'Completed (3)' }]}
          value="c"
          onChange={() => {}}
          accessibilityLabel="Trip status"
        />
      </>
    );
    for (const text of ['Documents', 'Visas, tickets & more', 'Completed (3)']) {
      expect(screen.getByText(text).props.numberOfLines).toBeUndefined();
    }
  });

  it('text variants use the approved weights', async () => {
    const expected: [TextVariant, string][] = [
      ['screenTitle', 'font-manrope-bold'],
      ['figureLarge', 'font-manrope-bold'],
      ['figure', 'font-manrope-bold'],
      ['sectionHeading', 'font-manrope-semibold'],
      ['cardHeading', 'font-manrope-semibold'],
      ['body', 'font-inter '],
      ['label', 'font-inter '],
      ['caption', 'font-inter '],
      ['control', 'font-inter-medium'],
      ['labelEmphasis', 'font-inter-semibold'],
    ];
    await render(
      <>
        {expected.map(([v]) => (
          <AppText key={v} variant={v} testID={v}>
            x
          </AppText>
        ))}
      </>
    );
    for (const [v, font] of expected) {
      expect(`${screen.getByTestId(v).props.className} `).toContain(font);
    }
  });

  it('pressed feedback applies opacity while pressed and clears on release', async () => {
    await render(<IconButton icon={Bell} accessibilityLabel="Notifications" onPress={() => {}} testID="btn" />);
    const opacityOf = () =>
      ([screen.getByTestId('btn').props.style].flat(Infinity) as ({ opacity?: number } | null)[]).find(
        (s) => s && typeof s.opacity === 'number'
      )?.opacity;
    expect(opacityOf()).toBeUndefined();
    await fireEvent(screen.getByTestId('btn'), 'pressIn', {});
    expect(opacityOf()).toBe(0.6);
    await fireEvent(screen.getByTestId('btn'), 'pressOut', {});
    expect(opacityOf()).toBeUndefined();
  });

  it('Wordmark shows the name and is announced as one heading, in both layouts', async () => {
    const result = await render(<Wordmark />);
    expect(screen.getByText('Jenny')).toBeTruthy();
    expect(screen.getByLabelText('Jenny')).toBeTruthy();
    await result.rerender(<Wordmark layout="stacked" />);
    expect(screen.getByText('Jenny')).toBeTruthy();
  });
});
