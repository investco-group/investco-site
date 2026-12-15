---
name: INVESTCO GROUP
description: One Jordanian group, six companies, drawn as a six-petal rosette in gold line on deep green.
colors:
  green-night: "#041a13"
  green-deep: "#072a1f"
  green-brand: "#0b3d2e"
  green-mid: "#12503c"
  green-leaf: "#1d6a50"
  gold: "#c6a15b"
  gold-bright: "#d9b871"
  gold-ink: "#7d5f27"
  jade: "#f3f6f2"
  jade-deep: "#e6eee8"
  ink: "#17241f"
  ink-muted: "#4d5a54"
  on-green: "#eef4f0"
typography:
  display:
    fontFamily: "IBM Plex Sans Arabic, Tajawal, sans-serif"
    fontSize: "clamp(2.4rem, 5.2vw, 4.25rem)"
    fontWeight: 600
    lineHeight: 1.18
  headline:
    fontFamily: "IBM Plex Sans Arabic, Tajawal, sans-serif"
    fontSize: "clamp(1.8rem, 3.4vw, 2.75rem)"
    fontWeight: 600
    lineHeight: 1.3
  title:
    fontFamily: "IBM Plex Sans Arabic, Tajawal, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 600
  body:
    fontFamily: "Inter, Tajawal, sans-serif"
    fontSize: "clamp(1rem, 1.35vw, 1.1rem)"
    lineHeight: 1.9
  wordmark:
    fontFamily: "Playfair Display, serif"
    fontSize: "1.15rem"
    fontWeight: 700
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  round: "50%"
spacing:
  section: "clamp(3.25rem, 6vw, 5.5rem)"
  gutter-desktop: "4rem"
  gutter-mobile: "1.25rem"
components:
  button-primary:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.green-night}"
    rounded: "{rounded.md}"
    padding: "0.75rem 1.6rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.gold-bright}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.green-brand}"
    rounded: "{rounded.md}"
    padding: "0.75rem 1.6rem"
  header:
    backgroundColor: "{colors.green-deep}"
    textColor: "{colors.on-green}"
  rosette-label-current:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.green-night}"
    rounded: "{rounded.md}"
---

# Design System: INVESTCO GROUP

## Overview

**Creative North Star: "The Six-Petal Rosette"**

INVESTCO GROUP is one centre with six companies around it, so the site draws exactly that: a hexafoil rosette from Arabic architectural geometry, constructed with compass circles and a hexagon, stroked in fine gold on deep green. The logo sits in the centre and each petal is a company (Cert, Tech, Mark, Safe, F&B, Trade) that links to its page. The rosette is the home page's first viewport, and a smaller copy sits in every sector and certificate header with that page's own petal lit, so sibling companies are always one tap away.

Deep green fields carry the hero, header, values, contact and footer; cool jade-white and white carry the reading sections. Gold is line work, labels on green and the one primary action. The look is rigorous and calm, like an official document drawn by hand with a compass, never decorative.

**Key Characteristics:**
- One rosette per page; geometry is structure and navigation, not ornament.
- Gold strokes, never gold fills, except the lit petal (30% gold) and the current company label.
- Start-aligned section headings closed by a gold rule ending in a small petal mark.
- Small radii, hairline borders, almost no shadows.
- Arabic-first (RTL) with full English (LTR) mirroring.

## Colors

A committed two-colour world: deep green owns whole regions, gold draws on it.

