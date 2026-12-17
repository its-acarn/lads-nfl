# Hub page design

**Date:** 2026-12-17
**Size:** small change

## Intent

A new page that lists every tool and article on the site in one place, built mainly for phones. Today the seven articles in `public/` aren't linked from anywhere, and the sidebar is switched off (`components/Layout.tsx`), so the site has no navigation at all.

## Goals / non-goals

- Goal: one tap from the hub to any article or tool, comfortable on a phone.
- Goal: it looks like the articles (same colours, fonts and dark mode).
- Non-goal: changing `/`. It keeps redirecting to `/league`.
- Non-goal: live data. The hub is just links.
- Anti-goal: shipping a JS bundle or a heavy page for a list of links.

## Approaches

- **A. Static `public/hub.html` (picked).** Hand-written HTML/CSS in the articles' style. Loads instantly on phones with no JS. The cost is adding one `<a>` block by hand when a new article is published.
- B. Next.js `pages/hub.tsx` with Chakra. Could show live data later, but it ships the full app bundle and would look like the tools rather than the articles.
- Not taken: turning `/` into the hub, because a new page was asked for.

## Design

- **File:** `public/hub.html`, served at `/hub.html` (and `/lads-nfl/hub.html` on GitHub Pages).
- **Links are relative** (`cup.html`, `league`) so they work under the GitHub Pages `basePath` as well as in `next dev`.
- **Look:** the articles' design tokens: `--paper`, `--card`, `--ink` and the rest, Archivo for headings, IBM Plex Mono for labels, Newsreader for blurbs. Light and dark both follow `prefers-color-scheme`.
- **Layout:** one column with a max width of about 640px and a 16px side gutter. A masthead first, then two sections:
  - **Articles**, newest first. Each card shows the title, a one-line blurb (from the article's meta description, shortened) and a small date or tag label:
    Bracket and Bowl (playoffs), The Four Lads Cup, Does Week 1 Matter?, Bargains and Busts (waiver wire), Futures and Regrets (dynasty trades), The Trade Ledger, Six Rings, One Formula (champions).
  - **Tools:** League, Form, Waivers, Trades, Age, Weight, Teams, Heatmap, Draft Analyser, Names, each with a one-line description.
- **Phone details:** every card is a full-width tap target of at least 48px with an obvious pressed state, no horizontal scroll, and a readable size without zooming.

## My calls (check these)

- All ten tools are listed, including Names, Teams, Heatmap and Draft Analyser, which aren't in the sidebar. Any that are broken or unwanted can be dropped.
- The articles don't get a "back to hub" link. That would mean editing all seven files; it can be a follow-up.
- Tool descriptions are mine, written from what each page does.

## Left to the builder

The exact copy, card styling and masthead wording.
