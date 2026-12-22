"use client";
import { useEffect, useRef } from "react";
import { recordSearchEvent } from "@/lib/search-metrics";
type SearchVisitProps = {
  event: "results" | "empty" | "detail";
  filtered?: boolean;
};
export function SearchVisit({ event, filtered }: SearchVisitProps) {
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    recordSearchEvent(event);
    if (filtered) recordSearchEvent("filter");
  }, [event, filtered]);
  return null;
}
