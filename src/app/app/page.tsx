import type { Metadata } from "next";
import { SiteHeader } from "@/components/header/SiteHeader";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { SiteFooter } from "@/components/sections/SiteFooter";

export const metadata: Metadata = { title: "Your purchases — ConsumerShield" };

export default function AppPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="container-page py-10 sm:py-14">
        <Dashboard />
      </main>
      <SiteFooter />
    </>
  );
}
