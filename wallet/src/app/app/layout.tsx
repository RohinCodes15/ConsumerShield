import type { Metadata } from "next";
import { AppNav } from "@/components/AppNav";
import { RecallWatcher } from "@/components/RecallWatcher";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "My receipts · ConsumerShield" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <AppNav />
      <main id="main" className="container-page max-w-4xl py-8 sm:py-12">
        <RecallWatcher />
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
