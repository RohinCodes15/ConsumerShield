import type { Trust } from "@/lib/protection-copy";

const SIZE = 18;
const C = SIZE / 2;

/**
 * One shape per status, so the meaning never depends on colour alone:
 * solid with a tick (verified), dashed ring (estimated), half filled (reported), crossed square (expired), dotted ring (unknown).
 */
export function TrustGlyph({ trust }: { readonly trust: Trust | null }) {
  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" focusable="false" className="overflow-visible">
      {trust === null && <circle cx={C} cy={C} r="4.5" className="fill-ink" />}
      {trust === "verified" && (<><circle cx={C} cy={C} r="8" className="fill-ok" /><path d="M5.6 9.3l2.4 2.4 4.4-4.9" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></>)}
      {trust === "estimated" && <circle cx={C} cy={C} r="7.2" fill="white" strokeWidth="2" strokeDasharray="3.4 2.6" className="stroke-shield" />}
      {trust === "reported" && (<><circle cx={C} cy={C} r="7.2" fill="white" strokeWidth="2" className="stroke-warn" /><path d={`M${C} 3.8a5.2 5.2 0 000 10.4z`} className="fill-warn" /></>)}
      {trust === "expired" && (<><rect x="2" y="2" width="14" height="14" rx="3" strokeWidth="1.8" className="fill-canvas stroke-muted" /><path d="M5 13L13 5" strokeWidth="1.8" strokeLinecap="round" className="stroke-muted" /></>)}
      {trust === "unknown" && <circle cx={C} cy={C} r="7.2" fill="white" strokeWidth="2" strokeDasharray="0.1 3.6" strokeLinecap="round" className="stroke-muted" />}
    </svg>
  );
}
