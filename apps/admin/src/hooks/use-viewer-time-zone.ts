"use client";

import { useSyncExternalStore } from "react";

import { viewerTimeZone } from "@/lib/analytics-constants";

const noSubscribe = () => () => {};

// The browser's IANA zone, e.g. "Asia/Kolkata"; null during server render so hydration never mismatches.
export function useViewerTimeZone(): string | null {
  return useSyncExternalStore(noSubscribe, viewerTimeZone, () => null);
}
