"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";

type BuildUndoNoticeProps = {
  stale?: boolean;
  onRestore?: () => void;
  message: string;
  onUndo: () => void;
  onExpire: () => void;
  onView?: (origin: HTMLButtonElement) => void;
  target?: HTMLElement | null;
};

const undoDuration = 10_000;

export function BuildUndoNotice({
  stale,
  onRestore,
  message,
  onUndo,
  onExpire,
  onView,
  target,
}: BuildUndoNoticeProps) {
  const [active, setActive] = useState(true);
  const [container, setContainer] = useState(target);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef(undoDuration);
  const finished = useRef(false);
  const paused = !stale && (hovered || focused);
  if (container !== target) {
    setContainer(target);
    setHovered(false);
    setFocused(false);
  }

  function finish(action: () => void) {
    if (finished.current) return;
    finished.current = true;
    setActive(false);
    action();
  }

  const expire = useEffectEvent(() => finish(onExpire));

  useEffect(() => {
    if (!active || paused) return;
    const startedAt = performance.now();
    const timer = window.setTimeout(() => expire(), remaining.current);
    return () => {
      window.clearTimeout(timer);
      const elapsed = performance.now() - startedAt;
      remaining.current = Math.max(0, remaining.current - elapsed);
    };
  }, [active, paused]);

  if (!active) return null;

  const notice = stale ? (
    <ExpiredNotice focused={focused} onRestore={onRestore} />
  ) : (
    <div
      className="grid min-w-0 gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-high p-gutter-sm text-on-surface"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <p role="status" className="text-body-md wrap-anywhere">
        {message}
      </p>
      <div className="flex flex-wrap gap-gutter-sm">
        <Button size="sm" tone="neutral" onClick={() => finish(onUndo)}>
          Desfazer
        </Button>
        {onView && (
          <Button
            data-build-notice-view
            size="sm"
            tone="neutral"
            onClick={(event) => onView(event.currentTarget)}
          >
            Ver montagem
          </Button>
        )}
      </div>
    </div>
  );
  if (target) return createPortal(notice, target);
  return target === null ? null : notice;
}

function ExpiredNotice({
  focused,
  onRestore,
}: {
  focused: boolean;
  onRestore?: () => void;
}) {
  const restore = useEffectEvent(() => onRestore?.());
  useEffect(() => {
    if (focused) restore();
  }, [focused]);
  return (
    <p role="status">
      A montagem mudou. Não foi possível desfazer essa alteração.
    </p>
  );
}
