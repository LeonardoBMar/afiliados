"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { requestJson } from "@/lib/http";
import { openDemo } from "@/lib/open-demo";
import { recordSearchEvent } from "@/lib/search-metrics";
import { exitResponse } from "./exit-schema";
import type { ExitResponse } from "./exit-schema";

type State = { offerId: string } & (
  | {
      status:
        | "pending"
        | "failed"
        | "blocked"
        | "opened"
        | "verified"
        | "unavailable";
    }
  | Extract<ExitResponse, { status: "changed" }>
);

export function useProductExit(modelId: string, scenario?: string) {
  const [state, setState] = useState<State>();
  const active = useRef<AbortController>(null);
  useLayoutEffect(() => {
    function invalidate() {
      active.current?.abort();
      active.current = null;
      setState(undefined);
    }
    const controller = new AbortController();
    window.addEventListener("pagehide", invalidate, {
      signal: controller.signal,
    });
    window.addEventListener("popstate", invalidate, {
      signal: controller.signal,
    });
    return () => {
      controller.abort();
      active.current?.abort();
      active.current = null;
    };
  }, []);
  function cancel() {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    setState(undefined);
  }
  async function confirm(offerId: string, verifyOnly: boolean) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState({ offerId, status: "pending" });
    const body = { modelId, offerId, scenario };
    try {
      const result = await requestJson(
        "/api/produto/reconferencia",
        exitResponse,
        { body, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const next = decide(result, body, verifyOnly);
      setState(next);
    } catch {
      if (!controller.signal.aborted) setState({ offerId, status: "failed" });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }
  return { state, confirm, cancel };
}

function decide(
  result: ExitResponse,
  choice: { modelId: string; offerId: string },
  verifyOnly: boolean,
): State {
  const { offerId } = choice;
  if (result.status === "changed") return { ...result, offerId };
  if (result.status === "unavailable")
    return { offerId, status: "unavailable" };
  if (
    result.status !== "confirmed" ||
    result.offerId !== offerId ||
    result.modelId !== choice.modelId
  )
    return { offerId, status: "failed" };
  if (verifyOnly) return { offerId, status: "verified" };
  if (!openDemo(result)) return { offerId, status: "blocked" };
  recordSearchEvent("exit");
  return { offerId, status: "opened" };
}
