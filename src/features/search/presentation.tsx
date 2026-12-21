"use client";
import { useRouter } from "next/navigation";
import { LayoutGrid, List } from "lucide-react";
import {
  useEffect,
  useTransition,
  useState,
  useSyncExternalStore,
} from "react";
import { z } from "zod";

const viewKey = "kurotech.search.view.v1";
const returnKey = "kurotech.search.return.v1";
const viewSchema = z.enum(["grid", "list"]);
type View = z.infer<typeof viewSchema>;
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
      /* A seleção continua disponível nesta página. */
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
            <Icon size={17} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

const position = z.strictObject({
  id: z.string(),
  top: z.number().finite(),
  url: z.string(),
});
function save(link: HTMLAnchorElement) {
  try {
    sessionStorage.setItem(
      returnKey,
      JSON.stringify({
        id: link.id,
        top: link.getBoundingClientRect().top,
        url: link.href,
      }),
    );
  } catch {
    /* O fragmento ainda identifica o produto. */
  }
}
function readPosition() {
  let saved;
  try {
    saved = position.safeParse(
      JSON.parse(sessionStorage.getItem(returnKey) ?? "null"),
    ).data;
  } catch {
    /* Sem posição anterior. */
  }
  return saved;
}
function restoreId(saved: ReturnType<typeof readPosition>) {
  const hash = location.hash.slice(1);

  const id = hash.startsWith("produto-") ? hash : saved?.id;
  if (
    !id ||
    (hash !== id &&
      !performance
        .getEntriesByType("navigation")
        .some(
          (e) =>
            e instanceof PerformanceNavigationTiming &&
            e.type === "back_forward",
        ))
  )
    return;
  return id;
}
function restore() {
  const saved = readPosition();
  const id = restoreId(saved);
  if (!id) return;
  const link = document.getElementById(id);
  if (!(link instanceof HTMLAnchorElement) || !link.closest("article")) return;
  if (
    document.activeElement !== document.body &&
    document.activeElement !== link
  )
    return;
  if (saved?.url === link.href)
    window.scrollBy({
      top: link.getBoundingClientRect().top - saved.top,
      behavior: "instant",
    });
  link.focus({ preventScroll: true });
  const bounds = link.getBoundingClientRect();
  if (bounds.top < 88 || bounds.top >= innerHeight)
    link.scrollIntoView({ block: "start", behavior: "instant" });
}

function destination(event: Event, target: Element) {
  const link = target.closest("a");
  if (link?.closest("article")) {
    save(link);
    return;
  }
  if (
    link?.pathname === "/busca" &&
    link.origin === location.origin &&
    link.search !== location.search
  )
    return link.pathname + link.search + link.hash;
  if (event.type === "submit" && target instanceof HTMLFormElement) {
    const url = new URL(target.action);
    const params = new URLSearchParams();
    new FormData(target).forEach((v, k) => params.append(k, String(v)));
    return "/busca?" + params + url.hash;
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
export function SearchNavigation() {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => {
    const main = document.querySelector("main[data-search]");
    const frame = requestAnimationFrame(restore);
    function navigate(event: Event) {
      if (
        event.defaultPrevented ||
        !(event.target instanceof Element) ||
        event.target.closest("dialog")
      )
        return;
      if (modified(event) || !main?.contains(event.target)) return;
      const url = destination(event, event.target);
      if (!url) return;
      event.preventDefault();
      start(() => router.push(url));
    }
    function resume(e: PageTransitionEvent) {
      if (e.persisted) restore();
    }
    document.addEventListener("click", navigate);
    document.addEventListener("submit", navigate);
    window.addEventListener("pageshow", resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("click", navigate);
      document.removeEventListener("submit", navigate);
      window.removeEventListener("pageshow", resume);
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
