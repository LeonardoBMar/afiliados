---
name: "KuroTech BR — Tech Editorial (Dark & Light)"
description: "Minimalist dual-theme (Obsidian Dark & Alabaster Light) design system for a precision PC hardware & peripherals platform in Brazil, combining editorial restraint with monospace technical telemetry."
---

## Overview

**KuroTech BR** (Tech Editorial system) treats PC hardware and competitive peripherals like precision industrial objects—closer to Apple Pro, Linear, Raycast, and Vercel than a noisy RGB gaming store. The system supports **Tema Escuro (Obsidian)** and **Tema Claro (Alabaster)** via semantic CSS tokens, prioritizing generous negative space, crisp hairline boundaries, studio-lit hardware, and surgical status LEDs so both first-time builders and seasoned enthusiasts can make confident decisions without visual clutter.

- **Audience:** Brazilian PC gamers, creators, and hardware enthusiasts ranging from beginners seeking a guided, zero-bottleneck build to experts comparing component prices and specs.
- **Personality:** Precise, calm, editorial, technical, and trustworthy.
- **Language:** Brazilian Portuguese (`pt-BR`), with currency formatted in Reais (`R$`).

## Colors

All semantic color roles adapt automatically between **Tema Escuro** (`:root` default) and **Tema Claro** (`html.light`) via CSS custom properties in `tailwind.config.js`.

- **Tema Escuro (Obsidian):** Deep obsidian canvas (`#09090B`) stepping outward to matte graphite (`#111114`, `#16161A`, `#1F1F25`), pure white primary CTAs (`#FFFFFF` / `#09090B`), soft white copy (`#F4F4F5`), titanium gray metadata (`#A1A1AA`), emerald (`#10B981`) and ice blue (`#60A5FA`) status LEDs.
- **Tema Claro (Alabaster):** Crisp architectural alabaster canvas (`#FAFAFA`) stepping to pure white elevated cards (`#FFFFFF`) and zinc containers (`#F4F4F5`, `#E4E4E7`), obsidian primary CTAs (`#09090B` / `#FFFFFF`), deep obsidian ink (`#09090B`), slate metadata (`#52525B`), and deepened emerald (`#065F46`) / cobalt (`#1D4ED8`) accents for WCAG AA+ contrast.

```yaml
colors:
  surface: "#09090B"
  on-surface: "#F4F4F5"
  surface-container-low: "#111114"
  surface-container: "#16161A"
  surface-container-high: "#1F1F25"
  on-surface-variant: "#A1A1AA"
  primary: "#FFFFFF"
  on-primary: "#09090B"
  secondary: "#18181B"
  on-secondary: "#F4F4F5"
  outline: "#3F3F46"
  outline-variant: "#232329"
  success: "#10B981"
  on-success: "#09090B"
  success-container: "#064E3B"
  on-success-container: "#6EE7B7"
  info: "#60A5FA"
  on-info: "#09090B"
  warning: "#F59E0B"
  on-warning: "#09090B"
  error: "#EF4444"
  on-error: "#1C1C1C"
```

```yaml
colors-light:
  surface: "#FAFAFA"
  on-surface: "#09090B"
  surface-container-low: "#FFFFFF"
  surface-container: "#F4F4F5"
  surface-container-high: "#E4E4E7"
  on-surface-variant: "#52525B"
  primary: "#09090B"
  on-primary: "#FFFFFF"
  secondary: "#F4F4F5"
  on-secondary: "#09090B"
  outline: "#D4D4D8"
  outline-variant: "#E4E4E7"
  success: "#065F46"
  on-success: "#FFFFFF"
  success-container: "#ECFDF5"
  on-success-container: "#065F46"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  warning: "#D97706"
  on-warning: "#FFFFFF"
  error: "#DC2626"
  on-error: "#FFFFFF"
```

## Typography

High-contrast pairing of **Inter** (geometric neo-grotesque for editorial headlines and clean UI copy) with **JetBrains Mono** (technical monospace with tabular figures for all prices in `R$`, FPS, Watts, Hz, grams, and dimensions).

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 62px
    letterSpacing: -1.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.75px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.8px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: -0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-xs:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop-first `1280px` max-width container with generous horizontal margins and vertical section rhythm (`64px` between major bands, `24px` bento grid gaps, `24px`–`32px` internal card padding). Floating top navigation uses glassmorphism (`backdrop-blur-md`) and remains identical across all screens.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy is achieved through subtle tonal steps (`#09090B` → `#111114` → `#16161A`), `1px` hairline borders (`border-outline-variant`), and a faint top-edge specular highlight (`inset 0 1px 0 rgba(255,255,255,0.06)`) on cards—never heavy drop shadows or glowing neon blobs. Floating bars (top navigation, workbench telemetry bar, setup hotspot tooltips) use translucent dark glass (`bg-surface-container/80 backdrop-blur-xl`).

## Shapes

Precision industrial radii: `16px` (`lg`) for Bento cards and studio showcases, `12px` (`md`) for inner hardware pedestals and rows, `8px` (`DEFAULT`) for buttons and inputs, and `full` for status pills, switches, and navigation tabs.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Crisp, mechanical transitions (`120ms`–`220ms`) with zero decorative looping, except for subtle hardware-like status LEDs on live price-low indicators and active setup hotspots.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, technical yet approachable, zero hype or gamer clichés.
- **Formatting:** All Brazilian prices use `R$ X.XXX` or `R$ X.XXX,XX` in `JetBrains Mono` with `tabular-nums`. Hardware specs (`AM4`, `DDR5`, `420W / 650W`, `<60g`, `8KHz`) use concise technical badges.
- **Action Labels:** Clear outcome-oriented Portuguese verbs (`Ver melhores preços`, `Comprar`, `Copiar Link Curto`, `Ver na loja`, `Enviar meu Setup`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
