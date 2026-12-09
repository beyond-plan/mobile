# Tomo market research: problems worth solving

**Date:** 2026-12-09. **Method:** web search only. No traveller has been interviewed and no app was installed and tested. Treat this as hypotheses to check, not proof.

## Bottom line

1. **Planner + expense split + UPI is not enough to stand out.** Several India-focused apps already claim that mix.
2. **The open problem is the group, not the plan:** getting people to commit, getting them in without friction, and sparing the organiser the chasing and the awkward money talk.
3. **Tomo has a blocker of its own.** Invite links are `tomo://…` links. They work only if the app is already installed, and chat apps usually don't make such links tappable. Fix this before any new feature.

## How reliable the evidence is

Most figures come from surveys paid for by companies with something to sell, and mostly from the US. Little was found on friend-group problems in India. Use the numbers as direction, not as sizes.

| Finding | Source | Caveat |
|---|---|---|
| 76% of group trips discussed in chats never happen | [Talker Research for Discover Puerto Rico](https://sg.finance.yahoo.com/news/survey-finds-76-group-trips-125800738.html) | US women only; sponsored |
| A trip that does happen takes about 83 messages and 19 hours over 11 days | same | same |
| 45% of group travellers have had a money conflict; 82% would rather quietly overpay than raise it | [CIT Bank / Harris Poll](https://www.prnewswire.com/news-releases/82-of-group-travelers-will-pay-a-peace-tax-to-avoid-money-arguments-cit-bank-survey-finds-302807226.html) | US; a bank's survey |
| 80% of Gen Z group travellers overspent because of social pressure | same | same |
| Trip planning ranked the least-thanked task; most planners spend over 10 hours a trip | [Klook](https://www.klook.com/en-US/newsroom/travel-planner-survey-2026/) | A booking company; 10 markets |
| Splitwise's free daily expense cap is its most common complaint | [Trustpilot](https://www.trustpilot.com/review/splitwise.com) | Reviewers skew unhappy; exact cap unpublished |
| Wanderlog complaints: paid tier, unreliable booking import | [review roundup](https://tripstone.app/blog/wanderlog-review) | Secondary; sources disagree on what is free offline |
| Gen Z and millennials in India increasingly travel with family across generations | [Airbnb survey coverage](https://www.theweek.in/wire-updates/business/2026/11/05/75-pc-of-gen-z-millennials-more-likely-to-travel-across-generations-airbnb-survey.html) | About family travel, not planning problems |
| Hidden forex charges worry Indian travellers abroad | [Wise survey coverage](https://bizbracket.in/story/visa-ques-no-its-forex-fees-stressing-indian-travellers-wise-report) | A money-transfer company |

## Competition

| Group | Examples | What it means |
|---|---|---|
| India group-trip apps | [Chuni](https://play.google.com/store/apps/details?id=app.ctp.planner&hl=en), [Tripora](https://play.google.com/store/apps/details?id=com.devbacker.tripora&hl=en_US), [PlanYourMile](https://planyourmile.in/), [TripBird](https://www.tripbird.in/), [Yatrikk](https://yatrikk.com/) | Itinerary, splitting and often UPI settlement are claimed already. Claims not verified |
| Global planners | Wanderlog, TripIt | Stronger on maps and bookings; some features paid |
| Deciding together | [Troupe and others](https://www.smartertravel.com/the-apps-that-make-group-trip-planning-work/) | Votes and RSVPs, little or no money features |
| Money | Splitwise, Tricount | Used alongside a planner |
| The real competitor | WhatsApp plus a notes file | Free, already installed, everyone is there |

## What Tomo already has that answers a complaint

- Unlimited expenses with no daily cap (say so in the store listing, if that stays true).
- Offline copies of trips, itinerary, budget and saved documents, free.
- Private-by-default documents.
- Emergency card that works offline. None of the search results mentioned this in a competitor, which is not proof that none has it.

## Use cases, in recommended order

Effort: S = days, M = a week or two, L = longer.

### 1. "Join from WhatsApp, no install first" (M)
**Problem:** the organiser shares a link and half the group never gets in. Parents and older relatives are least likely to install.
**Build:** an ordinary `https://` invite link that opens a web page showing the trip, and lets people say "I'm in" and vote; opens the app directly when installed.
**Needs:** a domain, free web hosting, Android App Links, a decision on what an invitee sees before signing in. Privacy review: an invite link must not expose documents, money or emergency details.

### 2. "Is this trip actually happening?" (M)
**Problem:** the chat stalls on dates and money.
**Build:** before a trip is real: date options people mark yes or no, an "in / maybe / out" status with a deadline.

### 3. "Fits everyone's budget", without anyone saying a number (S–M)
**Problem:** nobody wants to be the one who can't afford it.
**Build:** each person privately enters a comfortable maximum. The group sees only "this plan fits 4 of 5", never names or amounts.
**Care:** in small groups this can still give someone away. Show it only with three or more answers, and rate-limit changes to the plan total so it can't be probed.
**Why it matters:** this is the most distinctive idea here. No result described it, though that was not searched for exhaustively.

### 4. Organiser's view and one-tap nudges (S)
**Problem:** one person does all the chasing.
**Build:** who hasn't joined, voted, added their ticket or paid; a button that writes a polite WhatsApp message. Reuses "Ready to go" and balances. Needs no push notifications.

### 5. Collect money before the trip (S–M)
**Problem:** the organiser fronts the hotel and chases afterwards.
**Build:** "₹5,000 each by 10 Jan", UPI pay links, who has paid. **Tomo never holds money**, which would bring payment regulation.

### 6. "Don't get stopped at check-in" (M, plus ongoing upkeep)
**Problem:** arrival cards and entry rules are easy to miss; for example, Thailand and Malaysia require online [arrival forms shortly before travel](https://www.dookinternational.com/blog/thailand-digital-arrival-card-step-by-step-guide/).
**Build:** per traveller, per destination: passport validity, arrival card, visa, with dates and official links.
**Risk:** rules change often, and the search results contradicted each other on Thailand's visa-free stay. Wrong advice could cost someone a flight. Start with a few countries, link to official pages, show "last checked", and never promise entry.

### Later
- Enter what your bank actually charged for a foreign expense (S).
- Import booking confirmations (L): valuable, but competitors struggle to make it reliable.

## Not worth building now

Booking or ticket sales; holding money; in-app chat (WhatsApp wins); social feed or destination discovery; live location tracking; AI itinerary as the headline feature, since many apps offer it.

## Suggested position

**For the person who organises the trip:** "Get everyone in, agree without the awkwardness, and keep it working when there's no signal." First audience: friend and family groups of 3–10 travelling from India.

## Check before building

1. Talk to 10 people who organised a group trip in the last six months. Ask about the last trip, not about hypotheticals:
   - Where did it nearly fall apart?
   - How did everyone get the plan? Who never looked?
   - How did money get collected and settled? Anything awkward?
   - What did you chase people for?
   - What did you use, and what did you give up on?
2. Run the Google Play closed test (12 testers, 14 days) with two or three real trips, not testers clicking around.
3. Measure: share of invited people who actually join; share of trips with three or more people doing something.

**Stop or rethink** if organisers say the WhatsApp group already works well enough, or invitees still don't join with a web link.
