# Backtest: would Radar have found the last 12 months of wins? (30 Nov 2026)

Question: if the Radar MVP (`data/pipeline/07_radar_week.py`) had run every Monday for the last 12 months, which of
the companies we actually signed would it have put on the list, and before the first contact? Where are the blind spots?

## Method

- **Wins:** HubSpot, read-only, deals in stage "Contract signed/closed won" or "Closed WON" with a close date
  1 Dec 2025 – 30 Nov 2026. 13 deals; the Deel partnership (€10) is left out. **12 wins, €400k.**
- **First touch (T0):** the first email of the cycle that led to the win (HubSpot email log). Radar has to surface the
  company *before* T0 to get credit.
- **Replay:** the MVP's fit rules (IND 40, staff 0–30, NL head office 15, relocatable roles 15, past deal 10) and gates
  (customer out, fit < 40 out, contacted < 120 days held back). HubSpot staff and country stand in for Amplemarket's.
- **Precision check:** the same fit rules on all 2026 deals (won vs lost, nurture, open) and on 65 customers vs 214
  opportunity companies.
- Table per win: `data/eval/wins_12m_2026-11-30.csv` (company level only).

**What could not be replayed.** The timing score uses Amplemarket job ads, which we only have as of 30 Nov 2026, and
the IND register snapshot has no "recognised since" date. So timing is judged per win from the HubSpot history, and
"on the IND list at T0" is an assumption for most wins (see Nourish and EUCLYD).

## Result in one table

| Win | € | Source | Staff | On IND at T0 | MVP fit (no / with job signal) | Would Radar have listed it before T0? |
|---|---|---|---|---|---|---|
| EUCLYD | 100k | Outbound | 37 | **No** (became sponsor via Settly) | 35 / 50 | Only via job search, ranked low |
| Kaleido (ViCentra) | 80k | Outbound, re-engaged 2025 deal | 211 | Yes | 95 / 100 | Yes on fit; no timing reason |
| THORIZON | 45k | Outbound | 51 | Yes | 75 / 90 | **Yes** |
| Boundless | 30k | Inbound, partner-type | 281 | No (US) | 30 / 45 | No |
| Polarsteps | 25k | Outbound, re-engaged 2025 deal | 123 | Yes | 85 / 100 | Yes on fit; no timing reason |
| aNewSpring | 25k | Referral | 48 | Yes | 75 / 90 | Fit yes, no signal |
| Nourish Ingredients | 25k | Inbound | 24 | Unclear (new 2025 B.V.) | 40 / 55 | Borderline |
| Orion | 20k | Inbound | 80 | No | 35 / 50 | Only via job search |
| eScience Center | 15k | Referral (partner) | 125 | Yes | 75 / 90 | Fit yes, no signal |
| CCE Group | 15k | Inbound | 18 | No (France) | 0 / 15 | No |
| Van Gogh Museum | 10k | Inbound | 538 | Yes | 85 / 100 | Fit yes, no signal |
| Techleap | 10k | Inbound + network | 77 | Yes | 75 / 90 | Fit yes, no signal |

**Headline numbers**

- **In the universe:** 8 of 12 wins are on the IND list today (67%), and ~7 were likely there *before* T0 (Nourish unclear).
  4 wins (€165k, 41% of value) sit outside the list: EUCLYD, Orion, CCE, Boundless.
- **Passes the fit gate:** 9–10 of 12, depending on whether a job signal is found.
- **Real "Radar-type" wins** (cold outbound to a company with no open deal): **2 of 12** (EUCLYD, THORIZON), but
  **€145k, 36% of value**. Radar would clearly have found THORIZON; it would have found EUCLYD only through the job
  search and scored it 50, below most of the list.
- **Timing:** for none of the 12 does HubSpot show a job-ad or visa-wording trigger as the reason for the win.
  The triggers were inbound (5), referral or network (3), re-engaging an old open deal (2) and cold sequences (2).

## Does fit separate winners from the rest? No.

| 2026 deals | Count | Mean fit (MVP rules) | Fit ≥ 40 |
|---|---|---|---|
| Won | 10 | 80 | 10 |
| Lost | 6 | 81 | 5 |
| Nurture | 20 | 81 | 18 |
| Open | 36 | 85 | 35 |

Customers vs opportunity companies (285 with a deal): mean fit 65 vs 67, 14% vs 10% at 100. Fit decides who is *in*
the universe; it does not rank. With ~155 of 525 candidates at fit 100 this week, the ranking is effectively the
timing score, which is the part we could least validate.

