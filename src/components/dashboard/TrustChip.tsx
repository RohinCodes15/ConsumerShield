import { TRUST_LABEL, type Trust } from "@/lib/protection-copy";

const STYLE: Record<Trust, string> = {
  verified: "bg-ok-soft text-ok",
  estimated: "bg-shield-soft text-shield",
  reported: "bg-warn-soft text-warn",
  expired: "bg-canvas text-muted",
  unknown: "border border-dashed border-line-strong bg-white text-muted",
};

export function TrustChip({ trust }: { readonly trust: Trust }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${STYLE[trust]}`}>{TRUST_LABEL[trust]}</span>;
}
