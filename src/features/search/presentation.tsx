"use client";
import { LayoutGrid, List } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { z } from "zod";
import { focusWithinViewport } from "@/lib/focus";
import {
  readPosition,
  rememberProduct,
  savePosition,
} from "@/lib/product-navigation";
import { viewKey } from "@/lib/search-storage-keys";
import { formSearch } from "./form-search";
const viewSchema = z.enum(["grid", "list"]);
type View = z.infer<typeof viewSchema>;
type SearchNavigationProps = {
  selected: string[];
  onRestore: (ids: string[], focusBar?: boolean) => void;
};
export function ViewSwitch() {
  const stored = useSyncExternalStore(
    subscribe,
    readView,
    () => "grid" as const,
  );
  const [choice, setChoice] = useState<View>();
  const view = choice ?? stored;
  function change(next: View) {
    setChoice(next);
    try {
      localStorage.setItem(viewKey, next);
    } catch {
      // A seleção continua disponível nesta página.
    }
  }
  return (
    <div
      role="group"
      aria-label="Visualização"
      className="inline-flex rounded-control border border-outline-variant bg-surface-container-low p-1"
    >
      {(["grid", "list"] as const).map((mode) => {
        const Icon = mode === "list" ? List : LayoutGrid;
        return (
          <button
            key={mode}
            type="button"
            data-view={mode}
            className="grid size-8 place-items-center rounded-control hover:bg-surface-container-high aria-pressed:bg-primary aria-pressed:text-on-primary"
            aria-label={mode === "list" ? "Mostrar lista" : "Mostrar grade"}
            aria-pressed={mode === view}
            onClick={() => change(mode)}
          >
            <Icon size={17} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function SearchNavigation({
  selected,
  onRestore,
}: SearchNavigationProps) {
  const resumeSelection = useEffectEvent(onRestore);
  const remember = useEffectEvent((link: HTMLAnchorElement) =>
    save(link, selected),
  );
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    const main = document.querySelector("main[data-search]");
    const frame = requestAnimationFrame(() => restore(resumeSelection));
    function navigate(event: Event) {
      if (
        event.defaultPrevented ||
        !(event.target instanceof Element) ||
        event.target.closest("dialog:not([data-search-comparison])")
      )
        return;
      if (modified(event) || !main?.contains(event.target)) return;
      const card = productCard(main, event.target);
      if (card) {
        const href = remember(card);
        if (href) {
          event.preventDefault();
          window.location.assign(href);
        }
        return;
      }
      const url = destination(event, event.target);
      if (!url) return;
      event.preventDefault();
      startTransition(() => router.push(url));
    }
    function resume(event: PageTransitionEvent) {
      if (!event.persisted || !main) return;
      const dialog = main.querySelector<HTMLDialogElement>(
        "dialog[data-search-comparison][open]",
      );
      const target = document.activeElement;
      const card =
        target && dialog?.contains(target)
          ? productCard(main, target)
          : undefined;
      if (card) {
        dialog?.close();
        if (card.closest("dialog")) focusComparison();
        else focusCard(card);
      } else restore(resumeSelection);
    }
    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener("click", navigate, { signal });
    document.addEventListener("submit", navigate, { signal });
    window.addEventListener("pageshow", resume, { signal });
    return () => {
      cancelAnimationFrame(frame);
      controller.abort();
    };
  }, [router]);
  return (
    <span
      role="status"
      className="text-label-sm text-on-surface-variant empty:hidden"
    >
      {pending ? "Atualizando resultados…" : ""}
    </span>
  );
}
export function focusComparison() {
  focusWithinViewport(
    document.querySelector<HTMLButtonElement>(
      "[data-comparison-bar] button[aria-haspopup=dialog]:enabled",
    ) ?? document.getElementById("resultados"),
  );
}
export function canRestoreFocus(link?: HTMLAnchorElement) {
  const active = document.activeElement;
  return (
    active === document.body ||
    active === link ||
    (Boolean(active?.id) && window.location.hash.slice(1) === active?.id)
  );
}
function productCard(main: Element, target: Element) {
  const link = target.closest("a");
  if (!link) return;
  if (link.closest("article")) return link;
  if (link.closest("dialog[data-search-comparison]"))
    return (
      Array.from(main.querySelectorAll<HTMLAnchorElement>("article a")).find(
        (card) => card.href === link.href,
      ) ?? link
    );
}
function readView(): View {
  try {
    return viewSchema.safeParse(localStorage.getItem(viewKey)).data ?? "grid";
  } catch {
    return "grid";
  }
}
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}
function searchOrigin(link: HTMLAnchorElement) {
  return link.closest("main")?.querySelector<HTMLElement>("[data-search-items]")
    ?.dataset.returnUrl;
}
function save(link: HTMLAnchorElement, selected: string[]) {
  const url = searchOrigin(link);
  if (!url) return;
  const top = link.getBoundingClientRect().top;
  const model = link.dataset.modelId;
  if (model)
    return rememberProduct(
      model,
      url,
      { selected, top },
      new URLSearchParams(link.search).get("oferta") ?? undefined,
    );
  const id = link.closest("article")?.id;
  if (id) savePosition({ id, url, selected, top });
}
function restoreTarget() {
  const position = readPosition();
  const origin = document.querySelector<HTMLElement>("[data-search-items]")
    ?.dataset.returnUrl;
  const saved = position?.url === origin ? position : undefined;
  const hash = window.location.hash.slice(1);

  const back = performance
    .getEntriesByType("navigation")
    .some(
      (event) =>
        event instanceof PerformanceNavigationTiming &&
        event.type === "back_forward",
    );
  if (back && saved) return { id: saved.id, entry: saved };
  const id = hash.startsWith("produto-") ? hash : undefined;
  return { id, entry: saved?.id === id ? saved : undefined };
}
function restore(onRestore: SearchNavigationProps["onRestore"]) {
  const { id, entry } = restoreTarget();
  if (!id) return;
  // O fragmento rola até o cartão. O link só recebe foco com a navegação pronta.
  const link = document.querySelector<HTMLAnchorElement>(
    `article#${CSS.escape(id)} > a`,
  );
  if (entry?.selected) onRestore(entry.selected, !link);
  if (link && canRestoreFocus(link)) focusCard(link, entry?.top);
}
function focusCard(link: HTMLAnchorElement, top?: number) {
  if (top !== undefined)
    window.scrollBy({
      top: link.getBoundingClientRect().top - top,
      behavior: "instant",
    });
  link.focus({ preventScroll: true });
  const bounds = link.getBoundingClientRect();
  if (bounds.top < 88 || bounds.top >= innerHeight)
    link.scrollIntoView({ block: "start", behavior: "instant" });
}
function destination(event: Event, target: Element) {
  const link = target.closest("a");

  if (
    link?.pathname === "/busca" &&
    link.origin === window.location.origin &&
    link.search !== window.location.search
  )
    return `${link.pathname}${link.search}${link.hash}`;
  if (event.type === "submit" && target instanceof HTMLFormElement) {
    const url = new URL(target.action);
    return `/busca${formSearch(target)}${url.hash}`;
  }
}
function modified(event: Event) {
  return (
    event instanceof MouseEvent &&
    (event.ctrlKey ||
      event.shiftKey ||
      event.metaKey ||
      event.altKey ||
      event.button !== 0)
  );
}
