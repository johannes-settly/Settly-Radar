# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + Tailwind CSS + shadcn/ui, in `dashboard/`, run locally. No deploy until the market numbers are agreed.

## Users

Marieke (CEO, decider) and the sales team (Paul, Mahshad), facilitated by Johannes. They use it to agree on one TAM/SAM/SOM and to see whether the market can sustain the weekly pipeline targets.

## Product Purpose

Radar is the discovery project for Settly's sales pipeline. The market dashboard sets three market-size sources side by side: the sales slide, Amplemarket's database counts and Claude's independent estimate from official NL sources. It shows the method and the gaps, so the team can sign off on one number.

## Positioning

Settly-specific: it combines public NL sources (IND, 30% ruling, CBS, NFIA) with Settly's own data. Generic tools under-cover Settly's niche ICP.

## Operating Context

The dashboard is reviewed in team check-ins and 1:1s, usually on a laptop or a shared screen. Every number needs a source and has to tie back to the weekly pipeline math (200 prospected, 30 added and 3 meetings a week; 21 new companies for ~€2.1M H1 ACV).

## Capabilities and Constraints

- Company-level data only. No personal contact data (GDPR).
- Estimates are shown as ranges with their assumptions.
- The Chrono vs Amplemarket tool decision is still pending (~end Nov 2026). The dashboard is a read-only view and is not built on top of either tool.

## Brand Commitments

Follow the settly.nl website design system, not the sales-slide style: Instrument Sans (display, 600) + Roboto (body) + Roboto Mono (uppercase eyebrows); ink #262d40 / #1b2233, muted #5c6e9e, forest #0f7a54 / soft #ebfaf0, shell #f3f5fa, line #e6eaf3; white canvas with a soft forest/sky radial wash; white cards with 1px line borders and soft ink shadows; dark navy primary. Logo: `dashboard/public/logo-settly.svg`. Tokens live in `dashboard/app/globals.css`.

## Evidence on Hand

- The sales slide (TAM ~19k hires/yr, SAM ~1,400 companies, SOM ~450, 35→56 clients, plan to win 21)
- Amplemarket counts (`research/tam-sam-som.md`)
- Official-source research (`research/tam-sam-som.md`)

No customer names or testimonials.

## Product Principles

- Topline first: every number traces back to meetings and signed ACV.
- Show the method, not just the number.
- Name disagreements between sources rather than averaging them away.
