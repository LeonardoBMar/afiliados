"use client";
import { useEffect, useRef, useState } from "react";
import { openDemo, productExitDestination } from "@/lib/open-demo";

type Choice = { offerId: string; modelId: string };
type Changed = { status: "changed" };
type ExitResult<T extends Changed> =
  | (Choice & {
      status: "confirmed";
      affiliate: boolean;
      destination?: Parameters<typeof openDemo>[0]["destination"];
    })
  | T
  | { status: "unavailable" | "failure" | "invalid-input" };
type State<T extends Changed> = { offerId: string } & (
  | {
      status:
        | "pending"
        | "failed"
        | "blocked"
        | "opened"
        | "verified"
        | "unavailable";
    }
  | T
);

export function useOfferExit<C extends Choice, T extends Changed>(
  check: (choice: C, signal: AbortSignal) => Promise<ExitResult<T>>,
  onOpened?: () => void,
  onStopped?: (state: State<T>) => void,
) {
  const [state, setState] = useState<State<T>>();
  const active = useRef<AbortController>(null);
  function cancel() {
    active.current?.abort();
    active.current = null;
    setState(undefined);
  }
  useEffect(() => {
    const controller = new AbortController();
    window.addEventListener("pagehide", cancel, { signal: controller.signal });
    window.addEventListener("popstate", cancel, { signal: controller.signal });
    return () => {
      controller.abort();
      active.current?.abort();
      active.current = null;
    };
  }, []);
  function report(next: State<T>) {
    setState(next);
    if (next.status === "opened") onOpened?.();
    else if (next.status !== "verified") onStopped?.(next);
  }
  async function confirm(choice: C, verifyOnly: boolean) {
    if (active.current) return;
    const { offerId } = choice;
    const controller = new AbortController();
    active.current = controller;
    setState({ offerId, status: "pending" });
    try {
      const result = await check(choice, controller.signal);
      if (controller.signal.aborted) return;
      report(decide(result, choice, verifyOnly));
    } catch {
      if (!controller.signal.aborted) {
        report({ offerId, status: "failed" });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }
  function cancelPending() {
    if (active.current) cancel();
  }
  return { state, confirm, cancel, cancelPending };
}

function decide<T extends Changed>(
  result: ExitResult<T>,
  choice: Choice,
  verifyOnly: boolean,
): State<T> {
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
  const opened = openDemo({
    destination: result.destination ?? productExitDestination,
    affiliate: result.affiliate,
  });
  return { offerId, status: opened ? "opened" : "blocked" };
}
