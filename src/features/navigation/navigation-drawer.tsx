"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cycleFocusEdges } from "@/lib/focus";
import { navigationLinkFor, type NavigationLink } from "./navigation-link";
import { BuildShortcut } from "./build-access";
import { ThemeSwitch } from "@/features/appearance/theme-switch";

function DrawerContent({
  titleId,
  links,
  close,
  closeMenuAndReturnTrigger,
}: {
  titleId: string;
  links: readonly NavigationLink[];
  close: () => void;
  closeMenuAndReturnTrigger: () => HTMLButtonElement | null;
}) {
  return (
    <div className="flex min-h-full flex-col gap-gutter-lg p-gutter-md sm:p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md">
        <h2 id={titleId} className="text-headline-md">
          Menu
        </h2>
        <form method="dialog">
          <Button
            aria-label="Fechar menu"
            type="submit"
            tone="neutral"
            size="sm"
          >
            <X aria-hidden="true" size={20} />
          </Button>
        </form>
      </div>
      <nav aria-label="Destinos do menu">
        <ul className="space-y-gutter-xs">
          {links.map(({ href, name, current }) => {
            const MenuLink = navigationLinkFor(href);
            return (
              <li key={href}>
                <MenuLink
                  href={href}
                  aria-current={current}
                  className="flex min-h-11 items-center rounded-control px-3 text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-[current]:bg-surface-container-high aria-[current]:text-on-surface aria-[current]:underline motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
                  onClick={close}
                >
                  {name}
                </MenuLink>
              </li>
            );
          })}
        </ul>
        <BuildShortcut
          placement="menu"
          closeMenuAndReturnTrigger={closeMenuAndReturnTrigger}
        />
      </nav>
      <section
        className="space-y-gutter-sm"
        aria-labelledby={`${titleId}-appearance`}
      >
        <h3 id={`${titleId}-appearance`} className="text-label-lg">
          Aparência
        </h3>
        <ThemeSwitch />
      </section>
    </div>
  );
}

export function NavigationDrawer({
  links,
}: {
  links: readonly NavigationLink[];
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pointerOnBackdrop = useRef(false);
  const dialogId = useId();
  const titleId = useId();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeAtDesktop() {
      const panel = dialog.current;
      if (!desktop.matches || !panel?.open) return;
      panel.close();
      // A marca continua visível quando o acionador móvel desaparece.
      panel.closest("nav")?.querySelector("a")?.focus({ preventScroll: true });
    }
    desktop.addEventListener("change", closeAtDesktop);
    return () => desktop.removeEventListener("change", closeAtDesktop);
  }, []);

  return (
    <div className="lg:hidden">
      <button
        ref={trigger}
        type="button"
        aria-label="Abrir menu"
        aria-haspopup="dialog"
        aria-controls={dialogId}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          dialog.current?.showModal();
        }}
      >
        <Menu aria-hidden="true" size={20} />
      </button>
      <dialog
        ref={dialog}
        id={dialogId}
        data-navigation-drawer
        closedby="any"
        aria-labelledby={titleId}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none max-w-90 overflow-y-auto overscroll-contain border-l border-outline-variant bg-surface-container text-on-surface inset-shadow-specular motion-safe:transition-transform motion-safe:duration-surface-enter motion-safe:ease-ui motion-safe:starting:translate-x-full"
        onKeyDown={(event) => {
          // Nos extremos, o navegador pode enviar o foco para sua barra de ferramentas.
          const controls = event.currentTarget.querySelectorAll<HTMLElement>(
            "button:enabled, a[href]",
          );
          cycleFocusEdges(
            event,
            controls.item(0),
            controls.item(controls.length - 1),
          );
        }}
        onPointerDown={(event) => {
          pointerOnBackdrop.current = event.target === event.currentTarget;
        }}
        onClick={(event) => {
          // Compatibilidade com navegadores sem fechamento pelo fundo nativo.
          if (
            !("closedBy" in event.currentTarget) &&
            pointerOnBackdrop.current &&
            event.target === event.currentTarget
          ) {
            event.currentTarget.close();
          }
        }}
      >
        <DrawerContent
          titleId={titleId}
          links={links}
          close={() => dialog.current?.close()}
          closeMenuAndReturnTrigger={() => {
            dialog.current?.close();
            return trigger.current;
          }}
        />
      </dialog>
    </div>
  );
}
