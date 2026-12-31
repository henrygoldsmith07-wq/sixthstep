# Recurring miss classes

Each round's pull request runs `npm run check:miss-classes` (and the suite runs it as a test). The script fails on any of these, so a reviewer reads pass or fail instead of re-reviewing by eye.

| Miss class | How the check catches it |
| --- | --- |
| A screen or component that is written but never mounted | Every `components/*.tsx` must be imported by another file in `app/`, `components/` or `lib/`. |
| A design sheet styling classes that do not exist in the markup | Every class selector in `app/design-pass.css` must appear somewhere in `app/`, `components/` or `lib/`. |
| Light palette leaking into dark mode | `app/design-pass.css` must carry a `prefers-color-scheme: dark` block, and the dark tokens must define paper, surface, ink, muted and all seven view accents. |
| A token pairing below WCAG AA | Every ink/muted-on-paper, ink/muted-on-surface and accent-on-tint pair is measured in both light and dark; anything under 4.5:1 fails. |

Miss classes that are caught by unit tests instead of the script:

- A backup with unknown fields at any depth being silently stripped (`tests/reliability.test.ts`, `tests/storage-integrity.test.ts`).
- Invented numbers in AI-drafted reflection text (`tests/ai.test.ts`).
- A malformed AI response body being accepted (`tests/ai.test.ts`, `tests/api.test.ts`).
- A place lookup or search matching fragments inside other words (`tests/location.test.ts`, `tests/domain.test.ts`).
- README counts drifting from the suite (`npm run check:readme-counts`).
