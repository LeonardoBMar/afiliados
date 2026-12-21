"use client";
import { useEffect, useRef, useState } from "react";
export function useSearchDialog(layer: "filters" | "comparison") {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    function close() {
      dialog.current?.close();
      setOpen(false);
    }
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [open]);
  function show() {
    if (layer === "filters" && location.hash.startsWith("#produto-"))
      history.replaceState(null, "", location.pathname + location.search);
    history.pushState({ searchLayer: layer }, "", location.href);
    setOpen(true);
  }
  return {
    open,
    dialog,
    show,
    onClose() {
      if (!dialog.current?.open) setOpen(false);
    },
  };
}
