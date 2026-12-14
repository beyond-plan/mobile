/**
 * Accessibility audit of every screen, with every control wired so it renders as interactive.
 * Rules and their limits: src/test-support/a11yAudit.ts.
 */
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AccessibilityInfo, Pressable, Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { budgetFixture } from '@/__fixtures__/budget';
import { homeFixture, SAMPLE_NEXT_TRIP_ID } from '@/__fixtures__/home';
import { itineraryFixtures } from '@/__fixtures__/itinerary';
import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { ForgotPasswordScreen } from '@/features/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/features/auth/ResetPasswordScreen';
import { SignInScreen, type SignInScreenProps } from '@/features/auth/SignInScreen';
import { BalancesScreen } from '@/features/balances/BalancesScreen';
import { BudgetScreen } from '@/features/budget/BudgetScreen';
import { ExpenseFormScreen, type ExpenseFormScreenProps } from '@/features/budget/ExpenseFormScreen';
import { TripBudgetScreen, type TripBudgetScreenProps } from '@/features/budget/TripBudgetScreen';
import { ChecklistScreen } from '@/features/checklist/ChecklistScreen';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { DocumentsScreen, type DocumentsScreenProps } from '@/features/documents/DocumentsScreen';
import { sampleReadiness } from '@/__fixtures__/readiness';
import { AlbumsScreen, type AlbumsScreenProps } from '@/features/photos/AlbumsScreen';
import { HomeScreen } from '@/features/home/HomeScreen';
import { InviteScreen } from '@/features/invites/InviteScreen';
import { JoinTripScreen } from '@/features/invites/JoinTripScreen';
import { ActivityFormScreen, type ActivityFormScreenProps } from '@/features/itinerary/ActivityFormScreen';
import { ItineraryScreen } from '@/features/itinerary/ItineraryScreen';
import { BudgetPlanScreen } from '@/features/budget/BudgetPlanScreen';
import { AboutScreen } from '@/features/legal/AboutScreen';
import { ReportProblemScreen } from '@/features/legal/ReportProblemScreen';
import { UpdateRequiredScreen } from '@/features/common/UpdateRequiredScreen';
import { HelpScreen } from '@/features/legal/HelpScreen';
import { EmergencyContactScreen } from '@/features/profile/EmergencyContactScreen';
import { EmergencyCardScreen } from '@/features/emergency/EmergencyCardScreen';
import { PollsScreen } from '@/features/polls/PollsScreen';
import { UpiIdScreen } from '@/features/profile/UpiIdScreen';
import { MyDocumentsScreen } from '@/features/profile/MyDocumentsScreen';
import { PassportScreen } from '@/features/profile/PassportScreen';
import { PhotoCreditsScreen } from '@/features/legal/PhotoCreditsScreen';
import { PrivacyPolicyScreen } from '@/features/legal/PrivacyPolicyScreen';
import { DeleteAccountScreen } from '@/features/profile/DeleteAccountScreen';
import { EditProfileScreen } from '@/features/profile/EditProfileScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { TravellersScreen } from '@/features/travellers/TravellersScreen';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';
import { CreateTripScreen, type CreateTripScreenProps } from '@/features/trips/CreateTripScreen';
import { DeleteTripScreen } from '@/features/trips/DeleteTripScreen';
import { TripsScreen } from '@/features/trips/TripsScreen';
import { ONBOARDING_PAGES } from '@/content/onboarding';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { AnnouncedText, CalendarMonth, DateInput } from '@/components/ui';
import { auditAccessibility } from '@/test-support/a11yAudit';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const fn = () => jest.fn();

async function audit(ui: ReactElement): Promise<string[]> {
  const result = await render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
  return auditAccessibility(result.root!);
}

const signIn = (o: Partial<SignInScreenProps> = {}): SignInScreenProps => ({
  mode: 'sign-in', onModeChange: fn(), displayName: '', onDisplayNameChange: fn(), email: '', onEmailChange: fn(),
  password: '', onPasswordChange: fn(), onSubmit: fn(), submitting: false, onGooglePress: fn(), googleSubmitting: false,
  onForgotPassword: fn(), errorMessage: null, confirmationPendingEmail: null, onResendConfirmation: fn(),
  resendingConfirmation: false, onDismissConfirmationPending: fn(), resendSuccessMessage: null, ...o,
});

