# TAM / SAM / SOM: sales slide vs Amplemarket vs independent estimate

*25 Nov 2026 · Johannes + Claude · status: draft for Marieke*

**Question:** how many companies can Settly realistically sell to in the Netherlands, and does that market sustain the
weekly pipeline math (200 prospected, 30 added, 3 meetings a week; 21 new companies for ~€2.1M H1 ACV)?

Dashboard: `dashboard/` (run `npm --prefix dashboard run dev`).

## 1. Sales slide (input from sales)

| Layer | Number | Definition |
|---|---|---|
| TAM | ~19,000 **hires** / yr | Skilled international hires moving to NL (30% ruling arrivals, Ministry of Finance) |
| SAM | ~1,400 companies | Hiring 5+ internationals a year (~1,200) + ~200 new to NL per year |
| SOM | ~450 companies | Best-fit 2027 focus, incl. ~100 new to NL. Plan: win 21 (~5%) |

Clients: ~35 → ~56 (2.5% → 4% of SAM). Sources on slide: Ministry of Finance (30% ruling), IND register (12,984
recognised sponsors, Sep 2026), Invest in Holland (180 foreign companies in 2025), HubSpot review of 2,399 companies.

**Unit issue:** TAM is in hires and SAM/SOM in companies, so the layers are not nested. Share-of-TAM (1.3% → 2.7%) is
a share of hires, not of companies.

## 2. Amplemarket (25 Nov 2026, exact totals via MCP `search_companies`)

| Query | Filters | Count |
|---|---|---|
| Q1 | Location = Netherlands | 302,995 |
| Q2 | + 11+ employees | 40,640 |
| Q3 | + 51+ employees | 10,195 |
| Q4 | + 201+ employees | 3,010 |
| Q7 | Q3 + headcount growth ≥10% / 12 mo | 861 |
| Q8 | Q3 + open roles (20 generic job titles) | 4,331 |
| Q9 | NL, 51–1,000 FTE, growth ≥10%, open roles | 384 |

Q3 by size: 51–200: 7,185 · 201–500: 1,436 · 501–1,000: 549 · 1,001–5,000: 709 · 5,001–10,000: 148 · 10,001+: 168.

**What Amplemarket cannot filter:** HQ vs office (one location tag), decision-making in NL, international hiring /
IND sponsor / 30% ruling, multinational flag, industry exclusions (the auto persona has these, search does not).
5 of 15 sampled Q9 companies are already on Settly's exclusion list, so the net-new share of 384 is lower.

Mapping used on the dashboard: TAM ≈ Q3, SAM ≈ Q7, SOM ≈ Q9. These are proxies; Amplemarket does not see the core
ICP signal (hiring internationals).

## 3. Independent estimate (official NL sources)

### Source checks on the slide

| Slide claim | What the source says | Verdict |
|---|---|---|
| ~19k arrivals / yr (30% ruling) | 19,254 was the **2016** inflow. 2017: 22,811 · 2018: 27,579 · 2019: 29,658 · 2020: 22,742 · 2021: 30,884 · **2022: 46,042**. Total users 2023: 114,508 (SEO 2024 table 3.7; Kamervragen nr. 1773) | Outdated, and counts hires |
| 12,984 IND recognised sponsors (Sep 2026) | 13,089 rows in the IND labour register on 3 Nov 2026 | Correct |
| 180 foreign companies set up or expanded in NL (2025) | 180 NFIA-assisted *projects*, ~25–30% of them expansions → ~130 new entrants | Roughly right, loosely worded |
| ~1,200 companies hiring 5+ internationals / yr | No public distribution. Almost half of sponsors bring in one kennismigrant a year (Eerste Kamer, July 2025) | Plausible, unsourced |

### Supporting data

