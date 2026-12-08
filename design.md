# Design: FreelanceOS

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen (the signed-in app); the landing and the public invoice are pages
- Theme: Coral (deal 3/3, seed invoicing-time-tracking-expenses-1915·ffb8763e·2026-12-08·r0)
- Axes: light/grotesk-sans/warm · posture: restrained · a matching dark mode is kept (the `.dark` block in `tokens.css`)

## Tokens
`src/app/tokens.css` is the source of truth. The roles (light):
```css
:root {
  --color-paper: oklch(97% 0.006 55);  --color-paper-2: oklch(94.5% 0.007 55);  --color-paper-3: oklch(91.5% 0.009 55);
  --color-ink: oklch(21% 0.012 38);  --color-ink-2: oklch(29% 0.013 40);  --color-ink-3: oklch(47% 0.013 45);  --color-rule: oklch(87% 0.009 55);
  --color-signal: oklch(74% 0.125 30);  --color-signal-ink: oklch(21% 0.012 38);  --color-focus: oklch(54% 0.17 30);
  --color-cotton: oklch(98.8% 0.0045 80);  --color-board: oklch(22% 0.011 40);  --color-paid: oklch(55.5% 0.15 33);
  --font-display: "General Sans", ui-sans-serif, system-ui, sans-serif;  --font-body: var(--font-display);  --font-outlier: Geist Mono;
  --radius-card: 8px;  --radius-input: 6px;  --rule-hair: 1px;  --shadow-card: 0 1px 2px oklch(20% 0.01 35 / 0.05);
}
```
Renamed from the theme for shadcn, which owns `--color-accent` and `--color-muted`: accent is `--color-signal`, muted is `--color-ink-3`.
The spacing scale, the type scale (1.2), the easings and the durations are the scaffold's and live in `tokens.css`.

## shadcn mapping
`src/app/globals.css` points shadcn's roles at these tokens: background paper, card and popover cotton, primary the ink board, secondary and accent paper-3, muted paper-2 with ink-3 text, border rule, input ink-3 (a field edge needs 3:1), ring focus. Charts use one warm family: ink-2, signal, ink-3, rule-2, signal-2.

## Use
- Coral (signal) marks focus, link underlines and the one settled state (paid). Never a band, a fill behind text or a head.
- Figures in a column use the `fig` utility: Geist Mono, tabular. A price in a sentence or a head stays General Sans.
- Labels: General Sans 500, a step smaller, sentence case, ink-3. No tracked capitals.
- Status is a word plus a colour, never colour alone.

## Controls
- Primary: ink board fill · 8px radius · 36px (shadcn default size), 44px touch target on phones
- Secondary: outline on paper, or the paper-3 fill · same radius and height
- Pressed: 1px down on `:active`. Transitions name their properties.

## Motion
- Character: still. State changes only, at `--dur-micro` / `--dur-short`; under reduced motion everything ends at once.

## Exports
`tokens.css` in this project, as a Tailwind 4 `@theme` block (utilities: `bg-paper`, `text-ink-3`, `font-display`, `rounded-card`).