## Blind spots

1. **"Not yet a sponsor" is scored as bad fit, but it is the best deal.** EUCLYD (€100k, the largest win) was hiring
   internationally and had to *become* a recognised sponsor; Settly ran the application. The MVP gives 0 of 40 IND
   points to exactly this case. Orion (hiring abroad through an agency) is the same pattern.
   → Add a positive signal: *hires in roles we relocate for, NL entity, **not** on the IND register*. The monthly IND
   diff ("newly recognised") then becomes a "too late, they've done it themselves" marker for this segment.
2. **Small companies win and pay well.** 5 of 12 wins have under 55 staff (CCE 18, Nourish 24, EUCLYD 37, aNewSpring
   48, THORIZON 51), €210k together. The MVP gives 0 points under 25 staff, and the 51+ FTE floor discussed in TODO
   would have removed 4 of them, including the €100k deal. → Do not add a 51+ floor. Score staff for "hiring
   internationally relative to size", not size.
3. **Foreign companies landing in NL.** CCE (France), Nourish (Australia, new 2025 B.V.), Boundless (US) are 3 of 12.
   The MVP gives 0 for a non-NL head office. → S06 (new Dutch entity of a foreign company; NFIA, regional agencies,
   new KvK registrations) is a missing signal, and it is cheap (~16 credits a month, see data-sources research).
4. **Half the value came from accounts already in HubSpot.** Kaleido and Polarsteps (€105k) were open deals from
   early 2025 that were re-engaged in Oct–Nov 2025 (events, "catch-up" emails) and closed ~11 months later. The MVP
   has no signal for "old open or nurture deal worth a new attempt"; it only adds +10 fit for a past deal.
   → Add re-engagement signals: event invite accepted, reply to a nurture email, closed-lost/nurture reason date
   passed (S11, plus the re-engage date in `account-pipeline-setup.md`).
5. **Network and partners drive a quarter of wins.** aNewSpring (founder network), eScience (DSP partner), Techleap
   (ecosystem), Nourish (via the Techleap community). Radar cannot see these. → Log the referrer in HubSpot and treat
   partner portfolios (Techleap, DSPs) as their own seed list.
6. **Inbound is the strongest signal and is outside Radar.** 5 of 12 wins started inbound. Website visits by
   companies already on the list (S10) are the closest Radar equivalent and are not in the MVP.
7. **Outbound needs ~3 months and 5+ touches.** EUCLYD replied 87 days after the first email (4th touch, after a
   2.5-month gap); THORIZON after ~80 days. A 120-day cooldown that starts after a short sequence would have parked
   both at the moment they replied. → Define "attempt" as a 3-month sequence; start the cooldown after it ends.
8. **Point-in-time data is missing.** We cannot say when a company joined the IND register or what job ads it had
   in spring. → Save the IND register and the weekly Amplemarket pull every run (dated files), so the next backtest
   is a real replay instead of a reconstruction.

## So what for the weekly pipeline math

- Only 12 new customers in 12 months (€400k), against a plan of 21 in H1. Radar-type cold outbound produced 2.
  If Radar only finds companies like THORIZON, it improves one fifth of the funnel.
- The outbound wins are the big ones (€62.5k mean for the 4 outbound vs €19k for the 8 others), so outbound is
  worth fixing, but the gain comes from **who** Radar adds (pre-sponsors, small fast-hiring firms, foreign entrants)
  and from **re-engaging HubSpot accounts**, not from ranking IND sponsors better.
- Fit weights should be tuned against lost and nurture deals, not against customers alone: today they score the same.

## Proposed changes to the MVP (built 30 Nov as rules v1, see the last section)

| Change | Why | Effort |
|---|---|---|
| Pre-sponsor signal: relocatable roles + NL entity + not on IND | EUCLYD, Orion (€120k) | Small: data is in the job search already |
| Drop the staff floor; no 51+ filter | 5 of 12 wins < 55 staff | Trivial |
| New foreign NL entity (S06, KvK new B.V.s) | CCE, Nourish, Boundless | Small–medium |
| Re-engagement lane for open/nurture deals in HubSpot | Kaleido, Polarsteps (€105k) | Medium; HubSpot read-only |
| Attempt = 3-month sequence, then cooldown | EUCLYD, THORIZON replied at ~3 months | Small |
| Save dated snapshots of every input | Makes the next backtest a true replay | Trivial |