- Non-EU kennismigranten (CBS 84809NED): 26,180 (2022) → 21,550 (2023) → 16,085 (2024) → 13,905 (2025), down 47%.
- IND Kennis & Talent applications: 25,870 (2023) → 21,730 (2024) → 19,490 (2025).
- 30% ruling users by employer size (SEO 2024, table 3.4): >250 FTE 58% · 50–250: 20% · 10–49: 17% · <10: 5%.
- CBS companies (86281NED, 2026 Q4): 50–99: 7,340 · 100–249: 4,845 · 250+: 3,780 → ~16k with 50+.
- EU/EFTA labour immigrants (CBS 84808NED): 48,070 (2022), 40,965 (2024). These people don't need a sponsor, so they are a broader pool outside the IND data.
- Staffing firms: 277 sponsors employed ~7% of kennismigranten (1 Jan 2024; Kamerstuk via search, not opened).

### Estimate and method

| Layer | Estimate | Range | Method |
|---|---|---|---|
| TAM (hires) | ~31k / yr | 26k–38k | 2022 inflow 46,042. EU share (~32%) held flat; non-EU share scaled by the drop in kennismigranten from 2022 to 2025 (×0.53) |
| TAM (companies) | ~13,100 | 11,700–16,000 | IND recognised sponsors, up to ~16k when companies with 50+ FTE that hire only EU nationals are added |
| SAM | ~1,250 | 1,000–1,650 | Repeat hirers: assume ~7–9k sponsors are active each year and hiring per sponsor follows a Pareto curve (α 1.1–1.3), so 860–1,530 hire 5+ a year. Add ~130 new foreign entrants (NFIA) |
| SOM | ~440 | 350–550 | SAM × 35–50% with NL HQ and decision-making in NL, minus staffing firms, universities and ~35 current clients |

**Confidence:** high for the TAM inputs, low for SAM and SOM, which are modelled, not counted. SAM and SOM can only be
validated with Settly's own data (hires per year at current clients) or an IND tabulation of kennismigranten per
sponsor (Woo request).

### Agreement across sources

- **SOM:** slide 450 · Amplemarket 384 · estimate 440 (350–550). All three agree.
- **SAM:** slide 1,400 · estimate 1,250 (1,000–1,650) agree. Amplemarket's 861 measures growth, not hiring internationals.
- **TAM:** the sources disagree because each counts a different unit. Pick one unit.

### Where Amplemarket's data comes from (checked 25 Nov 2026)

- **Company records:** "solely based on publicly available professional profiles" (GDPR page). The records are keyed on the LinkedIn URL, so LinkedIn is the backbone (inferred). Size is self-reported. HQ comes from an `is_primary` location flag whose method is not published. Industry is given as US SIC codes, with no SBI codes or KvK numbers.
- **Raw source types** (data-broker notice): public records, company websites and directories, forums, data resellers, Amplemarket's own customers, survey firms, event lists, website and email tracking. **No vendors are named** anywhere public.
- **Contacts:** a multi-provider waterfall. Amplemarket claims a bounce rate under 3% and 96.5% phone accuracy, but gives no method.
- **Signals (Duo):** hiring, job changes, funding, news, G2 reviews, website visits and tech adoption, scanned daily. The upstream sources are not disclosed. Job openings are a signal, not a field on the company record.
- **Coverage claims:** 20M+ companies, 200M+ contacts, 70M+ record updates a week. No NL coverage figure is published. Data is hosted in the US under the EU-US DPF, on a legitimate-interest basis.
- **So what:** official NL sources capture the ICP signal (sponsoring internationals) but carry no timing. Amplemarket carries timing but not the ICP signal. Ask Amplemarket for its subprocessor list during the trial.
- Sources: amplemarket.com/legal/gdpr, /legal/data-broker-privacy-notice, /duo, /data-enrichment, docs.amplemarket.com (search-companies), sacra.com/c/amplemarket.

## 4. So what for the weekly pipeline

| Segment | Companies | Weeks at 30 new / wk | Weeks at 200 prospected / wk |
|---|---|---|---|
| Amplemarket SOM proxy | 384 | 13 | 1.9 |
| Slide SOM | 450 | 15 | 2.3 |
| Amplemarket SAM proxy | 861 | 29 | 4.3 |
| Slide SAM | 1,400 | 47 | 7 |

- The 200 prospected / week target exhausts even the slide's SAM in ~7 weeks. Either prospecting means re-working
  the same accounts over time (timing / signals), or the target is set against a much larger market than the SAM.
  This is likely why Mahshad "runs out of companies".
