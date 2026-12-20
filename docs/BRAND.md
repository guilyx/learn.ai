# learn.ai brand: "Chart"

learn.ai plots a course through AI. The look borrows from navigation charts: warm paper, navy survey ink, and one magenta course line. It's a light, editorial palette on purpose, so it doesn't look like every dark, neon AI site.

## The mark

A ball resting at the bottom of a valley. That's the picture behind the whole course: learning means finding the lowest point of the loss. On the site the ball is magenta and rolls into place on the completion screen. The favicon is the same mark on a navy tile.

Wordmark: `learn.ai` in Geist semibold, with the dot in magenta.

## Type

- **Geist** for everything you read.
- **Instrument Serif, italic** for one accent word per heading, in magenta. Example: "Understand AI by *seeing* it."
- **Geist Mono** for numbers, code and readouts.

## Colour

All colours are defined once, in OKLCH, in `scripts/palette.ts`, for two themes: "Chart" (light) and "Night chart" (dark). `npm run palette` turns them into hex for JavaScript (`lib/palette.generated.ts`) and Tailwind tokens (`app/palette.css`). It also sets the Python plot style and the favicon, and refuses to write if any check fails.

### Surfaces and ink

| Token | Hex | Role |
| --- | --- | --- |
| `bg` | `#f9f4ea` | Page: warm paper |
| `surface` | `#fdfbf6` | Cards, visuals (raised paper) |
| `surface2` / `surface3` | `#f2ede2` / `#eae3d6` | Insets, chips |
| `line` / `lineStrong` | `#dfd8cb` / `#c5bcae` | Hairlines / axes and borders |
| `ink` | `#152036` | Headings, body text (navy) |
| `ink2` | `#465063` | Secondary text |
| `ink3` | `#626b7b` | Captions, hints |

### Brand and meaning

Colour always means the same thing, in every visual of every chapter.

| Token | Hex | Meaning |
| --- | --- | --- |
| `signal` | `#bd1d79` | The brand. The model, its prediction, what's learned. Buttons and accents. |
| `a` | `#0073aa` | Class A, inputs, data |
| `b` | `#d34f26` | Class B, error, loss |
| `grad` | `#d58d16` | Gradients, direction of change (graphics only) |
| `violet` | `#66309e` | Hidden state, deep dives |
| `good` / `bad` | `#00746e` / `#c71f2d` | Right / wrong (always paired with ✓ / ✗) |

Levels: Explorer `#9f5a00` (ochre), Builder `#0073aa` (blue), Researcher `#66309e` (violet).

### Night chart (dark mode)

The same chart after sunset. Token names and meanings don't change; only values do. Users pick System, Light or Dark from the header toggle.

| Token | Hex | |
| --- | --- | --- |
| `bg` / `surface` | `#0b111a` / `#111723` | Navy-black paper |
| `ink` / `ink2` / `ink3` | `#f1ece3` / `#c3bdb2` / `#9c968b` | Bone ink |
| `signal` | `#ea55a6` | Magenta, lifted |
| `a` / `b` | `#6bc3f4` / `#f98455` | Blue / vermilion |
| `grad` / `violet` | `#facf4e` / `#9f75d9` | Ochre / violet |
| `good` / `bad` | `#4ac9b4` / `#f76467` | Teal / red |

In the dark theme, lightness does the separating work that hue can't. Blue and violet sit 0.13 apart in OKLCH lightness, and vermilion and ochre about the same, so the pairs stay distinct for deuteranopes and tritanopes. The engine caught both collisions on the first draft.

### How it works in code

- Every token is a CSS variable (`--color-*`, `--code-*`). `C.*` in JavaScript is `var(--…)`, so the same server-rendered SVG is right in both themes, with no flash and no re-render.
- `mix()` and `withAlpha()` return `color-mix()` strings. `hexOf()` and `rgbOf()` resolve any of those to real colours for a given theme, for canvas drawing and contrast maths.
- Static code uses Shiki's dual themes. The live editor uses the `--code-*` variables. Python plots are styled for whichever theme is active when the cell runs.
- A tiny inline script sets the theme before first paint.

### How it's engineered

- **Perceptual spacing.** Every colour is picked in OKLCH. Lightness steps are even to the eye, and hues are spread around the wheel (paper 85°, ink 264°, magenta 352°, blue 240°, vermilion 37°, ochre 72°, violet 302°, teal 188°). Chroma is reduced automatically if a colour falls outside sRGB.
- **Contrast.** Body ink is about 15:1 on paper (WCAG AAA). Every text colour is at least 4.5:1 (AA) on the surfaces it's used on, including all eight syntax colours. Ochre is only used for graphics, at 2.5:1 or more, never for text.
- **Colour-blind safe.** The script simulates protanopia, deuteranopia and tritanopia (Machado et al. 2009) and measures the OKLab distance between colours that share a chart. The two that carry meaning on their own, class A vs B and right vs wrong, stay at ΔE ≥ 0.12 under every simulation (blue/vermilion: 0.19–0.32). Every other pair stays at ΔE ≥ 0.07.

Run `npm run palette` to see the full report.

## Texture and motion

- A very faint paper grain sits over every page.
- Dotted "graph paper" grids sit behind heroes and visuals.
- Motion is calm: steps slide in, the logo ball settles, the hero network trains live. Everything respects reduced-motion settings.