## Caveats

- 12 wins is a small sample; percentages move a lot with one deal.
- HubSpot's staff and country are used where Amplemarket's would be; the deal source field is filled in by sales.
- Email history shows logged emails only; sequences sent from Chrono may be partly missing.
- "On IND at T0 = likely" is an assumption for 6 wins.

## Rules v1: built and measured (30 Nov 2026)

All six changes are in `data/pipeline/radar_rules.py` and `07_radar_week.py` (`--rules v0` still reproduces the old list exactly:
525 rows, 0 differences). Dashboard tab "This week" shows v1, a Re-engage tab and a "What the v1 rules changed" panel.

| Change | How it is built | Data used |
|---|---|---|
| Pre-sponsor | Not on the IND register + NL ads for relocatable roles read, or a Dutch base announced: 40 fit points (sponsors now 30). Found by job search but ads not read: 30 points, small signal, "check" label. A loose name check flags 80 "probably on the register as …" (e.g. AWL = AWL-Techniek B.V.) | Amplemarket pulls, IND register |
| No staff floor | Under 25 staff no longer scores 0; under 10 gets 5 | Amplemarket staff count |
| Foreign entrants (S06) | NFIA + InnovationQuarter + Brainport news, read by hand this week: 7 companies, signal 0.6, half-life 60 days | `data/signals/s06_2026-11-30.json`, 3 Firecrawl credits |
| Re-engage lane | Latest open, nurture or lost deal per HubSpot company. Due after a wait by reason (timing 6 months, price 9, vendor/in-house 12; ICP mismatch never), or open deal with no touch for 60 days. 10 a week, deals with a fresh hiring signal first | `data/hubspot/deals_not_won_2026-11-30.csv` (230 deals, 191 companies) |
| Attempt = 90 days | Attempt runs 90 days from the first outbound email (HubSpot), then a 90-day rest. No email data: last contact stands in | `data/hubspot/outbound_email_span_2026-11-30.csv` (701 companies) |
| Dated snapshots | Every v1 run copies its inputs, the IND register and the output to `data/snapshots/<date>/` with hashes | |

**This week, v0 vs v1** (`09_compare_rules.py`): 16 of 35 stay on the list. 19 come in: 6 foreign entrants (ranks 12 to 17) and
13 job-search companies not found on the IND register whose ads are not read yet (unverified, labelled "check"). 19 go out: 13 still
qualify but rank lower, 3 move to the re-engage lane, 2 have a HubSpot deal that is not due yet, 1 is resting after an attempt. Companies at fit 100: 155 → 0. Being worked or resting: 54 → 44. Re-engage: 93 due, 10 on the list
(TomTom, Rentman, Coolblue, HEMA first). Pre-sponsors verified this week: 5, all foreign entrants; none of the 30 read job-search companies
is a pre-sponsor (all 30 are on the register).

**Backtest, v0 vs v1** (`08_backtest_wins.py`), fit ≥ 40 at first contact:

| | No job signal | With a job signal (best case) |
|---|---|---|
| v0 | 7 of 12 wins, €210k | 10 of 12, €360k |
| v1 | 7 of 12, €210k | 12 of 12, €400k |

- v1 adds EUCLYD, Orion, CCE, Nourish, Boundless as pre-sponsors (Boundless is a partner-type deal, so this is generous).
- The re-engage lane flags Polarsteps 5 months and Kaleido 7 months before the attempt that won them (€105k).
- On the day EUCLYD and THORIZON replied, v1 reads "attempt day 87 / 83 of 90, keep going"; v0 read "contacted, back in January".
- **Not solved:** mean fit on 2026 deals is 82 won, 78 lost, 80 nurture (v0: 80, 82, 81). v1 widens who gets in; it does not tell a winner
  from a loser. Without a job signal v1 is no better than v0, so the weekly job pull is what makes the gain real.

**Still open**
- 167 job-search companies are "not found on the register" with ads not read. Read their ads (or match by KvK) before calling them pre-sponsors.
- S06 is a hand run. Weekly NFIA/regional crawl is ~16 credits a month; KvK new-entity registrations would add foreign entrants that NFIA does not announce (Nourish, CCE).
- The re-engage waits per reason are guesses; check them with Paul and Mahshad.
- First-email dates come from HubSpot only; sequences sent from Chrono or Amplemarket and not logged are missing.