- 21 wins from a 450 SOM is 4.7%: it needs most SOM companies contacted in H1 and a ~27% meeting-to-win rate at
  3 meetings / week (78 meetings in 26 weeks).

- At 200 prospected / week, only the TAM of ~13k sponsors lasts about a year (65 weeks). That target only fits if
  prospecting runs at TAM level and qualification happens afterwards.
- **Where custom work pays off (hypothesis 1 and 3):** Amplemarket can't see international hiring. Matching the IND
  register (by KvK number) against Amplemarket and HubSpot gives the qualified list and measures coverage.

## 5. Open questions

1. Do we size TAM in companies (~13k IND sponsors) or in hires (~31k a year)? Pick one unit.
2. Is 5+ internationals a year the right SAM cut? Check hires per year at our ~35 clients in HubSpot.
3. Do Dutch entities of foreign groups count when HR decisions sit in NL? This is the biggest swing factor in the SOM.
4. Are staffing firms and universities in scope?
5. What is the re-contact cadence for a SOM of ~450 companies?
6. Match the IND register to Amplemarket and HubSpot to measure coverage (vs Sales Navigator's ~20%)?

**Depends on the pending tool decision:** the Amplemarket numbers and the matching approach apply only if
Amplemarket is chosen over Chrono (~end Nov).

## 6. TAM list v0 (built 26 Nov 2026)

The first named list: `data/tam/tam_v0.csv` (local, gitignored, company-level only). Rebuild with
`python3 data/pipeline/02_build_tam.py data/raw/ind-arbeid-2026-11-26.csv data/tam/tam_v0.csv 2026-11-03`.

- **Source:** IND public register of recognised sponsors, labour, as published 3 Nov 2026. One source only, so this
  is the non-EU part of the market. Companies that hire only EU movers or interns are not in it. The `sources`
  column is there so a second source can be added.
- **Size:** 13,086 companies, 13,082 with a KvK number (4 public bodies have none). The register page has 13,089
  rows; 2 are exact duplicates and 1 KvK number carries two names.
- **Columns:** `radar_id` (= KvK number), `kvk_number`, `name`, `alt_names`, `name_norm` (lower case, no legal
  form, for matching), `legal_form`, `group_key` + `group_size`, five flags, `sources`, `ind_sponsor`,
  `ind_register_date`.
- **Legal form:** 11,175 B.V. · 227 N.V. · 344 stichting · 176 foreign forms (Ltd, GmbH, Inc, S.A.) · 1,037 none
  stated (trade names, branches, restaurants).
- **Flags (keyword hints from the name, not exclusions):** staffing 108 · education 50 · public or non-profit 370 ·
  holding 388. The staffing flag undercounts: 277 sponsors are staffing firms by the official figure.
- **Entity groups:** 190 name groups hold 397 rows (Heineken 4, Unilever 3, Booking.com 3). Counted as groups, the
  list is ~12,880. Grouping is by name only, so it misses groups with different entity names.
- **Not in the list yet:** domain, headcount, sector, HQ country. None of these are in the register. They come
  from the HubSpot and Amplemarket match (domain, headcount) and KvK (sector, HQ).

**So what:** the 51+ FTE and NL-HQ filters cannot be applied yet, so this is the TAM denominator, not the SAM.
Next step is a read-only HubSpot company export matched on `name_norm`, then domain.

## 7. Overlap with HubSpot (26 Nov 2026)

**Method.** Read-only pull of all 4,883 HubSpot companies (name, domain, lifecycle stage, owner, last contacted, country; no contacts) through the HubSpot connector, stored locally in `data/hubspot/`. HubSpot has no KvK number and TAM v0 has no domain, so the match is on name only. Scripts: `data/pipeline/03_hubspot_snapshot.py` and `04_match_hubspot.py`; result in `data/tam/tam_hubspot_match.csv`.

| Match tier | Rule | TAM companies |
|---|---|---|
| Exact | Same name after removing the legal form | 995 |
| Probable | Same name after also removing words like Nederland, Holding, Group | 526 |
| Web domain only | HubSpot domain equals the TAM name, HubSpot name differs | 34 |
| **Total** | | **1,555 of 13,086 (11.9%)** |

- Range: 7.6% (exact only) to 11.9% (all tiers). So roughly 88% of the list, about 11,500 companies, is not in HubSpot by name.
- By HubSpot stage of the matched TAM companies: 1,089 lead, 421 opportunity, 36 customer, 9 other.
- The other direction: 1,523 of 4,883 HubSpot companies (31%) are on the TAM list; 1,012 of the 2,792 with country Netherlands (36%). Only 34 of 68 customers were found.

**Limits.** Name matching understates the overlap. Unmatched customers include SBM Offshore, Rijksmuseum and BUX, which are probably registered with the IND under another legal name; others (Miro, Personio) are foreign or may not be recognised sponsors at all. A sample of 60 matches looked right for exact and probable; the domain-only tier contains HubSpot data errors (a record named 4PS Development B.V. carries the domain 2getthere.eu). No full hand-check yet.

**So what.** Mahshad's sense of "running out of companies" is not supported at list level: about 11,500 named recognised sponsors are not in HubSpot. This is before any headcount or NL-HQ filter, so the usable share is smaller and still unknown. Half of Settly's customers not appearing on the list by name is the more important finding: either the name join is weak or the IND register misses a large part of the real customer profile. That needs to be settled before the list is used as the backbone.

### 7a. Trace of the 34 customers that did not match (26 Nov 2026)

Each unmatched HubSpot customer was searched by hand in TAM v0 (name tokens, domain, known former names).

| Outcome | Customers | Examples |
|---|---|---|
| Matched by name in the first run | 34 | |
| On the list under another legal name | 21 | BUX (BUX Technology B.V.), Rijksmuseum (Stichting Het Rijksmuseum), The Social Hub (TSH Europe B.V.), Miro (RealtimeBoard), Monks (MediaMonks B.V.), idhtrade.org (Stichting IDH) |
| Not on the list | 13 | Foreign HQ: CCE Group, Devoteam, Emakina, Loop Earplugs, Meatless Farm, Boundless Immigration, Orbiit. Dutch: EUCLYD, Gisou, Kaleido, NATO Innovation Fund, Orion, ProActive |

- **The IND register covers 55 of 68 customers (81%).** It is a sound backbone for the customer profile.
- **Name matching found only 34 of those 55 (62%).** HubSpot stores brand names, the register stores legal names. Most misses are a brand that is the first word(s) of the legal name; a few need knowledge no rule has (Miro, The Social Hub).
- **The 11.9% overlap is therefore a floor.** If the same miss rate held for all records it would be about 19% (roughly 2,500 companies). Customers are stored under brand names more often than imported leads are, so the real figure probably sits between 12% and 19%.
- Five of the 21 are judgement calls (Thorizon, Techleap, Miro, Recharge, Personio) and the 34 first-run matches were not checked one by one.

### 7b. KvK lookup of the customers not on the list (26 Nov 2026)

**Method.** 11 of the 13 customers from 7a were searched by hand in the public KvK search (kvk.nl/zoeken), then
the KvK numbers found were checked against TAM v0. CCE Group and Boundless Immigration were not looked up.

| Customer | KvK result | On the IND list? |
|---|---|---|
| Emakina | Trade name of EPAM Systems Netherlands B.V. (58048375) | **Yes**, missed on name |
| Gisou | NM Holding B.V. (60280735) | No |
| EUCLYD | Euclyd B.V. (94878455), Euclyd Netherlands B.V. (96537892) | No |
| NATO Innovation Fund | Stichting NATO Innovation Fund (89568451) | No |
| Orion | Orion Complex Fleets B.V. (61925543), trade name Orion Fleet Management | No |
| Devoteam | Devoteam Nederland B.V. (30129709) | No |
| Meatless Farm | The Meatless Farm B.V. (77497929), Meatless Farm Group B.V. | No |
| Kaleido | 12 results, none clearly the customer | Unknown |
| ProActive | 66 results | Unknown |
| Loop Earplugs, Orbiit | No result | No Dutch registration under that name |

**So what.** KvK finds 7 of 11 by name alone and moves one more customer (Emakina) onto the IND list, so the
register now covers 56 of 68 customers. Six signed customers are confirmed Dutch entities that are not
recognised sponsors: the IND list alone cannot be the full base list. Generic names (Kaleido, ProActive) need
a domain or address to pick the right record. CBS counts about 15,900 companies with 50 or more working
persons (Q3 2026), which is the size of a KvK-based list after a headcount filter. Bulk scraping of KvK is not
an option: KvK enforces its database right since December 2021 (terms not read in full); the legal routes are
the API (€0.02 per profile) or a paid selection file.

### 7c. What a KvK selection file costs (checked 26 Nov 2026)

KvK sells selections from the register ("KVK Handelsregister selecties"). Price list of 1 January 2026:
€0.05 per record (KvK number, branch number, short name, address) plus €0.04 per extra field per record.
Selection is possible on staff count, legal form, sector code and main branch. Extra fields include the
statutory name, full trade name, web domain, staff count (branch and whole company) and sector code.
Ordering is by e-mail to KvK: count and cost indication within two working days, file within five working
days after signing.

| Scope | Records (estimate) | Fields | Cost (estimate) |
|---|---|---|---|
| 50+ staff, main branch, lean | ~16,000 (CBS count; KvK count not known) | base + 4 | ~€3,400 |
| 50+ staff, main branch, full | ~16,000 | base + 7 | ~€5,300 |
| 10+ staff, main branch, full | ~72,000 | base + 7 | ~€24,000 |
| API: enrich the 13,086 IND companies | 13,086 | basic profile | ~€260 + €6.40 a month |

The API cannot select on staff count, so it only enriches companies we already have a KvK number for. The
record counts are CBS company counts, not a KvK count; the real quote can differ. Usage terms and whether a
contact person field counts as personal data were not checked.

### 7d. What signed and lead companies have in common (HubSpot, read-only, 26 Nov 2026)

Question: can the traits of signed and lead companies be used to add missing companies to the IND list?

**Data.** Sales pipeline: 322 deals (62 won, 103 lost, 120 nurture, 37 open). 285 companies have at least one deal: 65 customers, 214 opportunities, 6 leads. Company-level fields only. Local file: `data/hubspot/deal_companies_2026-11-26.csv`.

**Traits of the 65 customers against the 214 opportunity companies**

| Trait | Customers | Opportunities | Useful as a list filter? |
|---|---|---|---|
| Under 50 staff | 20% | 7% | No. A 51+ cut removes 1 in 5 customers |
| 50 to 249 staff | 24% | 26% | No |
| 250 to 999 staff | 16% | 21% | No |
| 1,000+ staff | 35% | 37% | No |
| Country Netherlands in HubSpot | 67% | 59% | Weak |
| City Amsterdam | 47% | 27% | Weak, for ranking only |
| Founded 2015 or later | 36% | 22% | Weak, for ranking only |
| Funding amount known | 33% | 34% | No |
| Largest industry (software) | 16% | 15% | No |

Size, industry and funding do not separate customers from the rest. They cannot find missing companies.

**What the 62 won deals say (fields filled in by sales after a call)**

| Field | Result |
|---|---|
| Relocation set-up at signing | In-house 50%, no support 37%, external relocation company (DSP or RMC) 19% |
| Services asked for | Visa and immigration 77%, housing 77%, 30% ruling 67% |
| Pain point | Capacity or knowledge gap 72%, poor employee experience 45%, unhappy with vendor 38% |
| Deal source | Inbound 63% (39), outbound 27% (17), referral 10% (6) |
| Deal source, deals since 2024 (22) | Inbound 11, outbound 8, referral 4 (one deal has two sources) |

- Three in four customers need visa support. The IND register is the right core of the list.
- The strongest common trait is "no external relocation partner yet". This is only known after a call, so it is a scoring and messaging signal, not a list filter.
- Most customers came to Settly themselves. Inbound interest is the best signal in the data.

**Coverage of the IND list**

| Group | On the IND list | Found by name match today |
|---|---|---|
| 68 customers | 57 (84%). Kaleido is ViCentra B.V., which is on the list | 34 (50%) |
| 214 opportunity companies | about 155 (73%), hand-checked estimate | 106 (49%) |

The name match loses more companies than the register does. Examples on the list under another name: ING (ING Bank N.V.), KLM (Koninklijke Luchtvaart Maatschappij N.V.), Studocu (StudeerSnel B.V.), Tellent (Recruitee B.V.), Adevinta (Marktplaats B.V.), myTomorrows (Impatients N.V.).

**The companies that are really not on the list** (11 customers, about 58 opportunities)

| Group | About | In scope? |
|---|---|---|
| Foreign head office, no Dutch entity on the register (Swisscom, Trade Republic, Wolt) | 25 | Mostly no (ICP asks for NL head office) |
| Partners, relocation vendors, recruiters (Jobbatical, AltairGlobal) | 13 | No |
| Dutch companies not on the labour register (Channable, Lepaya, VanMoof, Gisou, EUCLYD, Orion) | 25 | Yes. This is the real gap |
| Empty or test records | 5 | No |

Of the 6 customers signed since 2024 that are not on the list (Gisou, NATO Innovation Fund, CCE Group, Orion, EUCLYD, Boundless), 5 came through inbound or referral. Only EUCLYD came from outbound.

**So what**

1. Keep the IND register as the core. Fix the name bridge first (alias file, KvK trade names). This moves the usable coverage from about 50% to about 80% without a new source.
2. Add HubSpot history as a second seed: every company with a deal, a form fill or a logged meeting goes on the list, with the reason stored.
3. Do not add companies by size, industry or funding. HubSpot gives no evidence for these rules.
4. The Dutch companies outside the register are found by intent (inbound, website visit, referral), not by a register. Treat inbound as a feed into the list.
5. Reliability metric: for each new deal, was the company on the list before first contact? Measure per quarter. Today this is 84% for customers.

**Limits.** HubSpot only holds companies that sales or marketing already found, so it cannot prove what a company outside HubSpot looks like. Staff numbers are today's enriched values, not the values at signing. 37 of the 62 won deals were migrated with one date (21 Dec 2023). The check of other legal names was done by hand and is an estimate.

### 7e. SAM filters tested against this year's deals (26 Nov 2026)

**Test set.** Every company with a deal in the Sales pipeline that was created in 2026, plus three deals
created earlier and won in 2026 (Van Gogh Museum, Polarsteps, Kaleido). That gives 72 companies: 10 won,
36 open, 20 nurture, 6 lost. HubSpot was read only. The set is in `data/eval/deals_2026.tsv`, the scored
result in `data/eval/deals_2026_scored.csv`, the script is `data/pipeline/05_eval_sam.py`.

**What the test measures.** For each step of the system: how many of this year's deal companies are still
in. It measures what a filter loses. It cannot measure how many wrong companies a filter keeps, because
HubSpot holds only 6 lost deals from this year against about 12,500 companies on the list.

| Step | Won (10) | Open (36) | Nurture (20) | Lost (6) | All (72) |
|---|---|---|---|---|---|
| On the list (checked by hand) | 7 | 32 | 16 | 5 | 60 (83%) |
| On the list and found by the name match | 3 | 23 | 9 | 3 | 38 (53%) |
| Filter A: drop all five flags | 5 | 30 | 16 | 5 | 56 (78%) |
| Filter B: drop only foreign legal form, education, staffing | 7 | 32 | 16 | 5 | 60 (83%) |
| B plus 51+ staff (staff number from HubSpot) | 6 | 30 | 16 | 5 | 57 (79%) |
| B plus 25+ staff (staff number from HubSpot) | 7 | 30 | 16 | 5 | 58 (81%) |
| B plus country Netherlands in HubSpot | 7 | 24 | 12 | 4 | 47 (65%) |

Each filter, with what it removes from the list and from the test set:

| Filter | Removed from the list | Removed from the test set | Verdict |
|---|---|---|---|
| Foreign legal form | 176 | 0 | Use |
| Education | 50 | 0 | Use |
| Staffing | 108 | 0 | Use |
| Public or non-profit | 370 | 2 won (Van Gogh Museum, eScience Center) | Do not use |
| Holding | 388 | 2 open (QuiX Quantum, Tata Steel Nederland) | Do not drop; merge into the group |
| 51+ staff | not on the list yet | 1 won (aNewSpring, 48), 1 open (Invisix, 21) | Too high |
| 25+ staff | not on the list yet | 1 open (Invisix, 21) | Better floor |
| Head office in the Netherlands | not on the list yet | 13, of which 8 open deals | Rank, do not drop |

**SAM v0.** Filter B and one row per group: 13,086 rows become 12,553 companies. This is only 4% smaller
than the list. The fields on the list today cannot narrow it further. It is stored as the column `sam_v0` in
`data/tam/tam_v0.csv` (12,752 rows marked 1) and shown on the dashboard Companies table.

Coverage by deal source:

| Source | On the list |
|---|---|
| Outbound | 31 of 34 (91%) |
| Referral | 8 of 9 |
| Inbound | 11 of 18 (61%) |
| Nurture campaign, other, blank | 10 of 11 |

The 12 companies not on the list: 6 have a foreign head office or are not a real target (AltairGlobal,
Boundless Immigration, Get Your Guide, Global Workforce Advisory, Immensa, DSCA), 1 is a test-like record
(Laughnlearn), and 5 are Dutch companies outside the labour register (Orion, EUCLYD, Channable, RJC, Last
Mile Solutions). Two of those five were won this year (Orion, EUCLYD).

**So what**

1. The list itself holds 83% of this year's deal companies and 91% of the outbound ones. The weak step is
   the name match: it finds 53%. Fixing it is worth more than any filter.
2. The public or non-profit flag must not be a SAM filter. It would have removed 2 of the 10 wins of 2026.
3. A 51+ staff cut costs a win. A floor of 25 staff costs no win in this set. Staff numbers are not on the
   list yet, so this is the next field to add.
4. Sales works 8 open deals with a foreign head office (Tesla, Kraft Heinz, Mercer, Sirva, JetBrains,
   Mistral, ClearBank, Immensa). The ICP says head office in the Netherlands. None of the foreign ones is
   a real win yet (Boundless is a partner). Keep them in SAM with a lower rank until these deals close,
   then decide with Marieke.
5. For the weekly math: 12,553 companies at 200 prospected a week is more than five years of supply, so
   SAM v0 does not solve ranking. Ranking needs staff number and signals.

**Limits.** 72 companies and 10 wins is a small set; one company moves a row by 1 to 10 points. The
"on the list" column uses 22 hand-matched legal names. Staff numbers and country are HubSpot values of
today. The test shows what a filter loses, not how clean the remaining list is.

### 7f. Better name matching (26 Nov 2026)

**So what.** The list was never the weak part, the link to HubSpot was. With two new name rules the match finds 53 of the 60 deal companies of 2026 that are on the list (88%, was 38 or 63%). A hand-made alias file covers the rest. Every company that matches gets a web domain from HubSpot, which is the key that tools like Amplemarket need.

**What changed** (`data/pipeline/04_match_hubspot.py`, no change to the list itself):

| Rule | Example | New list rows | Hand-check |
|---|---|---|---|
| Brand is the first 2+ words of the legal name, or the same name with other spacing | Kraft Heinz → Kraft Heinz Amsterdam B.V.; Clear.Bank → ClearBank Europe N.V. | 276 | 90 checked, 1 doubtful |
| Brand is the first word of the legal name and equals the web domain; only for first words shared by 3 or fewer list companies | WoodWing → WoodWing Software B.V. | 372 | 120 checked, 8 to 10 wrong (about 7 to 8%) |
| Alias file `data/tam/aliases.csv` (HubSpot id → KvK number) | Miro → RealtimeBoard; KLM → Koninklijke Luchtvaart Maatschappij N.V. | 9 rows, 18 HubSpot records | made by hand |

Words such as Stichting, Koninklijke and Royal are now ignored when comparing. One list company can also link to several HubSpot records (duplicates such as two "abstraction" records).

**Result.**

| Measure | Before | Rules only | Rules + alias |
|---|---|---|---|
| List rows matched to HubSpot | 1,555 | 2,203 | 2,212 |
| Deal companies of 2026 found (60 on the list) | 38 | 53 | 60 |
| HubSpot customers found (55 on the list) | 34 | 44 | 50 |
| List rows with a web domain from HubSpot | 1,555 | | 2,191 (1,778 different domains) |

No earlier match changed. No deal company of 2026 was linked to a wrong list company.

**Limits.** The "rules + alias" score on the deal companies is not a fair test: the aliases were written from the same deals. The fair number is 53 of 60. Wrong single-word matches are generic words (Apple → Apple Inn Hotel B.V., Lemonade → Lemonade Agency B.V., Stork → Störk-Tronic NL B.V.); the dashboard shows them as "Probable match" with the HubSpot name, so they can be spotted. Names with no shared word (Miro, Kaleido, DLL) can only be found with trade names from KvK or by hand. The match still covers only companies that are already in HubSpot: 10,874 list rows have no match and no domain.

### 7g. Staff number from Amplemarket by name: test on 50 (26 Nov 2026)

Random sample of 50 from the 10,579 rows that are in SAM v0 and not in HubSpot. Looked up by name (legal form removed) with `search_companies`, 25 names per call. Amplemarket returns at most one best guess per name and no match score. Results judged by hand.

| Result | Companies | Share |
|---|---|---|
| Right company, Dutch record | 21 | 42% |
| Right company, but the number is the worldwide group (Fugro, Damen, Medpace) | 9 | 18% |
| Wrong company (Forza IT Group → Forza Italia, Apptitude → Swiss firm) | 11 | 22% |
| No result | 9 | 18% |

- The staff number is an Amplemarket estimate (LinkedIn based), not an official figure. Size band and estimate sometimes disagree (Acquaint: band 11-50, estimate 58).
- Of the 21 clean results, 7 have 51+ staff (33%), 8 have 25+, 13 have fewer than 25.
- So what: a name lookup gives a usable number for about 4 in 10 companies and a silently wrong one for 2 in 10. It cannot be the staff filter for the whole list. It can work as a first pass if only results with a matching name and a Dutch location are kept.

## Sources

- KvK price list 1 January 2026: https://production-site-nl.kvk.bloomreach.cloud/binaries/content/assets/kvkwebsite-nl/categorie/handelsregister/tarievenoverzicht_1_januari_2026.pdf
- KvK selections and fields: https://www.kvk.nl/producten-bestellen/kvk-handelsregister-adressen-offline/ and https://www.kvk.nl/producten-bestellen/kvk-handelsregister-adressen-offline-rubrieken/

- KvK public search: https://www.kvk.nl/zoeken/ ; KvK API prices: https://developers.kvk.nl/nl/pricing
- CBS, Bedrijven naar omvang (dashboard economie): https://www.cbs.nl/nl-nl/visualisaties/dashboard-economie/bedrijven

- Sales slide "A large market with room to grow" (shared by Johannes, 25 Nov 2026)
- Amplemarket MCP `search_companies`, run 25 Nov 2026 (company-level only, no credits used)
- SEO, "Kunde, kosten en keuzes" (June 2024): https://zoek.officielebekendmakingen.nl/blg-1150158.pdf
- Kamervragen 30%-regeling, Aanhangsel 2024–2025 nr. 1773: https://berthub.eu/tkconv/getraw/2025D13726
- IND openbaar register arbeid: https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid
- IND jaarcijfers 2025: https://ind.nl/nl/documenten/02-2026/ind-jaarcijfers-2025.pdf
- Eerste Kamer, Aanscherping eisen erkend referentschap (July 2025): https://eerstekamer.nl/9370000/1/j4nvgs5kjg27kof_j9vvkfvj6b325az/vmp3lh7fd7zv
- CBS StatLine 84809NED, 84808NED, 86281NED: https://opendata.cbs.nl
- NFIA results 2025: https://www.rijksoverheid.nl/actueel/nieuws/2026/02/12/aandeel-rd-binnen-buitenlandse-investeringen-neemt-toe-in-2025
