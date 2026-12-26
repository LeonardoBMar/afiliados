"use client";
import { createContext, useContext, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { readDevelopmentBuild, readDevelopmentBuildImpact } from "./actions";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
import { BuildPanelContent, BuildPanelTotals } from "./build-panel-content";
import { BuildPanelSurface } from "./build-panel-surface";
import { BuildUndoNotice } from "./build-undo-notice";
import { sameSnapshot } from "./coordination";
import { countBuildModels } from "./schemas";
import { useBuildDrawer } from "./use-build-drawer";
import { useBuildPanelEditing } from "./use-build-panel-editing";
import { useBuildPanelStore } from "./use-build-panel-store";
import type { BuildItem } from "./schemas";
import type { BuildEditOptions } from "./use-build-panel-editing";
import type { ReactNode } from "react";
type OutsideFeedbackProps = {
  hidden: boolean;
  target: (node: HTMLDivElement | null) => void;
  message: string;
};
type PanelAccess = {
  count: number;
  dialogId: string;
  open: (origin: HTMLButtonElement) => void;
};
const DemoEditsContext = createContext<
  | (ReturnType<typeof useBuildPanelStore> & {
      edit: ReturnType<typeof useBuildPanelEditing>["edit"];
      record: ReturnType<typeof useBuildPanelEditing>["record"];
      onClear: () => void;
      noticeTarget: (node: HTMLDivElement | null) => void;
      cardNotice: ReactNode;
      noticeId?: string;
      feedback: string;
      ids: readonly string[];
      busy: boolean;
      add: (
        item: BuildItem,
        origin: HTMLButtonElement,
        options: Pick<
          BuildEditOptions,
          "position" | "onApplied" | "assessment"
        >,
      ) => void;
      open: (origin: HTMLButtonElement, modelId?: string) => void;
    })
  | null
>(null);
type BuildDrawerViewProps = {
  drawer: ReturnType<typeof useBuildDrawer>;
  snapshot: ReturnType<typeof useBuildPanelStore>["snapshot"];
  editing: ReturnType<typeof useBuildPanelEditing>;
  noticeTarget: (node: HTMLDivElement | null) => void;
};
type DevelopmentBuildProps = {
  renderNavigation: (access: PanelAccess) => ReactNode;
};
export function useBuildDemoEdits() {
  return useContext(DemoEditsContext);
}
export function DevelopmentBuild({ renderNavigation }: DevelopmentBuildProps) {
  const { snapshot, getStore } = useBuildPanelStore(readPanel);
  const drawer = useBuildDrawer();
  const editing = useDemoEditing(getStore);
  const [outside, setOutside] = useState<HTMLDivElement | null>(null);
  const [inside, setInside] = useState<HTMLDivElement | null>(null);
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const originRef = useRef<HTMLButtonElement>(null);
  const { notice } = editing;
  function restore() {
    if (!drawer.opened)
      restoreProduct(host, originRef.current, notice?.highlight);
  }
  function undo() {
    restore();
    editing.undo();
  }

  const canView = !drawer.opened && notice?.highlight;
  return (
    <>
      <DemoEditsContext
        value={{
          snapshot,
          getStore,
          record: editing.record,
          edit: editing.edit,
          onClear: () => clearFeedback(snapshot.warning, editing),
          noticeTarget: setHost,
          cardNotice: <div className="mt-2 empty:hidden" ref={setCard} />,
          noticeId: notice?.highlight,
          feedback: editing.feedback,
          busy: editing.busy,
          ids: snapshot.build.items.map((item) => item.modelId),
          add: (item, origin, options) => {
            originRef.current = origin;
            editing.edit(
              { type: "add", item },
              {
                ...options,
                base: snapshot.build,
                onConfirmation: () => drawer.open(origin),
              },
            );
          },
          open: drawer.open,
        }}
      >
        {renderNavigation({
          count: countBuildModels(snapshot.build),
          dialogId: drawer.dialogId,
          open: drawer.open,
        })}
      </DemoEditsContext>
      <OutsideFeedback
        hidden={!!host || drawer.opened}
        target={setOutside}
        message={editing.feedback}
      />
      <BuildDrawerView
        drawer={drawer}
        snapshot={snapshot}
        editing={editing}
        noticeTarget={setInside}
      />
      {notice && (
        <BuildUndoNotice
          target={drawer.opened ? inside : (host ?? card ?? outside)}
          key={notice.build.editRevision}
          stale={!sameSnapshot(notice.build, snapshot.build)}
          message={notice.message}
          onRestore={restore}
          onUndo={undo}
          onExpire={editing.expire}
          onView={canView ? (el) => drawer.open(el, canView) : undefined}
        />
      )}
    </>
  );
}
function OutsideFeedback({ hidden, target, message }: OutsideFeedbackProps) {
  return (
    <div
      hidden={hidden}
      className="fixed right-4 bottom-4 left-4 z-30 ml-auto max-w-md"
    >
      <div ref={target} />
      {message && (
        <p
          role="status"
          className="rounded-md bg-surface-container p-gutter-sm"
        >
          {message}
        </p>
      )}
    </div>
  );
}
function PendingBuildActions({
  onReview,
  onDiscard,
}: {
  onReview: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="space-y-gutter-xs">
      <p role="status">A montagem mudou em outra aba.</p>
      <div className="flex flex-wrap gap-gutter-xs">
        <Button tone="neutral" size="sm" onClick={onReview}>
          Revisar alteração
        </Button>
        <Button tone="neutral" size="sm" onClick={onDiscard}>
          Descartar alteração
        </Button>
      </div>
    </div>
  );
}
function BuildDrawerView({
  drawer,
  snapshot,
  editing,
  noticeTarget,
}: BuildDrawerViewProps) {
  return (
    <BuildPanelSurface
      dialogRef={drawer.dialogRef}
      dialogId={drawer.dialogId}
      onClose={() => {
        if (drawer.dialogRef.current?.open) return;
        editing.dismissConfirmation();
        drawer.onClose();
      }}
      onRequestClose={drawer.requestClose}
      footer={
        !editing.confirmation &&
        snapshot.build.items.length > 0 && (
          <>
            <BuildPanelTotals prices={snapshot.prices} />
            <Button
              tone="danger"
              disabled={editing.busy}
              onClick={() => editing.edit({ type: "clear" })}
            >
              Limpar montagem
            </Button>
          </>
        )
      }
    >
      {editing.feedback && <p role="status">{editing.feedback}</p>}
      {snapshot.pending && !editing.confirmation && (
        <PendingBuildActions
          onReview={editing.resume}
          onDiscard={editing.dismissPending}
        />
      )}
      <div ref={noticeTarget} hidden={!editing.notice} />
      {editing.confirmation ? (
        <BuildPanelConfirmation
          refreshing={
            snapshot.prices.status === "loading" &&
            !!editing.confirmation.proposed
          }
          request={editing.confirmation}
          busy={editing.busy}
          onDecide={editing.decide}
        />
      ) : (
        <BuildPanelContent
          snapshot={snapshot}
          highlight={drawer.highlight}
          onNavigateAway={drawer.navigateAway}
          onEdit={editing.edit}
          onRefresh={editing.refresh}
          busy={editing.busy}
        />
      )}
      {!editing.confirmation && snapshot.build.items.length > 0 && (
        <Button tone="neutral" onClick={drawer.requestClose}>
          Continuar explorando
        </Button>
      )}
    </BuildPanelSurface>
  );
}

function restoreProduct(
  host: HTMLElement | null,
  origin: HTMLButtonElement | null,
  id?: string,
) {
  const scope = host?.closest<HTMLElement>("dialog,#workbench") ?? document;
  if (scope instanceof HTMLElement && scope.id === "workbench")
    return focusWithinViewport(scope);
  if (origin?.isConnected && scope.contains(origin))
    return focusWithinViewport(origin);
  const target = Array.from(
    scope.querySelectorAll<HTMLButtonElement>("button[data-build-product]"),
  ).find((button) => button.dataset.buildProduct === id);
  focusWithinViewport(
    target ??
      (scope instanceof HTMLElement ? scope.querySelector("button") : null),
  );
}

function useDemoEditing(getStore: Parameters<typeof useBuildPanelEditing>[0]) {
  return useBuildPanelEditing(getStore, readPanelImpact, readPanel);
}

// O cenário pertence à página de desenvolvimento e nunca à montagem persistida.
function currentDetail() {
  const url = new URL(window.location.href);
  const modelId = /^\/produto\/([^/]+)$/.exec(url.pathname)?.[1];
  const scenario = url.searchParams.get("cenario");
  return modelId && scenario ? { modelId, scenario } : undefined;
}
function readPanel(input: unknown, previous: unknown) {
  return readDevelopmentBuild(input, previous, currentDetail());
}
function readPanelImpact(current: unknown, proposed: unknown) {
  return readDevelopmentBuildImpact(current, proposed, currentDetail());
}
function clearFeedback(
  warning: BuildDrawerViewProps["snapshot"]["warning"],
  editing: ReturnType<typeof useDemoEditing>,
) {
  if (warning) return window.location.reload();
  editing.expire();
  editing.refresh();
}
