---
name: PLD Acreditados
description: A restrained administrative register for reviewing accredited customers.
colors:
  forest-ink: "#123d3a"
  deep-forest: "#0e302e"
  register-sage: "#e1e9d1"
  paper: "#f7f8f3"
  ground: "#eef1e9"
  ink: "#182321"
  muted: "#596761"
  rule: "#cbd3c9"
  rule-light: "#e2e7df"
  brick: "#a43e31"
  brick-pale: "#f5e7e2"
  green-pale: "#e6efe5"
  warning: "#79500f"
  warning-pale: "#f5eddc"
typography:
  display:
    fontFamily: '"Public Sans", "Segoe UI", Arial, sans-serif'
    fontSize: "clamp(34px, 4vw, 52px)"
    fontWeight: 500
    letterSpacing: "-0.035em"
  headline:
    fontFamily: '"Public Sans", "Segoe UI", Arial, sans-serif'
    fontSize: "clamp(26px, 2vw, 32px)"
    fontWeight: 600
    lineHeight: "1.15"
    letterSpacing: "-0.025em"
  title:
    fontFamily: '"Public Sans", "Segoe UI", Arial, sans-serif'
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "1.3"
  body:
    fontFamily: '"Public Sans", "Segoe UI", Arial, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.5"
  label:
    fontFamily: '"Public Sans", "Segoe UI", Arial, sans-serif'
    fontSize: "11px"
    fontWeight: 600
rounded:
  square: "0px"
  control: "2px"
  magnifier: "50%"
spacing:
  tight: "5px"
  compact: "8px"
  comfortable: "16px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.forest-ink}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "9px 15px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.control}"
    padding: "9px 15px"
    height: "40px"
  button-danger:
    backgroundColor: "#fffaf8"
    textColor: "{colors.brick}"
    rounded: "{rounded.control}"
    padding: "9px 15px"
    height: "40px"
  input-search:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "0 13px"
    height: "44px"
  input-filter:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "9px 30px 9px 11px"
    height: "44px"
  navigation-item:
    backgroundColor: "{colors.register-sage}"
    textColor: "{colors.deep-forest}"
    rounded: "{rounded.square}"
    padding: "10px 12px"
    height: "44px"
  status-badge:
    backgroundColor: "{colors.green-pale}"
    textColor: "#25553b"
    rounded: "{rounded.square}"
    padding: "3px 7px"
  record-panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "19px"

# Design System: PLD Acreditados

## Overview

**Creative North Star: "Administrative Register"**

The interface treats each accredited customer as a maintained record: searchable,
comparable, and easy to inspect without losing the index. Public Sans, compact
labels, aligned fields, and fine rules create a practical register rather than
a metric-first dashboard. The palette stays close to the work: forest green
anchors navigation, pale sage marks selection, and warm paper tones keep dense
records readable.

Surfaces remain flat. Hierarchy comes from alignment, full borders, and restrained
tonal shifts; color is reserved for navigation state, status, warnings, and
destructive actions. The same compact controls and clear focus treatment carry
through the authenticated shell, forms, and record details.

**Key Characteristics:**
- A deep-green navigation frame around a light, low-glare workspace.
- Record identity and status use consistent alignment and compact hierarchy.
- Flat surfaces separated by fine rules instead of decorative elevation.

## Colors

Forest green is the structural accent; sage indicates selection, while brick and
amber are reserved for meaningful states.

### Primary
- **Forest ink** (`forest-ink`): Navigation, headings, primary actions, and links.
- **Deep forest** (`deep-forest`): Hover and pressed emphasis on primary controls.

### Secondary
- **Register sage** (`register-sage`): Active navigation and the selected record row.
- **Pale record green** (`green-pale`): Positive status badges.

### Tertiary
- **Brick** (`brick`): Destructive actions and inactive states.
- **Caution amber** (`warning`): Warning messages and caution states.

