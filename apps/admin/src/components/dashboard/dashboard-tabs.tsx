"use client";

import { PawPrint, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BusinessDashboard } from "@/components/dashboard/business-dashboard";
import { MetricGrid } from "@/components/dashboard/metric-grid";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { copy } from "@/config/admin";
import type { AnalyticsRangeQuery } from "@/lib/api-contract";

export type DashboardView = "pets" | "business";

// The open tab lives in ?view=, so a reload or a shared link lands on the same tab.
export function DashboardTabs({ initialView, initialRange }: { initialView: DashboardView; initialRange: AnalyticsRangeQuery }) {
  const router = useRouter();
  const [view, setView] = useState<DashboardView>(initialView);

  return (
    <Tabs
      value={view}
      onValueChange={(value) => {
        const next: DashboardView = value === "business" ? "business" : "pets";
        setView(next);
        router.replace(next === "business" ? "/?view=business" : "/", { scroll: false });
      }}
    >
      <TabsList>
        <TabsTrigger value="pets">
          <PawPrint aria-hidden className="size-4" />
          {copy.dashboard.tabs.pets}
        </TabsTrigger>
        <TabsTrigger value="business">
          <Store aria-hidden className="size-4" />
          {copy.dashboard.tabs.business}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="pets">
        <MetricGrid initialRange={initialRange} />
      </TabsContent>
      <TabsContent value="business">
        <BusinessDashboard initialRange={initialRange} />
      </TabsContent>
    </Tabs>
  );
}
