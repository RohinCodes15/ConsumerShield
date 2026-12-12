"use client";

import { motion, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { SHEET_LAYOUT_ID } from "./ScanSheet";
import { ShieldMark } from "./ShieldMark";

interface Pose { readonly x: number; readonly y: number; readonly rotate: number }
interface Card { readonly id: string; readonly label: string; readonly icon: IconName; readonly rest: Pose; readonly spread: Pose; readonly pull: Pose; readonly depth: number; readonly bars: readonly string[] }

const SPRING = { type: "spring", stiffness: 240, damping: 20, mass: 0.9 } as const;
const BAR = "h-1.5 rounded-full bg-line-strong/70";

const SIDE_CARDS: readonly Card[] = [
  { id: "returns", label: "Returns", icon: "clock", rest: { x: -46, y: 14, rotate: -8 }, spread: { x: -168, y: 20, rotate: -15 }, pull: { x: -26, y: 8, rotate: -4 }, depth: 18, bars: ["w-3/5", "w-4/5", "w-2/5", "w-3/5"] },
  { id: "recalls", label: "Recalls", icon: "alert", rest: { x: 46, y: 18, rotate: 7 }, spread: { x: 168, y: 24, rotate: 14 }, pull: { x: 26, y: 10, rotate: 4 }, depth: 26, bars: ["w-2/5", "w-4/5", "w-3/5", "w-4/5"] },
];

interface Props {
  readonly px: MotionValue<number>;
  readonly py: MotionValue<number>;
  readonly spread: boolean;
  readonly pulled: boolean;
}

function SideReceipt({ card, px, py, spread, pulled }: Props & { card: Card }) {
  const reduce = useReducedMotion();
  const x = useTransform(px, [-0.5, 0.5], [-card.depth, card.depth]);
  const y = useTransform(py, [-0.5, 0.5], [-card.depth / 2, card.depth / 2]);
  const pose = pulled ? card.pull : spread ? card.spread : card.rest;
  return (
    <motion.div aria-hidden="true" className="absolute left-1/2 top-1/2 -ml-[58px] -mt-[78px]" style={{ x, y }}>
      <motion.div
        className="relative h-[156px] w-[116px] rounded-lg border border-line bg-white p-3 shadow-sm"
        animate={{ ...pose, opacity: pulled ? 0.7 : 1 }} transition={reduce ? { duration: 0 } : SPRING}
        whileHover={reduce ? undefined : { scale: 1.06 }}
      >
        <div className="mb-3 h-2 w-8 rounded-full bg-shield/30" />
        <div className="space-y-2">{card.bars.map((w, i) => <div key={i} className={`${BAR} ${w}`} />)}</div>
        <motion.span className="absolute -bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-white px-2 py-1 text-xs text-ink shadow-sm"
          initial={false} animate={{ opacity: spread ? 1 : 0, y: spread ? 0 : -6, scale: spread ? 1 : 0.8 }} transition={reduce ? { duration: 0 } : SPRING}>
          <span className="text-shield"><Icon name={card.icon} size={13} /></span>{card.label}
        </motion.span>
      </motion.div>
    </motion.div>
  );
}

/** A soft highlight that follows the pointer across the paper. Transform only, and nothing runs while the pointer is still. */
function Glare({ px, py }: { px: MotionValue<number>; py: MotionValue<number> }) {
  const x = useTransform(px, [-0.5, 0.5], ["-35%", "35%"]);
  const y = useTransform(py, [-0.5, 0.5], ["-35%", "35%"]);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
      <motion.span className="absolute -inset-1/2 block bg-[radial-gradient(circle_at_center,rgb(255_255_255/0.85),transparent_42%)] mix-blend-soft-light" style={{ x, y }} />
    </span>
  );
}

/** Three made-up receipts and a shield. Decorative only: nothing here pretends to be real data. */
export function ReceiptStack(props: Props) {
  const reduce = useReducedMotion();
  const px = useSpring(props.px, { stiffness: 120, damping: 18 });
  const py = useSpring(props.py, { stiffness: 120, damping: 18 });
  const cx = useTransform(px, [-0.5, 0.5], [-8, 8]);
  const cy = useTransform(py, [-0.5, 0.5], [-5, 5]);
  const rising = props.pulled ? -10 : props.spread ? -6 : 0;
  return (
    <div aria-hidden="true" className="relative mx-auto h-[210px] w-full max-w-[460px]">
      {SIDE_CARDS.map((card) => <SideReceipt key={card.id} card={card} {...props} px={px} py={py} />)}
      <motion.div className="absolute left-1/2 top-1/2 -ml-[64px] -mt-[88px]" style={{ x: cx, y: cy }}>
        <motion.div layoutId={SHEET_LAYOUT_ID} transition={{ type: "spring", stiffness: 210, damping: 26 }}
          animate={{ y: rising, scale: props.pulled ? 1.05 : 1 }}
          className="paper relative flex h-[176px] w-[128px] flex-col items-center overflow-visible rounded-lg border border-line-strong p-3 shadow-md">
          <Glare px={px} py={py} />
          <ShieldMark size={42} />
          <div className="mt-3 w-full space-y-2">{["w-full", "w-4/5", "w-3/5", "w-full"].map((w, i) => <div key={i} className={`${BAR} ${w}`} />)}</div>
          <motion.span className="absolute -bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-white px-2 py-1 text-xs text-ink shadow-sm"
            initial={false} animate={{ opacity: props.spread ? 1 : 0, y: props.spread ? 0 : -6, scale: props.spread ? 1 : 0.8 }} transition={reduce ? { duration: 0 } : SPRING}>
            <span className="text-shield"><Icon name="tag" size={13} /></span>Warranty
          </motion.span>
        </motion.div>
      </motion.div>
    </div>
  );
}
