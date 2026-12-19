"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { BuildPanelSurface } from "@/features/build/build-panel-surface";
import {
  BuildPanelContent,
  BuildPanelTotals,
} from "@/features/build/build-panel-content";
import { BuildPanelConfirmation } from "@/features/build/build-panel-confirmation";
import { BuildUndoNotice } from "@/features/build/build-undo-notice";
import { useBuildDrawer } from "@/features/build/use-build-drawer";
import { useBuildPanelStore } from "@/features/build/use-build-panel-store";
import {
  useBuildPanelEditing,
  type BuildPosition,
} from "@/features/build/use-build-panel-editing";
import { countBuildModels, type BuildItem } from "@/features/build/schemas";
import { BuildAccessContext } from "@/features/navigation/build-access";
import {
  readDevelopmentBuild,
  readDevelopmentBuildImpact,
} from "./build-development-actions";

const DemoEdits = createContext<{
  ids: readonly string[];
  busy: boolean;
  add: (item: BuildItem, position: BuildPosition) => void;
  open: (origin: HTMLButtonElement, modelId?: string) => void;
} | null>(null);

export function useBuildDemoEdits() {
  return useContext(DemoEdits);
}

function PendingBuildActions({
  review,
  discard,
}: {
  review: () => void;
  discard: () => void;
}) {
  return (
    <div className="space-y-gutter-xs">
      <p role="status">A montagem mudou em outra aba.</p>
      <div className="flex flex-wrap gap-gutter-xs">
        <Button tone="neutral" size="sm" onClick={review}>
          Revisar alteração
        </Button>
        <Button tone="neutral" size="sm" onClick={discard}>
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
  noticeView,
}: {
  drawer: ReturnType<typeof useBuildDrawer>;
  snapshot: ReturnType<typeof useBuildPanelStore>["snapshot"];
  editing: ReturnType<typeof useBuildPanelEditing>;
  noticeView?: ReactNode;
}) {
  return (
    <BuildPanelSurface
      dialogRef={drawer.dialogRef}
      dialogId={drawer.dialogId}
      onClose={drawer.onClose}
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
          review={editing.resume}
          discard={editing.dismissPending}
        />
      )}
      {noticeView}
      {editing.confirmation ? (
        <BuildPanelConfirmation
          request={editing.confirmation}
          busy={editing.busy}
          onDecide={editing.decide}
        />
      ) : (
        <BuildPanelContent
          snapshot={snapshot}
          highlight={drawer.highlight}
          edit={editing.edit}
          refresh={editing.refresh}
          busy={editing.busy}
        />
      )}
    </BuildPanelSurface>
  );
}

export function BuildDevelopmentProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { snapshot, getStore } = useBuildPanelStore(readDevelopmentBuild);
  const drawer = useBuildDrawer();
  const editing = useBuildPanelEditing(
    getStore,
    snapshot,
    readDevelopmentBuildImpact,
  );
  const notice = editing.notice;
  const canView = notice?.highlight;
  const noticeView = notice && (
    <BuildUndoNotice
      key={notice.revision}
      message={notice.message}
      onUndo={editing.undo}
      onExpire={editing.expire}
      onView={canView ? (origin) => drawer.open(origin, canView) : undefined}
    />
  );
  return (
    <BuildAccessContext
      value={{
        count: countBuildModels(snapshot.build),
        dialogId: drawer.dialogId,
        open: drawer.open,
      }}
    >
      <DemoEdits
        value={{
          busy: editing.busy,
          ids: snapshot.build.items.map((item) => item.modelId),
          add: (item, position) =>
            editing.edit({ type: "add", item }, position),
          open: drawer.open,
        }}
      >
        {children}
      </DemoEdits>
      {((canView && noticeView) || editing.feedback) && (
        <div
          hidden={drawer.opened}
          className="fixed right-4 bottom-4 left-4 z-30 ml-auto max-w-md"
        >
          {canView && noticeView}
          {editing.feedback && (
            <p
              role="status"
              className="rounded-md bg-surface-container p-gutter-sm"
            >
              {editing.feedback}
            </p>
          )}
        </div>
      )}
      <BuildDrawerView
        drawer={drawer}
        snapshot={snapshot}
        editing={editing}
        noticeView={canView ? undefined : noticeView}
      />
    </BuildAccessContext>
  );
}
