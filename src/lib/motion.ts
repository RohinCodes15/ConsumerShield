import type { Transition } from "motion/react";

/** One set of durations for the whole product. Keep in step with --dur-* in globals.css (a unit test checks both). */
export const DURATION_MS = { micro: 150, component: 280, layout: 420 } as const;

/** Expo-out, the curve every reveal already uses. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const seconds = (ms: number) => ms / 1000;

export const TRANSITION = {
  micro: { duration: seconds(DURATION_MS.micro), ease: EASE_OUT },
  component: { duration: seconds(DURATION_MS.component), ease: EASE_OUT },
  layout: { duration: seconds(DURATION_MS.layout), ease: EASE_OUT },
} satisfies Record<string, Transition>;

/** Shared-layout moves: critically damped, so a selection indicator settles without overshoot. */
export const SPRING = {
  layout: { type: "spring", stiffness: 380, damping: 38, bounce: 0 },
} satisfies Record<string, Transition>;
