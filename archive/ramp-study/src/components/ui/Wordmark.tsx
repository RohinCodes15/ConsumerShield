// Fictional placeholder brand: lowercase wordmark plus an abstract meridian arc.
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[20px] leading-none tracking-[-0.03em] ${className}`}>
      meridian
      <svg width="20" height="18" viewBox="0 0 20 18" fill="none" aria-hidden="true">
        <path d="M2 15C4 6 10 2 18 2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="14.5" cy="12" r="2.2" fill="currentColor" />
      </svg>
    </span>
  );
}
