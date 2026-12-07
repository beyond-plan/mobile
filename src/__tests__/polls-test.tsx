import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { closePoll, createPoll, deletePoll, fetchPollsData, leadingOptions, validatePoll, votePoll } from '@/data/polls';
import { PollsScreen, type PollsScreenProps } from '@/features/polls/PollsScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('poll rules', () => {
  it('needs a question and 2 to 6 different options', () => {
    expect(validatePoll('Dinner?', ['Thai', 'Pizza'])).toBeNull();
    expect(validatePoll('', ['a', 'b'])?.question).toMatch(/question/);
    expect(validatePoll('x'.repeat(121), ['a', 'b'])?.question).toMatch(/120/);
    expect(validatePoll('Q', ['only one', '  '])?.options).toMatch(/at least 2/);
    expect(validatePoll('Q', ['a', 'b', 'c', 'd', 'e', 'f', 'g'])?.options).toMatch(/6/);
    expect(validatePoll('Q', ['Thai', ' thai '])?.options).toMatch(/different/);
    expect(validatePoll('Q', ['a', 'x'.repeat(81)])?.options).toMatch(/80/);
    expect(validatePoll('Q', ['a', '', 'b', ''])).toBeNull(); // blanks are ignored
  });

  it('finds the leaders, all of them when tied, none before any vote', () => {
    expect(leadingOptions([{ id: 'a', votes: 0 }, { id: 'b', votes: 0 }])).toEqual([]);
    expect(leadingOptions([{ id: 'a', votes: 2 }, { id: 'b', votes: 1 }])).toEqual(['a']);
    expect(leadingOptions([{ id: 'a', votes: 2 }, { id: 'b', votes: 2 }, { id: 'c', votes: 1 }])).toEqual(['a', 'b']);
  });
});

describe('poll data', () => {
  it('counts votes, finds your vote and the leaders', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 't', destination: 'Goa', owner_id: 'owner' } }],
      'trip_polls.select': [{ data: [{ id: 'p1', trip_id: 't', question: 'Dinner?', closed_at: null, created_by: 'me', created_at: '2026-06-10T10:00:00Z' }] }],
      'trip_poll_options.select': [{ data: [{ id: 'o1', poll_id: 'p1', label: 'Thai', position: 1 }, { id: 'o2', poll_id: 'p1', label: 'Pizza', position: 2 }] }],
      'trip_poll_votes.select': [{ data: [{ poll_id: 'p1', user_id: 'me', option_id: 'o2' }, { poll_id: 'p1', user_id: 'x', option_id: 'o2' }, { poll_id: 'p1', user_id: 'y', option_id: 'o1' }] }],
    });
    const data = await fetchPollsData(client, 't', 'me');
    expect(data.trip).toEqual({ id: 't', destination: 'Goa', ownerId: 'owner' });
    expect(data.polls[0]).toMatchObject({ question: 'Dinner?', closed: false, totalVotes: 3, myVote: 'o2', leaders: ['o2'], createdBy: 'me' });
    expect(data.polls[0].options).toEqual([{ id: 'o1', label: 'Thai', votes: 1 }, { id: 'o2', label: 'Pizza', votes: 2 }]);
  });

  it('asks for nothing more when there are no polls', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: { id: 't', destination: 'Goa', owner_id: 'o' } }],
      'trip_polls.select': [{ data: [] }],
    });
    expect((await fetchPollsData(client, 't', 'me')).polls).toEqual([]);
    expect(calls.map((c) => c.table)).not.toContain('trip_poll_options');
  });

  it('writes through the database functions with cleaned input', async () => {
    const created = fakeSupabase({ 'rpc.create_trip_poll': [{ data: 'p9' }] });
    expect(await createPoll(created.client, 't', '  Dinner?  ', [' Thai ', '', 'Pizza'])).toBe('p9');
    expect(created.calls[0].values).toEqual({ p_trip_id: 't', p_question: 'Dinner?', p_options: ['Thai', 'Pizza'] });
    const voted = fakeSupabase({});
    await votePoll(voted.client, 'p1', 'o2');
    expect(voted.calls[0]).toMatchObject({ op: 'vote_in_trip_poll', values: { p_poll_id: 'p1', p_option_id: 'o2' } });
    await closePoll(voted.client, 'p1');
    expect(voted.calls[1].op).toBe('close_trip_poll');
    await expect(votePoll(fakeSupabase({ 'rpc.vote_in_trip_poll': [{ error: { message: 'Not allowed.' } }] }).client, 'p1', 'o2')).rejects.toBeTruthy();
  });

  it('treats a delete that removed nothing as a failure', async () => {
    await expect(deletePoll(fakeSupabase({ 'trip_polls.delete': [{ data: [] }] }).client, 'p1')).rejects.toThrow('not removable');
    await deletePoll(fakeSupabase({ 'trip_polls.delete': [{ data: [{ id: 'p1' }] }] }).client, 'p1');
  });
});

