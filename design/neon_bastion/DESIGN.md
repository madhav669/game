---
name: Neon Bastion
colors:
  surface: '#10131a'
  surface-dim: '#10131a'
  surface-bright: '#363940'
  surface-container-lowest: '#0b0e14'
  surface-container-low: '#191c22'
  surface-container: '#1d2026'
  surface-container-high: '#272a31'
  surface-container-highest: '#32353c'
  on-surface: '#e1e2eb'
  on-surface-variant: '#b9cacb'
  inverse-surface: '#e1e2eb'
  inverse-on-surface: '#2e3037'
  outline: '#849495'
  outline-variant: '#3b494b'
  surface-tint: '#00dbe9'
  primary: '#dbfcff'
  on-primary: '#00363a'
  primary-container: '#00f0ff'
  on-primary-container: '#006970'
  inverse-primary: '#006970'
  secondary: '#ffb1c4'
  on-secondary: '#65002e'
  secondary-container: '#ff4a8d'
  on-secondary-container: '#590028'
  tertiary: '#fff4e8'
  on-tertiary: '#412d00'
  tertiary-container: '#ffd386'
  on-tertiary-container: '#7d5800'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#7df4ff'
  primary-fixed-dim: '#00dbe9'
  on-primary-fixed: '#002022'
  on-primary-fixed-variant: '#004f54'
  secondary-fixed: '#ffd9e1'
  secondary-fixed-dim: '#ffb1c4'
  on-secondary-fixed: '#3f001a'
  on-secondary-fixed-variant: '#8f0044'
  tertiary-fixed: '#ffdea8'
  tertiary-fixed-dim: '#ffba20'
  on-tertiary-fixed: '#271900'
  on-tertiary-fixed-variant: '#5e4200'
  background: '#10131a'
  on-background: '#e1e2eb'
  surface-variant: '#32353c'
typography:
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: 0em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 22px
    letterSpacing: 0em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: 0.01em
  hud-counter-lg:
    fontFamily: JetBrains Mono
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 26px
    letterSpacing: 0.02em
  hud-counter-md:
    fontFamily: JetBrains Mono
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.06em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.08em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 0.75rem
  margin: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

Neon Bastion is a vertical 2D arcade tower defense game built for mobile players who crave fast-paced, high-stakes tactical action. The interface must evoke the electric tension of a modern arcade cabinet fused with a sleek sci-fi tactical HUD—sharp, responsive, and immediately readable under pressure.

The design system blends **Dark Glassmorphism** with **High-Contrast / Bold** arcade energy. Deep obsidian and dark slate surfaces recede into the background, allowing glowing vector neon accents to command attention for critical gameplay states, turret upgrades, and wave alerts. Every element is engineered for thumb-friendly mobile interaction, prioritizing instant visual feedback, crisp 1px neon framing, and zero visual clutter during active combat.

## Colors

The palette is anchored in a deep **Obsidian** (`#0B0E14`) canvas that maximizes contrast for glowing vector elements and reduces eye strain during extended mobile sessions. Elevated **Dark Slate** (`#131824`) surfaces and translucent dark glass panels (`rgba(19, 24, 36, 0.72)`) separate HUD overlays from the active battlefield.

- **Primary — Electric Cyan (`#00F0FF`):** Reserved for primary actions, selected turret states, shield/energy indicators, and active navigation highlights.
- **Secondary — Vibrant Magenta (`#FF007F`):** Signals enemy waves, boss alerts, critical damage, and high-priority combat warnings.
- **Tertiary — Amber Gold (`#FFB800`):** Denotes currency, resource counters, star ratings, and premium upgrade tiers.
- **Extended Semantic Accents:**
  - **Neon Purple (`#9D4EDD`):** Used for special abilities, tech-tree unlocks, and arcane/plasma turret classes.
  - **Emerald Green (`#00E676`):** Dedicated to ad-boost rewards, health regeneration, and positive confirmation states.
- **Text & Borders:** Pure white (`#FFFFFF`) for primary HUD values, cool slate (`#94A3B8`) for secondary labels, and 1px neon borders at 25%–50% opacity for inactive states, escalating to 100% opacity with outer glow when active.

## Typography

Typography pairs geometric precision with tabular clarity so players can parse wave timers, gold counters, and DPS stats at a glance.

