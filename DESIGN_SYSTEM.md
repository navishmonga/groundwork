# Design System — Flux Bento Architecture

**Source:** Derived from the modern high-contrast Bento Dashboard reference ("flux" Health Overview).
**Key Characteristics:**
- **Sleek Obsidian Sidebar:** Deep charcoal `#14161A` navigation container with crisp white text, active pure-white pill item with lime count badge, and a vibrant lime upgrade promo card.
- **Cool Silver/Slate Canvas:** `#EFF2F6` off-white / light slate background that gives crisp definition to cards.
- **High-Contrast Bento Cards:** Pure white `#FFFFFF` cards with generous `rounded-[24px]` to `rounded-[28px]` radius, subtle `#E3E6EC` borders, and soft ambient shadows.
- **Standout Dark Bento Card:** Charcoal `#181B20` surface with neon lime `#CBF738` and lavender `#B2B1FF` data visualization accents for dramatic visual hierarchy.
- **Pill Shape Discipline:** Fully rounded `9999px` badges, tags, filter buttons, search input, and CTA buttons.

---

## 1. Color Tokens

| Token | Hex | Usage |
|---|---|---|
| `bg-canvas` | `#EFF2F6` | Primary dashboard background canvas |
| `bg-card` | `#FFFFFF` | Bento cards, panels, floating toolbars |
| `bg-sidebar` | `#14161A` | Left navigation sidebar container |
| `bg-dark-card` | `#181B20` | Hero telemetry card (dark contrast bento) |
| `accent-lime` | `#CBF738` | Primary accent, notification badges, active progress, promo card |
| `accent-lavender` | `#B2B1FF` | Secondary accent, charts, category bubbles, soft tags |
| `accent-charcoal` | `#1E2126` | Dark badges, dark CTA pills, contrast bubble |
| `text-main` | `#121417` | Primary text and stat headlines on light cards |
| `text-muted` | `#747D8C` | Subtitles, labels, timestamps on light cards |
| `text-light` | `#FFFFFF` | Headings and primary text on dark sidebar & dark card |
| `text-light-muted` | `#949BA6` | Secondary labels on dark sidebar & dark card |
| `border-light` | `#E3E6EC` | Subtle card borders, dividers on light canvas |
| `border-dark` | `#242830` | Subtle dividers on dark sidebar & dark card |
| `status-warning` | `#FF5C5C` | Errors, deletion, alert states |

---

## 2. Typography

- **Headings:** `"Plus Jakarta Sans"`, sans-serif. Tight tracking (`tracking-tight`), weights 600, 700, 800.
- **Body & UI:** `"Inter"`, sans-serif. Weights 400, 500, 600.
- **Metric Numbers:** Bold grotesk numerals with clean comma formatting (e.g., `4,3k`, `100%`, `768 dim`).

---

## 3. Component Patterns

- **Sidebar Navigation:**
  - Active Tab: Solid pure-white pill (`bg-white text-gray-900 shadow-md font-semibold px-4 py-3 rounded-full flex items-center justify-between`) with a bright neon lime pill badge (`bg-[#CBF738] text-gray-900 font-extrabold text-xs px-2 py-0.5 rounded-full`).
  - Inactive Tabs: Rounded ghost items (`text-gray-400 hover:text-white hover:bg-white/5 transition px-4 py-3 rounded-full flex items-center gap-3`).
  - Promo Card: Electric lime card (`bg-[#CBF738] text-gray-900 rounded-[22px] p-4.5`) with rocket illustration and dark pill CTA (`bg-[#14161A] text-white rounded-full py-2 px-4 font-bold text-xs`).

- **Top Header Bar:**
  - User profile chip with circular avatar, name, role, and chevron dropdown.
  - Large bold page title + descriptive subtitle.
  - Search pill (`bg-white rounded-full px-4 py-2 border border-[#E3E6EC] text-xs`).
  - Notification bell with lime dot indicator.
  - Filter dropdown pills ("Today ⌵" / "Prod Workspace ⌵").

- **Bento Grid Cards:**
  - Standard Cards: Pure white `bg-white rounded-[26px] p-6 border border-[#E3E6EC] shadow-sm hover:shadow-md transition-all`.
  - Dark Telemetry Card: `bg-[#181B20] text-white rounded-[26px] p-6 border border-[#242830] shadow-xl`.
  - Visuals: Venn/Bubble stats with lavender, dark charcoal, and lime circles; hatched bar charts with solid lime & lavender active bars; lavender/lime dot-matrix grids.
