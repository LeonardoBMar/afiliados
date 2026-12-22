"use client";
import { useEffect, useState } from "react";
import { readMetrics } from "./metrics-client";
import type { GuidedMetricsPeriod, GuidedMetricsSummary } from "./metrics";
type ReportState =
  | { status: "loading" | "error" }
  | { status: "ready"; summary: GuidedMetricsSummary };
export function useReport(scope: string) {
  const [period, setPeriod] = useState<GuidedMetricsPeriod>("today");
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<ReportState>(() => ({ status: "loading" }));
  useEffect(() => {
    function invalidate() {
      setVersion((n) => n + 1);
    }
    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener("guided-metrics-updated", invalidate, { signal });
    async function load() {
      try {
        const summary = await readMetrics(scope, period, signal);
        if (!signal.aborted) setData({ status: "ready", summary });
      } catch {
        if (!signal.aborted) setData({ status: "error" });
      }
    }
    void load();
    return () => controller.abort();
  }, [scope, period, version]);
  function changePeriod(next: GuidedMetricsPeriod) {
    if (next === period) return;
    setData({ status: "loading" });
    setPeriod(next);
  }
  function refresh() {
    setData({ status: "loading" });
    setVersion((n) => n + 1);
  }
  return { data, period, changePeriod, refresh };
}