- **Headlines (`Space Grotesk`):** Bold, geometric, and slightly condensed, used for wave announcements, modal titles, and turret names.
- **Body (`Inter`):** Clean and neutral for ability descriptions, tutorial tooltips, and settings menus.
- **HUD & Labels (`JetBrains Mono`):** Enforced with `font-variant-numeric: tabular-nums` across all timers, resource counters, and stat readouts to prevent layout jitter when numbers tick rapidly. Uppercase `label-lg` and `label-sm` styles use wide tracking (`0.06em`–`0.08em`) for arcade-style badges and button tags.

## Layout & Spacing

Designed for **vertical 9:16 mobile viewports**, the layout uses a **fluid 4-column grid** with `0.75rem` (12px) gutters and `1rem` (16px) outer safe margins.

- **Top HUD Zone:** Anchored below the device safe-area inset, housing wave progress, currency counters, and pause/speed controls in compact horizontal clusters.
- **Playfield Zone:** Occupies the central 65%–70% of the screen, kept unobstructed except for contextual turret upgrade radial/floating menus.
- **Bottom Action Dock:** Positioned within the natural thumb zone, containing the turret build bar, active ability triggers, and ad-boost CTA.

On wider tablet screens, the central playfield maintains its vertical aspect ratio while HUD panels expand gracefully into flanking sidebars without stretching touch targets.

## Elevation & Depth

Depth is achieved through **Dark Glassmorphism** and **Neon Edge Lighting** rather than heavy drop shadows:

- **Base Canvas (`#0B0E14`):** The deepest layer, reserved for the game world backdrop.
- **Elevated Slate Cards (`#131824`):** Used for persistent menus, shop cards, and turret inspection sheets, framed with a crisp `1px solid` border.
- **Glassmorphic HUD Overlays:** Translucent dark slate (`rgba(19, 24, 36, 0.75)`) with `backdrop-filter: blur(12px)` so battlefield action remains faintly visible behind modals and floating bars.
- **Neon Glow Hierarchy:** Active or selected elements emit a subtle outer glow (`0 0 12px` at 35%–45% opacity of their accent color), immediately distinguishing interactive targets from passive containers.

## Shapes

The design system uses a **Rounded (`2`)** shape language (`0.5rem` / 8px base radius, `1rem` / 16px for large cards and modals), balancing sleek sci-fi geometry with approachable mobile touch targets. Status badges, wave counters, and ad-boost pills use full pill rounding (`9999px`) to stand apart from rectangular turret cards and action buttons.

## Components

- **Buttons:**
  - *Primary Action (Cyan `#00F0FF`):* Dark slate fill with a 1px `#00F0FF` border, subtle outer cyan glow, and bold uppercase `JetBrains Mono` label. Scales to `0.96` on press.
  - *Ad-Boost / Reward CTA (Emerald `#00E676`):* High-contrast emerald fill or glowing emerald border with a play-icon prefix, reserved for 2x speed, free gold, or revive prompts.
  - *Destructive / Sell (Magenta `#FF007F`):* Outlined magenta button used for selling turrets or aborting waves.
- **HUD Pill Badges:** Full-pill containers (`#131824` at 85% opacity) with 1px tinted borders, housing a leading vector icon and tabular `JetBrains Mono` counter (e.g., Gold, Lives, Wave).
- **Turret & Upgrade Cards:** Elevated `#131824` cards with `1rem` radius, 1px slate-blue border (`rgba(148, 163, 184, 0.2)`), and an active state that shifts the border to `#00F0FF` with a `12px` outer glow.
- **Chips & Filters:** Compact pill chips for filtering turret classes (Kinetic, Plasma, Laser) in the armory; inactive chips use muted slate borders, active chips fill with 15% opacity accent tint.
- **Lists & Stat Rows:** Horizontal key-value rows separated by `1px` hairlines (`rgba(255, 255, 255, 0.06)`), pairing `Inter` stat labels on the left with `JetBrains Mono` values and delta indicators (`+12 DPS` in `#00E676`) on the right.
- **Toggles, Checkboxes & Inputs:** Custom neon-accented switches and checkboxes with `#00F0FF` active states; text inputs (for player tags or promo codes) use `#0B0E14` recessed fills with 1px `#00F0FF` focus rings.