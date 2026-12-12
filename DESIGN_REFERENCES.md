# Design references

Research date: 2026-12-12. Public pages only, no logins, no purchases. Anything the research could not confirm is marked NOT VERIFIED and is not relied on.

## Rule used for every reference

No third-party component source is copied into this repository. Each effect below is written from scratch with `motion/react` (already installed) and CSS. No dependency was added. The references supplied the idea and the choreography, nothing else.

## What was verified

| Source | License as read | Verified | Use here |
|---|---|---|---|
| Motion (`motion/react`) | MIT, Motion B.V. | LICENSE file read | Primary engine: `layoutId`, `AnimatePresence`, `useScroll`, `useTransform`, `pathLength` |
| Anime.js | MIT, Julian Garnier | LICENSE file read | Not added. `createDrawable` is matched by Motion `pathLength`, so no second engine |
| Kokonut UI | MIT, kokonutUI | LICENSE file read. Individual component pages and IDs (IN-01, CD-05 and so on) NOT VERIFIED | Idea only: widget-grid summary tiles |
| React Bits | MIT plus Commons Clause. No selling, sublicensing or redistributing the components, no hosting them as a service | LICENSE read. Only Electric Border confirmed to exist. The other six NOT VERIFIED | Idea only: glare-on-hover and fade-in-view, rewritten in CSS and Motion |
| Aceternity UI | Terms reserve all rights and forbid reproducing or redistributing. No commercial grant found | Terms page read | No code used. Tracing-beam idea re-drawn as a Motion `pathLength` line |
| Skiper UI | NOT VERIFIED. The listed ids (16, 19, 37, 41, 52, 53, 58, 63, 99, 101) did not appear on the homepage, terms page 404, registry page rate limited | Not verified | No code used. Animated number written from scratch with Motion `animate` |
| Uberdesigner receipt study | Reference page only | Page text read. Its textures and lighting are rendered in a shader, so no CSS was visible | Idea only: warm paper tones, mono print, soft top light |
| Goldy.design | Domain did not resolve | NOT VERIFIED | Nothing used |
| Ramp receipt automation | Marketing page | Section order read. Type scale, spacing and accent hex NOT VERIFIED | Idea only: product-first hero, one dominant CTA, numbered process only where the content is a sequence |

## Ideas used and where

| Idea | Origin | Placement | Cost |
|---|---|---|---|
| Shared `layoutId` selection indicator | Motion shared-layout example | Header nav active indicator, dashboard filter chips | 0 KB extra, already bundled |
| Sticky scroll zoom with `useScroll` and `useTransform` | Motion scroll-zoom-hero | Landing: receipt resolves into protection insights as you scroll | 0 KB extra |
| `pathLength` line draw | Anime.js createDrawable, Motion docs | Timeline connectors, scanner shield outline | 0 KB extra |
| Count-up number | Skiper37 idea | Dashboard real purchase counts | 0 KB extra |
| Glare on hover | React Bits Glare Hover idea | Receipt showcase, one CSS radial gradient moved by pointer, no animation loop | CSS only |
| Layered receipt stack | Skiper16 idea, Uberdesigner receipt study | Landing hero showcase, static layers with pointer parallax | CSS and Motion |
| Thermal paper texture | Uberdesigner receipt study | Landing receipt: static SVG noise plus warm paper tone, no shader | One inline SVG filter |
| Widget grid summary | Kokonut CD-05 idea | Dashboard summary tiles | CSS grid |

## Deliberately not used

WebGL, shaders, cursor trail simulations, Background Beams, Wobble Card, 3D card tilt, Throw Deck and any permanent decorative animation loop. They cost frames and would compete with the scanner.

## Honesty rules carried into the design

Demo data is labelled as demo data. There are no testimonials, no usage counters, no savings figures and no partnerships. Every status keeps its own shape and word, not only a colour.

## What shipped in P5

Ideas only, no third-party code. Glare on the receipt follows Glare Hover. The pinned receipt story follows Motion's scroll-zoom hero and Skiper16 card stack. The count tiles follow Skiper37. The filter pill and nav indicator follow Motion's shared layout example. All were re-implemented with Motion and CSS. No dependency was added.
