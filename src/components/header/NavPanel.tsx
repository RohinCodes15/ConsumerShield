import Link from "next/link";
import type { NavMenu } from "@/lib/content";
import { Icon } from "@/components/ui/Icon";

/** Mega-menu body: grouped link columns plus an optional featured card. */
export function NavPanel({ menu, id }: { menu: NavMenu; id: string }) {
  const wide = menu.groups.length > 3;
  return (
    <div id={id} role="region" aria-label={`${menu.label} menu`}
      className="flex overflow-hidden rounded-b-xl border border-t-0 border-line bg-white shadow-[0_24px_48px_-12px_rgb(12_10_8/0.18)]">
      <div className={`grid flex-1 gap-x-8 gap-y-6 p-8 ${wide ? "grid-cols-3" : "grid-cols-2"}`}>
        {menu.groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h3 className="mb-3 border-b border-line pb-2 text-[11px] uppercase tracking-[0.06em] text-muted">
              {group.label}
            </h3>
            <ul>
              {group.items.map((item) => (
                <li key={item.name}>
                  <Link href={item.href} className="group -ml-2 flex items-center gap-3 rounded-lg py-2 pr-2 pl-2 transition-colors duration-200 hover:bg-canvas">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-canvas text-ink transition-colors duration-200 group-hover:bg-white">
                      <Icon name={item.icon} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm leading-5 text-ink">{item.name}</span>
                      <span className="block truncate text-sm leading-5 text-muted">{item.blurb}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {menu.featured && (
        <aside aria-label="Featured" className="hidden w-[300px] shrink-0 border-l border-line bg-canvas p-8 xl:block">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted">{menu.featured.eyebrow}</p>
          <div aria-hidden="true"
            className="mt-4 aspect-[16/9] rounded-lg bg-white bg-[radial-gradient(at_20%_20%,#c9b8ff,transparent_55%),radial-gradient(at_80%_30%,#b6f0d4,transparent_55%),radial-gradient(at_40%_90%,#a9c8ff,transparent_55%)]" />
          <p className="mt-4 text-sm leading-5 text-ink">{menu.featured.title}</p>
          <p className="mt-1 text-sm leading-5 text-muted">{menu.featured.blurb}</p>
        </aside>
      )}
    </div>
  );
}