### Primary
- **Green Deep** (#072a1f): header, hero and page-hero fields, contact band, phone menu.
- **Green Brand** (#0b3d2e): values band, headings on light grounds, active tabs.
- **Green Night** (#041a13): footer; text on gold.

### Secondary
- **Gold** (#c6a15b): rosette strokes, primary button, labels and links on green.
- **Gold Bright** (#d9b871): hover state of gold elements.
- **Gold Ink** (#7d5f27): gold-coloured text on light grounds (passes AA).

### Neutral
- **Jade** (#f3f6f2): page ground for light sections.
- **Jade Deep** (#e6eee8): alternate light surface.
- **Ink** (#17241f) and **Ink Muted** (#4d5a54): body text on light grounds.
- **On Green** (#eef4f0, 76% for secondary text): text on green.

**The Line, Not Fill Rule.** Gold is a stroke. Large gold fills appear only on the primary button and the current company's label.

**The No Cream Rule.** Light sections are cool jade-white or white, never warm cream.

## Typography

**Headings:** IBM Plex Sans Arabic (owner's choice), 600 weight, balanced wrapping, covering Arabic and English headings alike.
**Body:** Inter for Latin, Tajawal for Arabic.
**Wordmarks:** Playfair Display, only inside the INVESTCO wordmarks and rosette labels, as part of the logo lockup.

### Hierarchy
- **Display** (600, clamp(2.4rem, 5.2vw, 4.25rem), 1.18): home hero title; sector/certificate h1 at the same weight.
- **Headline** (600, clamp(1.8rem, 3.4vw, 2.75rem), 1.3): section titles, start-aligned.
- **Title** (600, 1.15 to 1.35rem): company rows, vision and mission, values.
- **Body** (400, clamp(1rem, 1.35vw, 1.1rem), 1.9): leads and paragraphs, max about 36 to 46rem measure.
- **Wordmark** (700, 0.69rem INVESTCO over 0.95 to 1.15rem company name): rosette labels.

## Layout

Containers max out at 72rem (max-w-6xl). Home hero and page heros are two columns on desktop (copy on the start side, rosette on the end side; 1fr / 1.05fr on home, 1.35fr / 1fr on inner pages, 4rem gap) and stack on phones (copy first). Sections use clamp(3.25rem, 6vw, 5.5rem) vertical padding. Sector and certificate header photos hang 6rem (3rem on phones) into the next section. The home company list is a two-column index on desktop and a single column of compact rows on phones.

## Elevation & Depth

Flat with tonal layering: depth comes from green versus jade grounds and gold hairlines. Shadow vocabulary is minimal: the hanging header photo (0 30px 60px -30px rgba(4, 26, 19, 0.55)), dropdown panels (0 24px 50px -20px rgba(4, 26, 19, 0.45)) and the WhatsApp button (0 12px 26px -10px rgba(4, 26, 19, 0.6)). No coloured glows on green.

## Shapes

Small radii: 6px for tags, 8px for buttons and labels, 12px for photos, panels and form cards; circles only for icon rings and the rosette itself. Borders are 1px hairlines in green (14 to 26% alpha) on light grounds and gold (38% alpha) on green. The rosette is drawn with non-scaling strokes: rings 1 to 1.25px, petals 1.75px (2.25px when lit).

## Components

- **Rosette (signature).** SVG hexafoil, R = 190 in a 600 viewBox, six construction circles at 20% opacity, ring, dashed outer ring, hexagon, six petals and tip beads; logo in a 15% circle at the centre; HTML wordmark labels at 41.5% radius (min 44px tap target). Hover or focus lights the petal and label; the home variant shows the company's title and one-line description underneath and draws itself once on load (construction, hexagon, then petals one after another). Current company: petal filled 30% gold, label solid gold. Built by `tools/rosette.py`, behaviour in `assets/js/rosette.js`.
- **Buttons.** Primary gold with green-night text, 8px radius, 3rem tall; outline in green hairline on light, on-green hairline on dark; press scales to 0.97.
- **Header.** Solid green-deep bar on every page, on-green links with a gold underline on hover, gold "contact" button.
- **Company index.** Rows with a 4:3 thumbnail (square on phones), wordmark, title, description and a circular arrow, divided by hairlines.
- **Section heading.** Start-aligned headline closed by an 88 x 14 gold rule-and-petal mark (mirrored in English).
- **Values.** Three-column principles table on green, gold hairline dividers, no icon tiles.
- **Contact form.** Gold-hairline panel on green, inputs in green-night at 55% with gold focus ring.

## Do's and Don'ts

### Do:
- **Do** keep one rosette per page and light the current company's petal on sector and certificate pages.
- **Do** use gold (#c6a15b) as line and as the single primary action; use Gold Ink (#7d5f27) for gold text on light grounds.
- **Do** keep every data-i18n hook and test Arabic (RTL) and English (LTR).
- **Do** keep radii at 6, 8 or 12px and borders at 1px.

### Don't:
- **Don't** draw a six-pointed interlocking star (hexagram); the rosette is the six-petal hexafoil.
- **Don't** put labels or chips above headings.
- **Don't** use cream or warm-paper grounds, radial glows or coloured shadows on green.
- **Don't** build page sections as grids of icon + heading + text cards.
- **Don't** invent testimonials, client logos or statistics.
