import type { Metadata } from "next";
import { Dashboard } from "@/components/Dashboard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Your purchases · ConsumerShield" };

export default function AppPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="container-page max-w-4xl py-10 sm:py-14">
        <Dashboard />
      </main>
      <SiteFooter />
    </>
  );
}