const createTrip = (o: Partial<CreateTripScreenProps> = {}): CreateTripScreenProps => ({
  destinationQuery: '', onDestinationQueryChange: fn(), destinationConfirmed: false, onSelectDestination: fn(),
  onChangeDestination: fn(), startDate: '', onStartDateChange: fn(), endDate: '', onEndDateChange: fn(),
  budgetAmount: '', onBudgetAmountChange: fn(), currency: 'INR', onCurrencyChange: fn(), fieldErrors: null,
  errorMessage: null, submitting: false, onSubmit: fn(), onBack: fn(), ...o,
});

const activityForm = (o: Partial<ActivityFormScreenProps> = {}): ActivityFormScreenProps => ({
  mode: 'add', destination: 'Switzerland', tripDateRange: 'Jun 10 – Jun 20', kind: 'flight', onKindChange: fn(),
  title: '', onTitleChange: fn(), subtitle: '', onSubtitleChange: fn(), date: '2026-06-10', onDateChange: fn(),
  time: '', onTimeChange: fn(), fieldErrors: null, errorMessage: null, submitting: false, onSubmit: fn(), onBack: fn(), ...o,
});

const tripBudget = (o: Partial<TripBudgetScreenProps> = {}): TripBudgetScreenProps => ({
  locale: 'en-IN', destination: 'Switzerland', currency: 'INR', allocatedMinor: 5_000_000, spentMinor: 1_250_000,
  expenses: [
    { id: 'mine', description: 'Train tickets', dateLabel: 'Jun 10', amountMinor: 1_000_000, canOpen: true },
    { id: 'theirs', description: 'Lunch', dateLabel: 'Jun 11', amountMinor: 250_000, canOpen: false },
  ],
  onBack: fn(), onAddExpense: fn(), onOpenExpense: fn(),
  budgetEdit: { editing: false, draft: '50000', error: null, saving: false, onStart: fn(), onDraftChange: fn(), onSave: fn(), onCancel: fn() },
  ...o,
});

const expenseForm = (o: Partial<ExpenseFormScreenProps> = {}): ExpenseFormScreenProps => ({
  mode: 'add', destination: 'Switzerland', currency: 'INR', amount: '', onAmountChange: fn(), description: '',
  onDescriptionChange: fn(), spentOn: '2026-06-10', onSpentOnChange: fn(), fieldErrors: null, errorMessage: null,
  submitting: false, onSubmit: fn(), onBack: fn(), ...o,
});

const documents = (o: Partial<DocumentsScreenProps> = {}): DocumentsScreenProps => ({
  destination: 'Switzerland',
  readiness: sampleReadiness('Switzerland'), readyBusyKeys: new Set(), onToggleReady: fn(), onOpenSource: fn(), onToggleShare: fn(),
  documents: [
    { id: 'mine', title: 'Passport scan', details: 'PDF · 1.2 MB · Jun 1', canDelete: true, shared: false, canShare: true },
    { id: 'theirs', title: 'Hotel booking', details: 'Photo · 300 KB · Jun 2', canDelete: false, shared: true, canShare: false },
  ],
  pending: null, picking: false, uploading: false, busyIds: new Set(), errorMessage: null, onPick: fn(),
  onPendingTitleChange: fn(), onUpload: fn(), onCancelUpload: fn(), onOpen: fn(), onDelete: fn(), onBack: fn(), ...o,
});

const albums = (o: Partial<AlbumsScreenProps> = {}): AlbumsScreenProps => ({
  destination: 'Switzerland',
  albums: [
    { id: 'mine', title: 'Day 1', details: 'Google Photos · Jun 1', canDelete: true },
    { id: 'theirs', title: 'Beach', details: 'iCloud · Jun 2', canDelete: false },
  ],
  url: '', title: '', urlError: null, titleError: null, saving: false, busyIds: new Set(), errorMessage: null,
  onUrlChange: fn(), onTitleChange: fn(), onAdd: fn(), onOpen: fn(), onDelete: fn(), onBack: fn(), ...o,
});