describe('polls screen', () => {
  const card = (over = {}) => ({
    id: 'p1',
    question: 'Dinner?',
    closed: false,
    summary: '3 votes',
    options: [
      { id: 'o1', label: 'Thai', detail: '1 vote', selected: false, winner: false },
      { id: 'o2', label: 'Pizza', detail: '2 votes', selected: true, winner: true },
    ],
    canManage: true,
    ...over,
  });
  const props = (over: Partial<PollsScreenProps> = {}): PollsScreenProps => ({
    destination: 'Goa',
    polls: [card()],
    question: '',
    onQuestionChange: jest.fn(),
    options: ['', ''],
    onOptionChange: jest.fn(),
    onAddOption: jest.fn(),
    errors: null,
    creating: false,
    busyIds: new Set(),
    errorMessage: null,
    onCreate: jest.fn(),
    onVote: jest.fn(),
    onClose: jest.fn(),
    onDelete: jest.fn(),
    onAddToItinerary: jest.fn(),
    onBack: jest.fn(),
    ...over,
  });
  const show = (p: PollsScreenProps) =>
    render(
      <SafeAreaProvider initialMetrics={metrics}>
        <PollsScreen {...p} />
      </SafeAreaProvider>,
    );

  it('votes on an open poll', async () => {
    const p = props();
    await show(p);
    await fireEvent.press(screen.getByTestId('poll-option-o1'));
    expect(p.onVote).toHaveBeenCalledWith('p1', 'o1');
    expect(screen.getByTestId('poll-option-o2').props.accessibilityLabel).toContain('your vote');
  });

  it('asks twice before closing', async () => {
    const p = props();
    await show(p);
    await fireEvent.press(screen.getByTestId('poll-close-p1'));
    expect(p.onClose).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('poll-close-confirm-p1'));
    expect(p.onClose).toHaveBeenCalledWith('p1');
  });

  it('asks twice before deleting', async () => {
    const p = props();
    await show(p);
    await fireEvent.press(screen.getByTestId('poll-delete-p1'));
    expect(p.onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('poll-delete-confirm-p1'));
    expect(p.onDelete).toHaveBeenCalledWith('p1');
  });

  it('shows no manage buttons to people who did not start it', async () => {
    await show(props({ polls: [card({ canManage: false })] }));
    expect(screen.queryByTestId('poll-close-p1')).toBeNull();
    expect(screen.queryByTestId('poll-delete-p1')).toBeNull();
  });

  it('a closed poll cannot be voted on and offers the winner for the itinerary', async () => {
    const p = props({ polls: [card({ closed: true, summary: 'Closed · 3 votes', options: [{ id: 'o1', label: 'Thai', detail: '1 vote', selected: false, winner: false }, { id: 'o2', label: 'Pizza', detail: '2 votes', selected: true, winner: true }] })] });
    await show(p);
    await fireEvent.press(screen.getByTestId('poll-option-o1'));
    expect(p.onVote).not.toHaveBeenCalled();
    expect(screen.queryByTestId('poll-close-p1')).toBeNull();
    expect(screen.queryByTestId('poll-itinerary-o1')).toBeNull();
    await fireEvent.press(screen.getByTestId('poll-itinerary-o2'));
    expect(p.onAddToItinerary).toHaveBeenCalledWith('Pizza');
  });

  it('starts a poll, offers more options up to six, and shows problems', async () => {
    const p = props({ polls: [], errors: { question: 'Enter the question.', options: 'Add at least 2 options.' } });
    const view = await show(p);
    expect(screen.getByTestId('polls-empty')).toBeTruthy();
    expect(screen.getByText('Enter the question.')).toBeTruthy();
    expect(screen.getByTestId('polls-options-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('polls-add-option'));
    expect(p.onAddOption).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('polls-create'));
    expect(p.onCreate).toHaveBeenCalled();
    await view.rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <PollsScreen {...p} options={['a', 'b', 'c', 'd', 'e', 'f']} />
      </SafeAreaProvider>,
    );
    expect(screen.queryByTestId('polls-add-option')).toBeNull();
  });
});
