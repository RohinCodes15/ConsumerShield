# Component research

Research for the motion pass on ConsumerShield. Five read-only research agents (Haiku) each read one source. Their reports are summarised below. Where a page rendered client-side and could not be read, the item is marked UNVERIFIED. I did not independently re-check every claim. Verify licences against each repo before copying any code.

**What was actually integrated: no third-party component code was copied.** Every effect in the app is original CSS (`globals.css` keyframes) or the already-installed `motion` package (`useReducedMotion`). The research below informed which patterns to build, and it is the record of what would be safe to adopt later.

## motion.dev

- Repo: https://github.com/motiondivision/motion. Licence: MIT (Copyright 2024 Motion B.V.).
- npm: `motion`, import from `motion/react`. Already a dependency.
- Free APIs relevant here:
  - `AnimatePresence` https://motion.dev/docs/react-animate-presence (route transitions in the App Router: no guidance found, UNVERIFIED)
  - `useMotionValue` / `useSpring` for count-up https://motion.dev/docs/react-motion-value
  - `stagger` https://motion.dev/docs/stagger
  - `motion.path` with `pathLength` https://motion.dev/docs/svg-animation
  - `layout` / `layoutId` https://motion.dev/docs/react-layout-animations
  - `whileTap` https://motion.dev/docs/react-gestures
  - `useReducedMotion` and `MotionConfig reducedMotion` https://motion.dev/docs/react-use-reduced-motion, https://motion.dev/docs/react-motion-config
- Paid (Motion+, $399 one-time, avoided): `AnimateNumber`, `splitText`, `ScrollWordReveal`, Cursor, Typewriter, Carousel, Ticker, ScrambleText, Motion UI copy-paste components.
- Used: `useReducedMotion` (already in `ScanDemo`).

## animejs.com

- Repo: https://github.com/juliangarnier/anime. Licence: MIT (LICENSE.md, read via the repo page, not the raw file).
- npm: `animejs` (inferred, UNVERIFIED on npmjs.com). README mentions V5 while docs cover v4; exact current version UNVERIFIED.
- APIs: `createTimeline` https://animejs.com/documentation/timeline, `stagger` https://animejs.com/documentation/utilities/stagger, `svg.createDrawable` https://animejs.com/documentation/svg/createdrawable, `splitText` https://animejs.com/documentation/text/splittext, `onScroll` https://animejs.com/documentation/events/onscroll, React usage https://animejs.com/documentation/getting-started/using-with-react.
- No scanner or count-up example found. Reduced-motion guidance not found.
- Used: none. CSS covers the needed sequencing, so no new dependency was added.

## reactbits.dev

- Repo: https://github.com/DavidHDev/react-bits. Licence: "MIT + Commons Clause License Condition v1.0" (from a page summary; verbatim text UNVERIFIED). Reported condition: do not sell, sublicense or redistribute the components themselves. Use in your own project is allowed.
- Install form: `npx shadcn@latest add @react-bits/<Name>-TS-TW`. Each component's animation-library dependency is UNVERIFIED; check the source first.
- Candidates by page path on reactbits.dev: `BlurText` /text-animations/blur-text, `SplitText` /text-animations/split-text, `CountUp` /text-animations/count-up, `AnimatedList` /components/animated-list, `SpotlightCard` /components/spotlight-card, `Magnet` /animations/magnet, `Stepper` /components/stepper, `FadeContent` /animations/fade-content, `AnimatedContent` /animations/animated-content.
- No scanner or scan-line component exists.
- Used: none copied. The hero word reveal is a blur-in word-by-word effect of the same kind as BlurText, written from scratch in CSS (`animate-word-in`).

## skiper-ui.com

- No GitHub repo found. Licensing unresolved: the Terms of Service (https://skiper-ui.com/docs/terms-of-service) prohibit copying and redistributing site material, while the free Dynamic Island page says it is free for personal and commercial use with attribution. Contact hello@skiper-ui.com before any commercial use.
- Verified: `skiper2` Dynamic island (free, framer-motion, lucide-react) https://skiper-ui.com/v1/skiper2; `skiper71` Image reveal (Pro, framer-motion, lenis); `skiper5`, `skiper6`, `skiper18`, `skiper43`, `skiper56` (premium). The component index is client-rendered, so most categories are UNVERIFIED.
- Used: none, because of the unresolved terms.

## kokonutui.com

- Repo: https://github.com/kokonut-labs/kokonutui. Licence: MIT (read from the LICENSE file; only condition is keeping the copyright notice).
- Candidates (registry names): `file-upload` (motion, lucide-react), `ai-upload`, `receipt-printer` https://kokonutui.com/docs/cards/receipt-printer, `dynamic-text` https://kokonutui.com/docs/texts/dynamic-text, `ai-loading`, `promise-toast`, `notification-stack`, `attract-button` https://kokonutui.com/docs/buttons/attract-button, `particle-button`, `card-stack`.
- Pro items named: Agent Flow Hero, Kanban Board, Slash Command Menu, Onboarding Checklist. No scan-effect component exists. Shimmer text, shimmer button and scramble were not found.
- Used: none copied. `receipt-printer` and `file-upload` are the best fits to adopt later; MIT permits it with the notice kept.

## What was built, and why

| Goal | Built | Source of the idea |
| --- | --- | --- |
| Premium hero animation | Headline blurs in word by word, once on load (`animate-word-in`) | BlurText pattern, original CSS |
| Receipt scanning visualization | Sweep bar plus each receipt line highlighting as the sweep passes; results fade in field by field | Original CSS |
| Page transitions | `app/template.tsx` fades each route in (`animate-page-in`) | Original CSS |
| Microinteractions | Press-scale on buttons; dialog fade and scale on open | Original CSS |
| Responsive demos | Bento cards become a snap-scroll row below `lg` | Original CSS |
| Reduced motion | Global reduced-motion rule in `globals.css`; scan highlight skipped via `useReducedMotion` | motion `useReducedMotion` |
