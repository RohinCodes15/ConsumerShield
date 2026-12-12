import type { Metadata } from "next";
import { SiteHeader } from "@/components/header/SiteHeader";
import { Suspense } from "react";
import { Dashboard, DashboardSkeleton } from "@/components/dashboard/Dashboard";
import { SiteFooter } from "@/components/sections/SiteFooter";

export const metadata: Metadata = { title: "Your purchases — ConsumerShield" };

export default function AppPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="container-page py-10 sm:py-14">
        <Suspense fallback={<DashboardSkeleton />}><Dashboard /></Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
