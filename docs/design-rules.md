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
