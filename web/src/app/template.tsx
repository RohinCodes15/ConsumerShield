// A template remounts on every navigation, so this fade runs on each page change.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
