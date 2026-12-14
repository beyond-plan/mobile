/**
 * Tomo privacy policy — DRAFT (2026-12-03). Not legal advice: have it reviewed before publishing.
 *
 * This file is the only copy of the text: the in-app Privacy screen and the public website
 * (scripts/build-site.mjs) both read it. It describes what the app actually does as of this date (see
 * docs/legal/README.md for how each statement maps to the code). Update it whenever the app starts
 * collecting or sharing something new (e.g. when crash reporting or an email provider is added).
 */

/**
 * The details only the operator can supply. Replace each [BLANK] here; the policy, the app and the
 * website all pick it up. The website refuses to publish while any is left.
 */
export const POLICY_DETAILS = {
  effectiveDate: '[EFFECTIVE DATE]',
  operatorName: '[OPERATOR NAME]',
  country: '[COUNTRY]',
  contactEmail: '[CONTACT EMAIL]',
  emailProvider: 'Supabase, our sign-in provider,',
  deletionPeriod: '30 days',
  rightsUnderLaw: 'These rights come from India’s Digital Personal Data Protection Act, 2023 and, if you are in the EU or the UK, from the GDPR. You can also complain to your local data protection authority',
  minimumAge: '13',
};

const D = POLICY_DETAILS;

export type PolicySection = { heading: string; paragraphs: readonly string[] };

export const PRIVACY_POLICY_TITLE = 'Privacy policy';
export const PRIVACY_POLICY_EFFECTIVE = `Effective ${D.effectiveDate}`;

