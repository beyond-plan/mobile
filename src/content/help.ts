/**
 * Help and support copy. SUPPORT_EMAIL is empty on purpose: the contact row stays hidden until a real
 * support address exists (needed for the store listing too). Do not invent one.
 */
export const SUPPORT_EMAIL = '';

export type HelpTopic = { question: string; answer: string };

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    question: 'How do I invite people to a trip?',
    answer: 'Open the trip, then People. Share the invite link; anyone who opens it and signs in joins the trip.',
  },
  {
    question: 'Who can see my documents?',
    answer:
      'Only you, unless you choose "Share with trip" on a file. The "Ready to go" ticks are visible to everyone on the trip so you can see who has prepared, but the files behind them are not.',
  },
  {
    question: 'What does "Ready to go" mean?',
    answer:
      'It is a checklist for your destination: ID and visa or permits, money, health and things to carry. Tick items as you sort them out. For visas and entry rules, always check the official source linked on the list.',
  },
  {
    question: 'Who can see my emergency info?',
    answer:
      'Only you, unless you turn on sharing. Under Profile, Emergency info, you can save a contact, your blood group and medical notes, and choose to share the contact and the medical details separately with the people on your trips. They appear on the Travellers screen. Both are off until you turn them on, and turning one off stops it at once. The Emergency card (on a trip, or under Emergency info) shows local emergency numbers, your contact and, after a tap, your medical details, to whoever is helping you; it needs your phone unlocked. If you travel alone, nobody else can see your info in the app, so also fill in your phone’s own Medical ID (Emergency information), which works from the lock screen.',
  },
  {
    question: 'Something isn’t working. What do I do?',
    answer: 'Tap Report a problem below and tell us what happened. We get your message with the app version, phone type and the last error, not your trips or documents.',
  },
  {
    question: 'How do I share trip photos?',
    answer: 'Open the trip, then Photos, and add a link to a shared album from Google Photos, iCloud, Dropbox, OneDrive or similar. Tomo stores the link, not the pictures.',
  },
  {
    question: 'How do I split a bill?',
    answer: 'Add an expense on the trip and choose who it is split between. Budget shows who owes whom, and you can record repayments.',
  },
  {
    question: 'How do I plan a budget by category?',
    answer:
      'Open the trip budget, set a total, then tap Budget plan. Choose how much goes to stay, food, transport and the rest, or tap Suggest a split for a starting point. Pick a category when you add an expense and the budget shows spent against planned for each one.',
  },
  {
    question: 'Can I use a destination that is not in the list?',
    answer: 'Yes. Type any place when you create a trip. It gets a general travel photo and the general checklist.',
  },
  {
    question: 'Can I use Tomo without internet?',
    answer:
      'You can read your trips, itinerary, checklist and budget without a connection: Tomo shows the last copy it saved and tells you so. Adding or changing things needs a connection. For tickets and visas, tap "Save on phone" on a file in Documents and it opens even with no signal.',
  },
  {
    question: 'How do I delete my account?',
    answer: 'Profile, then Delete account. This removes your account and your private documents. It cannot be undone.',
  },
];
