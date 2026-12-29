# Design rules

The ten rules from @gkurttech's "How to unslop your UI, part 1" (https://x.com/gkurttech/status/2136014514784989589), as applied in SixthStep. Every UI change should keep them.

1. **No coloured left borders.** No accent bar on the left of a card, row, callout or alert. Quotes, previews and the application overview use a neutral 1px border or a plain background. The only left borders left are structural: the timeline rail in `.development-list` and the neutral divider in `.location-input`.
2. **Delete extra text.** No decorative eyebrows above page titles or section headings. A page heading is a title and at most one short sentence that helps the student act. Labels carry their own meaning; do not repeat them in a paragraph.
3. **Never nest modals.** The opportunity dialog, comparison dialog and evidence reuse dialog each open from a page, never from inside another dialog. A dialog that needs another step closes and navigates instead.
4. **Write plain copy.** Short, concrete words. No marketing voice, no exclamation marks, no taglines. Say what the thing does and what happens next.
5. **Critique it, then delete more.** After a pass, read the screen again and remove what does not earn its place.
6. **Badges are for exceptions.** A normal state is plain text. Pills and chips are kept for what needs attention: stale or unverified sources, imported or directory records, overdue dates, AI-drafted wording, and the current question status. A fresh catalogue programme reads "Source checked" as plain text; a skill name on an evidence card is a plain label, not a pill.
7. **No layout shift.** Reserve space for async content and avoid late font swaps: the Google Fonts import uses `display=optional`, so the fallback stays if the font is not ready. Loading states keep the button's size.
8. **Make the full row clickable.** List rows are one target: `.compact-record` rows are full-width buttons and an action's title is a full-width button. Secondary controls sit beside the row, not as a repeated small "View" button on the right.
9. **Study real apps.** Copy the patterns of well-made products: plain-text metadata beside a title (issue lists), neutral borders and spacing instead of accent bars, one clear primary action per screen, empty states that say what to do next.
10. **Use one skeleton.** One loading pattern across the app: a spinner inside the button that started the work (`LoaderCircle` with `.spin`). Do not add a different placeholder per screen.

## Where this lives

- `app/globals.css`, `app/workspace.css`, `app/operating-system.css` hold the shared styles.
- `components/shared.tsx` holds `Heading` (title, description, optional action) and the CSV/download helpers.
- `components/opportunity.tsx` holds `SourceBadge`: plain text for a fresh checked programme, a badge for every exception.

## Design pass: tokens, accent per screen, dark mode (29 Dec 2026)

The 29 Dec design bar (one visual anchor per screen, one accent colour per screen, real materials and soft shadows, big numerals, one idea per screen) lives in `app/design-pass.css`, imported last in `app/layout.tsx` so it overrides the base sheets.

- **Tokens.** `--paper`, `--surface`, `--surface-2`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-tint`, `--shadow-1..3` (soft, low-alpha), `--edge` (the thin light top edge) and `--numeral` are declared on `:root`.
- **One accent per screen.** The shell sets `data-view` on `.app-shell`; each view sets its own `--accent` and `--accent-tint` (home green, explore teal, tracker ochre, journal plum, evidence indigo, calendar rust, profile slate). Links, the active nav item, the primary button, the italic accent word in headings, the tracker numerals and the onboarding payoff all read `--accent`.
- **Materials.** Cards carry `--shadow-2` plus `--edge` instead of a flat border; hover lifts a card by 1px with the deeper shadow.
- **Big numerals.** `.tracker-stats strong` and the onboarding payoff use the display serif at `--numeral` with tabular figures.
- **Onboarding payoff.** `QuickSetup` shows the answers given so far as live numerals (subjects, interests, areas) on every step, so each answer visibly pays off; the three steps and their button labels are unchanged.
- **Dark mode.** `@media (prefers-color-scheme: dark)` redefines the tokens (tinted near-black `#0c1210` paper, lighter `#151d19` raised surfaces, dimmed `#101713` sidebar and topbar, ~90% white text, ~60% secondary text, softened per-view accents, 6% white top edge) and overrides the light hex colours in the base sheets, which had no dark mode at all.