export const PRIVACY_POLICY: readonly PolicySection[] = [
  {
    heading: 'Who we are',
    paragraphs: [
      `Tomo is a travel planning app run by ${D.operatorName}, ${D.country}. In this policy, "we" means ${D.operatorName}. Contact us about privacy at ${D.contactEmail}.`,
    ],
  },
  {
    heading: 'What we collect',
    paragraphs: [
      'Your account: your email address, the display name you choose, a profile photo if you add one, and your password. Passwords are stored only in a scrambled (hashed) form by our sign-in provider; we can never see them.',
      'If you sign in with Google: your name, email address and profile picture link from your Google account. We ask Google for nothing else; we don\'t get access to your Gmail, contacts or files.',
      'What you add to trips: destinations, dates, budgets and currency, backup-plan notes, itinerary activities, expenses (amounts, descriptions, dates and categories, and who paid and shares them), the trip’s planned budget by category, repayments you record, polls you start and the votes you cast (people on the trip can see who voted for what), checklist items, documents you upload (for example tickets, bookings, passport or visa copies), the "ready to go" items you tick for a trip, and links to shared photo albums (we store only the link and the name you give it, not the photos), along with who added each item and when. If you add emergency info under Profile (a contact’s name and phone number, and optionally your blood group and medical notes), it is kept on your profile and only you can see it, unless you turn on sharing. Blood group and medical notes are health information, so they are shared only if you separately choose to, and the contact is shared only if you choose to; each switch is off by default and turning it off takes effect at once. What you share is shown only to people on the same trips as you, while you are on that trip. If you add a UPI ID under Profile, it is kept on your profile and is shown only to people on the same trip as you, so they can pay you when you settle up; remove it any time.',
      'General documents: if you add files under My documents, General (for example a passport or ID copy, insurance papers or health records), they are stored privately for your account only. Nobody else can see them, including people on your trips, unless you add a copy to a trip yourself. A copy you add to a trip is private to you until you choose to share it. They are deleted when you delete your account. Documents you give the Health type (such as a prescription or doctor’s letter) are health information: they are shown only to you, on your Emergency card, and can be kept on your phone so they open without a connection. We record the date you agreed to the notice shown before your first health document.',
      'Passport details: if you add your passport country and expiry date under Profile, Passport, they are kept on your profile and only you can see them. They are used only to show entry hints and passport warnings for your own trips. They are not shown to anyone on your trips, and they are deleted when you delete your account.',
      'Trail Stamps: the page under Profile shows the countries and cities of your finished trips, which it works out from trips you are on. If you add places you have been (under Trail Stamps, Add a place I’ve been) we keep the country, and the city and year if you give them. Only you can see this page and these places. They are not shown to anyone on your trips, and they are deleted when you delete your account.',
      'Trip membership and invites: which trips you belong to, and the invite links created for them.',
      'Your answer to "Are you coming?" on a trip (in, maybe or can’t go), which everyone on that trip can see.',
      'Which itinerary activities you have joined or skipped, which everyone on that trip can see.',
      'Problem reports and error records: if you use "Report a problem", we keep your message with your account, the app version, phone type and the last error. When something fails while you are signed in, the app also records the type of error, a code, the screen it happened on, the app version and phone type, so we can fix it. These records do not include your trips, documents or what you typed, and are deleted after 90 days. Reports are kept until you delete your account.',
      'Technical records: our hosting provider keeps standard server logs, which include IP addresses and the time of sign-ins and requests, to keep the service running and secure.',
    ],
  },
  {
    heading: 'What we don\'t do',
    paragraphs: [
      'We don\'t sell your data, show ads, or use advertising or analytics trackers. We do not track how you use the app, and error records are kept in our own database, not sent to a crash-reporting company.',
    ],
  },
  {
    heading: 'How we use it',
    paragraphs: [
      'Only to run Tomo for you: to sign you in, store and show your trips, let the people you invite plan with you, and send account emails such as sign-up confirmation and password resets.',
    ],
  },
  {
    heading: 'Who can see your trip data',
    paragraphs: [
      'Everyone who is a member of a trip can see that trip\'s details, itinerary, expenses, checklist, photo album links and which "ready to go" items each traveller has ticked (a tick shows only that the item is done, never a document). Documents you upload are private: only you can open them, unless you choose to share one with the trip. Anyone who has a trip\'s working invite link can see, even without signing in, the destination, the dates, the first name of the person who invited them and how many people are going. People join a trip only through an invite link that a member shares, so only share links with people you trust. An invite link works for 7 days, or until a member resets it or the trip\'s Trail Captain removes someone.',
      'Members of a trip can see each other\'s display name and profile photo. They cannot see your email address or your other trips.',
      'The Trail Captain of a trip (the person who created it, or who took it over) can remove other members, and you can leave a trip. The expenses and shared documents you added stay with the trip.',
    ],
  },
  {
    heading: 'Service providers',
    paragraphs: [
      'Supabase hosts our database, file storage and sign-in. Your data is stored in its Mumbai, India (ap-south-1) region.',
      'Google provides Google sign-in, if you choose to use it.',
      `${D.emailProvider} sends our account emails.`,
      'These providers process data only on our behalf and under their own security commitments.',
    ],
  },
  {
    heading: 'How we protect it',
    paragraphs: [
      'Data travels encrypted (HTTPS). Access rules in our database let you reach only your own account and the trips you belong to. Uploaded documents are stored privately and opened only through links that expire after one minute. To work without a connection, the app keeps a saved copy of the trip details you have viewed on your phone, copies of any documents you choose to "Save on phone", and any ticks or new expenses you make with no connection until they can be sent; these stay in the app’s private storage and are deleted when you sign out or delete your account. Profile photos are stored privately too, opened through links that expire after an hour, and shrunk in the app before upload, which removes details such as where the picture was taken.',
    ],
  },
  {
    heading: 'How long we keep it',
    paragraphs: [
      `We keep your data while your account exists. You can delete your account at any time in the app, under Profile → Delete account. It takes effect straight away. If you can't use the app, email ${D.contactEmail} and we will delete it within ${D.deletionPeriod}.`,
      'You can change or remove your profile photo at any time under Profile → Edit. When you delete your account, your photo is deleted, trips you created that nobody else has joined are deleted, including their documents. Trips you created that others have joined are handed to the member who joined first. On shared trips, the expenses and documents you added stay with the trip, without your name attached, and the trip\'s Trail Captain can remove them.',
    ],
  },
  {
    heading: 'Your rights',
    paragraphs: [`You can ask us for a copy of your data, to correct it, or to delete it, by emailing ${D.contactEmail}. ${D.rightsUnderLaw}.`],
  },
  {
    heading: 'Children',
    paragraphs: [`Tomo is not meant for children under ${D.minimumAge}, and we don't knowingly collect their data.`],
  },
  {
    heading: 'Changes',
    paragraphs: ['If we change this policy, we will update the date above and, for significant changes, tell you in the app.'],
  },
];

/** The blanks not yet filled in. */
export const PRIVACY_POLICY_BLANKS: readonly string[] = Object.values(POLICY_DETAILS).filter((v) => /^\[[A-Z ]+\]$/.test(v));
