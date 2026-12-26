"use client";

import { startTransition, useEffect, useState } from "react";
import { readWorkbenchCompatibility } from "./actions";
import type { Build } from "./schemas";
import type { Diagnosis } from "./workbench-diagnosis";
export function useDiagnosis(build: Build) {
  const [response, setResponse] = useState<{
    build: Build;
    result: Diagnosis | null;
  }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!build.items.length) return;
    let active = true;
    function finish(result: Diagnosis | null) {
      if (active) setResponse({ build, result });
    }
    async function load() {
      try {
        finish(await readWorkbenchCompatibility(build));
      } catch {
        finish(null);
      }
    }
    queueMicrotask(() => {
      if (active) startTransition(load);
    });
    return () => {
      active = false;
    };
  }, [build, attempt]);
  return {
    report: response?.build === build ? response.result : undefined,
    retry() {
      setResponse(undefined);
      setAttempt((n) => n + 1);
    },
  };
}