### Neutral
- **Paper** (`paper`): Tables, panels, and form surfaces.
- **Ground** (`ground`): The workspace canvas.
- **Ink** (`ink`): Primary copy.
- **Muted** (`muted`): Supporting copy.
- **Rule** and **light rule** (`rule`, `rule-light`): Full separators and table rows.
- **Pale brick** and **pale amber** (`brick-pale`, `warning-pale`): Soft state backgrounds.

### Named Rules
**The Register Accent Rule.** Use sage only to identify the current navigation item or selected record; it is not a general decoration.

**The Reserved Warning Rule.** Brick and amber communicate destructive, inactive, or caution states; do not use them as routine accents.

## Typography

**Display Font:** Public Sans (with Segoe UI and Arial fallbacks)  
**Body Font:** Public Sans (with Segoe UI and Arial fallbacks)

**Character:** A clear, neutral sans keeps Spanish labels and identifiers quick
to scan. The hierarchy is created with size and weight rather than a decorative
display face.

### Hierarchy
- **Display:** Medium weight; used for the login statement.
- **Headline:** Semibold, compact line height; used for page titles.
- **Title:** Semibold; used for record names and form section titles.
- **Body:** Regular weight with generous line height for reading record data.
- **Label:** Compact and semibold; used for controls, statuses, and table headers.

### Named Rules
**The Public Sans Rule.** Keep one sans-serif family across navigation, data, forms, and headings; distinguish roles through scale and weight.

## Layout

The authenticated workspace uses a fixed-width navigation rail beside a flexible
content region on wide screens. The accredited index remains the anchor; a
selected record sits beside it when space permits and moves below it on narrower
screens. At tablet widths the navigation becomes a horizontal strip, and the
index table scrolls horizontally rather than compressing identifiers into
unreadable columns.

Filters share a single row when there is room and become a two-column group on
small screens. The spacing rhythm is compact within controls and rows, with
larger gaps between sections. Responsive behavior is defined at 1280px, 900px,
and 620px.

## Elevation & Depth

The system is flat by default and uses no box shadows. Full one-pixel borders,
subtle background shifts, and deliberate spacing distinguish adjacent surfaces.

**The Ruled Surface Rule.** Separate panels and data groups with complete,
low-contrast rules; do not add a shadow to duplicate a border.

## Shapes

Controls and panels use square corners or a very small radius. The search
magnifier is the only circular geometry. Status badges stay rectangular and
compact; borders define surfaces without ornamental framing.

## Components

### Buttons
- **Primary:** Forest fill, white text, compact rectangular shape; darkens on hover.
- **Secondary:** Paper fill with a full muted border; sage tint on hover.
- **Destructive:** Pale brick surface and brick text; stronger border on hover.
- **Focus:** A clearly visible forest-tinted outline; disabled controls remain visibly subdued.

### Inputs and Filters
- White field, full neutral border, square corners, and a compact 44px control height.
- Search pairs a simple magnifier with a text field; focus changes the border and adds an outline.
- Filters keep their labels programmatically associated with their controls.

### Status Badges
- Small uppercase text inside a lightly tinted, fully bordered rectangle.
- Green indicates active; pale brick distinguishes inactive.

### Navigation
- Unselected items remain transparent with light text on the forest rail.
- The active item uses a sage fill and dark-green text; on small screens the rail becomes horizontally scrollable.

### Record Index and Detail
- The index uses a ruled table with aligned identifiers and a full-row sage selection state.
- The detail panel uses a pale heading band, compact actions, and aligned label/value rows.

## Do's and Don'ts

### Do:
- **Do** use full borders and tonal shifts to establish structure.
- **Do** reserve the sage tint for active navigation and selected records.
- **Do** keep data labels, status, and actions legible at narrow widths.
- **Do** preserve a visible keyboard focus outline.

### Don't:
- **Don't** add decorative shadows to flat, ruled surfaces.
- **Don't** use brick or amber as routine decoration.
- **Don't** replace the record index with a metric-first dashboard pattern.