const itineraryDays = [
  { key: 'd1', weekday: 'Wed', date: 'Jun 10', isoDate: '2026-06-10', budget: null, activities: [
    { id: 'a1', time: '08:00 am', title: 'Flight', kind: 'flight' as const },
    { id: 'a2', time: '01:00 pm', title: 'Lunch', kind: 'food' as const },
  ] },
  { key: 'd2', weekday: 'Thu', date: 'Jun 11', isoDate: '2026-06-11', budget: null, activities: [] },
];

const screens: [string, () => ReactElement][] = [
  ['Sign in', () => <SignInScreen {...signIn()} />],
  ['Create account', () => <SignInScreen {...signIn({ mode: 'create-account' })} />],
  ['Sign in: confirmation pending', () => <SignInScreen {...signIn({ confirmationPendingEmail: 'a@b.com' })} />],
  ['Forgot password', () => <ForgotPasswordScreen email="" onEmailChange={fn()} onSubmit={fn()} submitting={false} errorMessage={null} successMessage={null} onBackToSignIn={fn()} />],
  ['Reset password', () => <ResetPasswordScreen email="a@b.com" code="" onCodeChange={fn()} newPassword="" onNewPasswordChange={fn()} onSubmit={fn()} submitting={false} errorMessage={null} />],
  ['Home', () => <HomeScreen {...homeFixture} onOpenItinerary={fn()} onPlanTrip={fn()} onOpenTrip={fn()} onViewAllTrips={fn()} onOpenDocuments={fn()} onOpenBudget={fn()} onOpenProfile={fn()} />],
  ['Home: no trips yet', () => <HomeScreen {...homeFixture} nextTrip={null} trips={[]} upcomingTripCount={0} globalBudget={null} onPlanTrip={fn()} onJoinTrip={fn()} onOpenProfile={fn()} />],
  ['Onboarding', () => <OnboardingScreen pages={ONBOARDING_PAGES} onFinish={fn()} />],
  ['Expense: add with invite prompt', () => <ExpenseFormScreen {...expenseForm({ onInviteFriends: fn() })} />],
  ['Trips: list', () => <TripsScreen trips={[{ id: 't1', destination: 'Paris', dateRange: 'Jun 1 – Jun 5' }, { id: 't2', destination: 'Dubai', dateRange: 'Jul 1 – Jul 5' }]} errorMessage={null} onCreateTrip={fn()} onRetry={fn()} onJoinTrip={fn()} onOpenTrip={fn()} />],
  ['Trips: empty', () => <TripsScreen trips={[]} errorMessage={null} onCreateTrip={fn()} onRetry={fn()} onJoinTrip={fn()} onOpenTrip={fn()} />],
  ['Trips: error', () => <TripsScreen trips={null} errorMessage="Couldn't load." onCreateTrip={fn()} onRetry={fn()} onJoinTrip={fn()} onOpenTrip={fn()} />],
  ['Date picker', () => <><DateInput label="Date" value="2026-06-10" open onToggle={fn()} error="Select a date." testID="d" /><CalendarMonth value="2026-06-10" min="2026-06-08" max="2026-07-20" onSelect={fn()} testID="c" /></>],
  ['Travellers', () => <TravellersScreen destination="Dubai" travellers={[{ id: 'a', name: 'Asha', photoUrl: 'https://example.invalid/a.jpg', isOwner: true, isMe: true, rsvp: 'in', joinedLabel: 'Jun 1, 2026' }, { id: 'b', name: 'Ben', photoUrl: null, isOwner: false, isMe: false, joinedLabel: 'Jun 2, 2026' }]} working={false} errorMessage="Couldn't remove Ben." onInvite={fn()} onAnswer={fn()} onRemind={fn()} onRemove={fn()} onLeave={fn()} onBack={fn()} />],
  ['Edit trip', () => <CreateTripScreen {...createTrip({ title: 'Edit trip', submitLabel: 'Save changes', destinationQuery: 'Dubai', destinationConfirmed: true, currencyLockedMessage: 'Locked.', onDeleteTrip: fn() })} />],
  ['Delete trip', () => <DeleteTripScreen destination="Dubai" otherTravellerCount={2} deleting={false} errorMessage="Couldn't delete." onDelete={fn()} onBack={fn()} />],
  ['Create trip', () => <CreateTripScreen {...createTrip()} />],
  ['Edit trip: with Plan B', () => <CreateTripScreen {...createTrip({ destinationQuery: 'Dubai', destinationConfirmed: true, planB: { value: '', onChange: fn() }, onDeleteTrip: fn() })} />],
  ['Create trip: suggestions', () => <CreateTripScreen {...createTrip({ destinationQuery: 's' })} />],
  ['Create trip: destination chosen', () => <CreateTripScreen {...createTrip({ destinationQuery: 'Dubai', destinationConfirmed: true })} />],
  ['Trip overview', () => <TripOverviewScreen {...tripOverviewFixtures[SAMPLE_NEXT_TRIP_ID]} onBack={fn()} onAddActivity={fn()} onOpenItinerary={fn()} onOpenBudget={fn()} onOpenChecklist={fn()} onOpenDocuments={fn()} onInvite={fn()} onEditTrip={fn()} onOpenTravellers={fn()} />],
  ['Itinerary', () => <ItineraryScreen locale="en-IN" days={itineraryDays} initialDayKey="d1" planB={null} onBack={fn()} onAddActivity={fn()} onOpenActivity={fn()} />],
  ['Itinerary: sample with Plan B', () => <ItineraryScreen {...itineraryFixtures[SAMPLE_NEXT_TRIP_ID]} onBack={fn()} onAddActivity={fn()} onOpenActivity={fn()} />],
  ['Activity: add', () => <ActivityFormScreen {...activityForm()} />],
  ['Activity: edit', () => <ActivityFormScreen {...activityForm({ mode: 'edit', title: 'Flight', onDelete: fn() })} />],
  ['Budget', () => <BudgetScreen {...budgetFixture} onOpenTrip={fn()} onViewAllTrips={fn()} onSelectFilter={fn()} />],
  ['Trip budget', () => <TripBudgetScreen {...tripBudget()} />],
  ['Trip budget: planned', () => <TripBudgetScreen {...tripBudget({ onOpenPlan: fn(), categories: [{ key: 'food', label: 'Food', spentMinor: 150000, plannedMinor: 100000 }, { key: 'stay', label: 'Stay', spentMinor: 50000, plannedMinor: 300000 }, { key: 'uncategorised', label: 'Not categorised', spentMinor: 20000, plannedMinor: 0 }], pace: { state: 'during', day: 3, days: 7, daysLeft: 5, leftMinor: 5000000, dailyAllowanceMinor: 1000000, status: 'fast' } })} />],
  ['Trip budget: editing the budget', () => <TripBudgetScreen {...tripBudget({ budgetEdit: { ...tripBudget().budgetEdit!, editing: true } })} />],
  ['Expense: add', () => <ExpenseFormScreen {...expenseForm()} />],
  ['Expense: paid in another currency', () => <ExpenseFormScreen {...expenseForm({ amount: '50', foreign: { value: { currency: 'USD', rate: '83.5' }, onToggle: fn(), onCurrencyChange: fn(), onRateChange: fn(), convertedLabel: '₹4,175' } })} />],
  ['Expense: add with category', () => <ExpenseFormScreen {...expenseForm({ category: 'food', onCategoryChange: fn() })} />],
  ['Expense: edit', () => <ExpenseFormScreen {...expenseForm({ mode: 'edit', amount: '100', description: 'Taxi', onDelete: fn() })} />],
  [
    'Expense: split',
    () => (
      <ExpenseFormScreen
        {...expenseForm({
          split: {
            people: [{ id: 'a', name: 'Asha (you)' }, { id: 'b', name: 'Ben' }],
            value: { paidBy: 'a', between: ['a', 'b'] },
            shareLabels: new Map([['a', '₹50'], ['b', '₹50']]),
            onToggleSplit: fn(),
            onPaidByChange: fn(),
            onToggleMember: fn(),
          },
        })}
      />
    ),
  ],
  [
    'Balances',
    () => (
      <BalancesScreen
        destination="Paris"
        started
        people={[{ id: 'a', name: 'Asha (you)', summary: 'You owe ₹50' }]}
        payments={[{ key: 'a-b', text: 'You pay Ben ₹50', canMark: true }]}
        repayments={[{ id: 'r1', text: 'You paid Ben ₹10', dateLabel: '5 Dec 2026', canUndo: true }]}
        working={false}
        errorMessage={null}
        onMarkPaid={fn()}
        onUndo={fn()}
        onBack={fn()}
      />
    ),
  ],
  ['Expense: view', () => <ExpenseFormScreen {...expenseForm({ mode: 'view', amount: '100', description: 'Taxi', onDelete: fn() })} />],
  ['Checklist', () => <ChecklistScreen destination="Switzerland" items={[{ id: 'c1', label: 'Passport', done: true, position: 0 }, { id: 'c2', label: 'Insurance', done: false, position: 1 }]} busyIds={new Set()} newLabel="" onNewLabelChange={fn()} newLabelError={null} adding={false} onAdd={fn()} onToggle={fn()} onRemove={fn()} errorMessage={null} onBack={fn()} />],
  ['Documents: ready to go', () => <DocumentsScreen {...documents()} />],
  ['Documents: my files', () => <DocumentsScreen {...documents({ initialTab: 'files' })} />],
  ['Documents: saved on phone', () => <DocumentsScreen {...documents({ initialTab: 'files', offline: { savedIds: new Set(['mine']), onToggle: fn() } })} />],
  ['Documents: ready to go, beach trip', () => <DocumentsScreen {...documents({ readiness: sampleReadiness('Maldives') })} />],
  ['Photos', () => <AlbumsScreen {...albums()} />],
  ['Photos: empty with errors', () => <AlbumsScreen {...albums({ albums: [], urlError: 'Paste the album link.', errorMessage: 'Nope' })} />],
  ['Documents: naming an upload', () => <DocumentsScreen {...documents({ initialTab: 'files', pending: { fileName: 'ticket.pdf', details: 'PDF · 1.2 MB', title: 'Ticket', titleError: null } })} />],
  ['Invite: no link yet', () => <InviteScreen destination="Switzerland" link={null} expiresLabel={null} working={false} errorMessage={null} onCreate={fn()} onShare={fn()} onReset={fn()} onBack={fn()} />],
  ['Invite: link', () => <InviteScreen destination="Switzerland" link="tomo://invite/x" expiresLabel="Dec 10" working={false} errorMessage={null} onCreate={fn()} onShare={fn()} onReset={fn()} onBack={fn()} />],
  ['Join trip: paste a link', () => <JoinTripScreen fromLink={false} pastedLink="" onPastedLinkChange={fn()} signedIn joining={false} errorMessage={null} onJoin={fn()} onSignIn={fn()} onBack={fn()} />],
  ['Join trip: preview', () => <JoinTripScreen fromLink preview={{ destination: 'Goa', startDate: '2027-01-12', endDate: '2027-01-16', inviterName: 'Asha', going: 4 }} pastedLink="" onPastedLinkChange={fn()} signedIn={false} joining={false} errorMessage={null} onJoin={fn()} onSignIn={fn()} onBack={fn()} />],
  ['Join trip: dead link', () => <JoinTripScreen fromLink preview="gone" pastedLink="" onPastedLinkChange={fn()} signedIn={false} joining={false} errorMessage={null} onJoin={fn()} onSignIn={fn()} onBack={fn()} />],
  ['Join trip: signed out', () => <JoinTripScreen fromLink pastedLink="" onPastedLinkChange={fn()} signedIn={false} joining={false} errorMessage={null} onJoin={fn()} onSignIn={fn()} onBack={fn()} />],
  ['Profile', () => <ProfileScreen onSignOut={fn()} signingOut={false} errorMessage={null} onOpenPrivacy={fn()} onDeleteAccount={fn()} />],
  ['Profile with card', () => <ProfileScreen profile={{ name: 'Asha Rao', email: 'asha@example.invalid', photoUrl: null }} onEditProfile={fn()} onSignOut={fn()} signingOut={false} errorMessage={null} onOpenPrivacy={fn()} onDeleteAccount={fn()} />],
  ['Profile: not loaded', () => <ProfileScreen profileError="Couldn't load your profile." onRetryProfile={fn()} onSignOut={fn()} signingOut={false} errorMessage={null} />],
  ['Edit profile', () => <EditProfileScreen name="Asha" onNameChange={fn()} nameError="Enter your name." email="asha@example.invalid" photoUrl="https://example.invalid/a.jpg" onChoosePhoto={fn()} onRemovePhoto={fn()} preparingPhoto={false} saving={false} errorMessage="Couldn't save." onSave={fn()} onBack={fn()} />],
  ['Delete account', () => <DeleteAccountScreen confirmation="DELETE" onConfirmationChange={fn()} canDelete deleting={false} errorMessage={null} onDelete={fn()} onBack={fn()} />],
  ['Privacy policy', () => <PrivacyPolicyScreen onBack={fn()} />],
  ['Profile with sections', () => <ProfileScreen profile={{ name: 'Asha Rao', email: 'asha@example.invalid', photoUrl: null }} stats={{ trips: 2, countries: 1, cities: 2, daysAway: 9, flags: ['🇮🇳'] }} onOpenTrailStamps={fn()} onEditProfile={fn()} onSignOut={fn()} signingOut={false} errorMessage={null} onOpenMyDocuments={fn()} onOpenEmergencyContact={fn()} onOpenIntro={fn()} onOpenHelp={fn()} onOpenAbout={fn()} onOpenPrivacy={fn()} onDeleteAccount={fn()} />],
  ['Passport', () => <PassportScreen country="India" onCountryChange={fn()} expiresOn="2031-04-18" onExpiresOnChange={fn()} errors={{}} saving={false} errorMessage="Couldn't save." onSave={fn()} onBack={fn()} />],
  ['My documents', () => <MyDocumentsScreen trips={[{ tripId: 't1', destination: 'Goa', dates: 'Jun 1 – Jun 5', done: 3, total: 12, files: 1 }]} onOpenTrip={fn()} general={{ documents: [{ id: 'g1', title: 'Passport', category: 'identity', details: 'PDF · 1 KB · Jun 10' }], pending: null, picking: false, uploading: false, busyIds: new Set(), notice: 'Added to Goa.', errorMessage: null, trips: [{ tripId: 't1', destination: 'Goa', dates: 'Jun 1 – Jun 5' }], onPick: fn(), onPendingTitleChange: fn(), onPendingCategoryChange: fn(), onUpload: fn(), onCancelUpload: fn(), onOpen: fn(), onDelete: fn(), onAddToTrip: fn() }} onBack={fn()} />],
  ['Emergency contact', () => <EmergencyContactScreen name="Asha" phone="123" onNameChange={fn()} onPhoneChange={fn()} bloodGroup="O+" onBloodGroupChange={fn()} medicalNotes="Peanut allergy" onMedicalNotesChange={fn()} shareContact shareMedical={false} onShareContactChange={fn()} onShareMedicalChange={fn()} errors={{}} saving={false} errorMessage={null} onSave={fn()} onBack={fn()} />],
  ['Polls', () => <PollsScreen destination="Goa" polls={[{ id: 'p1', question: 'Dinner?', closed: false, summary: '3 votes', canManage: true, options: [{ id: 'o1', label: 'Thai', detail: '1 vote', selected: false, winner: false }, { id: 'o2', label: 'Pizza', detail: '2 votes', selected: true, winner: false }] }, { id: 'p2', question: 'Boat trip?', closed: true, summary: 'Closed · 2 votes', canManage: true, options: [{ id: 'o3', label: 'Yes', detail: '2 votes', selected: true, winner: true }, { id: 'o4', label: 'No', detail: '0 votes', selected: false, winner: false }] }]} question="" onQuestionChange={fn()} options={['', '']} onOptionChange={fn()} onAddOption={fn()} errors={null} creating={false} busyIds={new Set()} errorMessage={null} onCreate={fn()} onVote={fn()} onClose={fn()} onDelete={fn()} onAddToItinerary={fn()} onBack={fn()} />],
  ['Emergency card', () => <EmergencyCardScreen name="Asha" info={{ name: 'Ravi', phone: '123', bloodGroup: 'O+', medicalNotes: 'Peanut allergy', shareContact: false, shareMedical: false }} country="Japan" health={[{ id: 'h1', title: 'Prescription', mimeType: 'application/pdf', storagePath: 'u/x' }]} savedHealthIds={new Set(['h1'])} onOpenHealth={fn()} onCountryChange={fn()} errorMessage={null} onCall={fn()} onEdit={fn()} onBack={fn()} />],
  ['UPI ID', () => <UpiIdScreen value="asha@okbank" onChange={fn()} saving={false} errorMessage={null} onSave={fn()} onBack={fn()} />],
  ['Budget plan', () => <BudgetPlanScreen locale="en-IN" destination="Goa" currency="INR" totalMinor={7000000} plannedMinor={3000000} values={{ stay: '30000' }} errors={null} canEdit saving={false} errorMessage={null} onChange={fn()} onSuggest={fn()} onSave={fn()} onBack={fn()} />],
  ['Help', () => <HelpScreen onBack={fn()} onEmailSupport={fn()} supportEmail="help@example.invalid" />],
  ['Help: report a problem', () => <HelpScreen onBack={fn()} onReportProblem={fn()} />],
  ['Report a problem', () => <ReportProblemScreen message="" onChange={fn()} error="Tell us what happened." sending={false} sent={false} errorMessage="Couldn't send." onSend={fn()} onBack={fn()} />],
  ['Report a problem: sent', () => <ReportProblemScreen message="x" onChange={fn()} sending={false} sent errorMessage={null} onSend={fn()} onBack={fn()} />],
  ['Update required', () => <UpdateRequiredScreen onUpdate={fn()} onEmergencyCard={fn()} />],
  ['About', () => <AboutScreen version="1.0.0" onBack={fn()} onOpenPrivacy={fn()} onOpenCredits={fn()} />],
  ['Photo credits', () => <PhotoCreditsScreen onBack={fn()} onOpenSource={fn()} credits={[{ place: 'Jaipur', author: 'A. Photographer', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:X.jpg' }]} />],
  ['Loading', () => <LoadingScreen title="Trip" testID="loading" />],
  ['Error', () => <ErrorScreen title="Trip" message="Couldn't load." actionLabel="Try again" onAction={fn()} testID="error" />],
];

describe('accessibility audit', () => {
  it.each(screens)('%s: every control is named, has a role and a 48 dp target; fields and images are labelled', async (_name, ui) => {
    expect(await audit(ui())).toEqual([]);
  });

  it('catches the problems it looks for (so a clean result means something)', async () => {
    const problems = await audit(
      <>
        <Pressable onPress={fn()} testID="bare">
          <Text>Go</Text>
        </Pressable>
        <Pressable onPress={fn()} accessibilityRole="button" testID="icon" style={{ minHeight: 48 }} />
        <Text onPress={fn()} accessibilityRole="link">
          Go
        </Text>
        <Pressable onPress={fn()} accessibilityRole="button" accessibilityLabel="Remove" style={{ minHeight: 48 }}>
          <Text>x</Text>
        </Pressable>
        <Pressable onPress={fn()} accessibilityRole="button" accessibilityLabel="Remove" style={{ minHeight: 48 }}>
          <Text>x</Text>
        </Pressable>
        <TextInput testID="field" />
        <Text testID="save-error">Couldn’t save.</Text>
      </>,
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        'control "Go" [bare] has no role',
        'control "Go" [bare] has no 48 dp touch height',
        'control [icon] has no name for screen readers',
        'icon-only control "(no name)" [icon] has no 48 dp touch width',
        'control "Go" has no 48 dp touch height',
        '2 button controls share the name "Remove"',
        'text field [field] has no label',
        "message [save-error] isn't announced to screen readers",
      ]),
    );
    // A link and an unroled control both called "Go" are announced differently: not a duplicate.
    expect(problems.some((p) => p.includes('share the name "Go"'))).toBe(false);
  });

  it('announces messages that appear after an action, without changing how they look', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    const result = await render(<AnnouncedText testID="msg">Couldn’t save. Try again.</AnnouncedText>);
    // jest-expo renders as iOS, which has no live regions, so the message is announced explicitly.
    expect(announce).toHaveBeenCalledWith('Couldn’t save. Try again.');
    // Android and web speak changes to a polite live region on their own.
    expect(result.getByTestId('msg').props.accessibilityLiveRegion).toBe('polite');

    // Clearing the message announces nothing.
    const calls = announce.mock.calls.length;
    await result.rerender(<AnnouncedText testID="msg">{null}</AnnouncedText>);
    expect(announce).toHaveBeenCalledTimes(calls);
    announce.mockRestore();
  });
});
