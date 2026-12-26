"use client";

import { useRef, useState } from "react";
import { useOfferTransition } from "@/components/catalog/use-offer-transition";
import { readWorkbenchCompatibility } from "./actions";
import { sameSnapshot } from "./coordination";
import { assessmentImpact, simulatedAssessment } from "./part-selection";
import { conflictDescriptions } from "./workbench-diagnosis";
import type { Command, Context } from "./coordination";
import type { openBuildStore, ReadBuild } from "./local-store";
import type { readBuildComparison } from "./pricing";
import type { Build } from "./schemas";
import type { PartAssessment } from "@/features/catalog/part-assessment";

type Store = ReturnType<typeof openBuildStore>;
type GetStore = () => Store | undefined;
type Outcome = Awaited<ReturnType<ReturnType<Store["editor"]>>>;
type Applied = Extract<Outcome, { status: "applied" }>;
export type BuildConfirmationRequest = Extract<
  Outcome,
  { status: "confirmation" }
> & { unavailable?: string; labels?: { id: string; name: string }[] };
export type BuildPosition = ReturnType<Context["modelFor"]>;
export type BuildEditOptions = {
  onApplied?: () => void;
  trigger?: HTMLButtonElement | null;
  confirmQuantity?: boolean;
  base?: Build;
  position?: BuildPosition;
  assessment?: PartAssessment;
  onConfirmation?: () => void;
};
type ReadImpact = (
  current: Build,
  proposed: Build,
) => ReturnType<typeof readBuildComparison>;

export function editContext(
  getStore: GetStore,
  modelId?: string,
  position?: BuildPosition,
  options?: BuildEditOptions,
): Context {
  return {
    clock() {
      return new Date();
    },
    assess(before) {
      if (options?.assessment && sameSnapshot(before, options.base))
        return assessmentImpact(options.assessment);
      return modelId
        ? assessmentImpact(simulatedAssessment(before, modelId))
        : { compatibility: "unknown" };
    },
    modelFor(id) {
      if (modelId === id && position) return position;
      const current = getStore()?.getSnapshot().prices;
      return current?.status === "available"
        ? current.items.find((item) => item.modelId === id)?.position
        : undefined;
    },
  };
}

function noticeFor(result: Applied, command: Command | { type: "import" }) {
  const messages = {
    add: "Item adicionado à Minha Build.",
    remove: "Item removido da Minha Build.",
    clear: "Montagem limpa.",
    edit: "Montagem atualizada.",
    import: "Configuração importada para a Minha Build.",
  };
  const kind = command.type;
  return {
    build: result.build,
    message:
      kind === "import" ||
      kind === "add" ||
      kind === "remove" ||
      kind === "clear"
        ? messages[kind]
        : messages.edit,
    undo: result.undo,
    highlight: "item" in command ? command.item.modelId : undefined,
  };
}

function useBuildTask() {
  const [feedback, setFeedback] = useState("");
  const { run: start, pending: busy } = useOfferTransition();
  function run(action: () => Promise<void>) {
    setFeedback("");
    start(async () => {
      try {
        await action();
      } catch {
        setFeedback("Não foi possível atualizar a montagem.");
      }
    });
  }
  return { feedback, setFeedback, busy, run };
}

function useBuildOutcome(
  readImpact: ReadImpact,
  setFeedback: (message: string) => void,
) {
  const generation = useRef(0);
  const [confirmation, setConfirmation] = useState<{
    request: BuildConfirmationRequest;
    command: Command;
    onApplied?: () => void;
  }>();
  const [notice, setNotice] = useState<ReturnType<typeof noticeFor>>();
  async function accept(
    result: Outcome,
    command: Command,
    onApplied?: () => void,
  ) {
    setConfirmation(undefined);
    if (result.status === "confirmation") {
      setNotice(undefined);
      const current = generation.current;
      const request = await compareChange(result, command, readImpact);
      if (current !== generation.current) return;
      setConfirmation({ request, command, onApplied });
    } else if (result.status === "applied") {
      onApplied?.();
      setNotice(noticeFor(result, command));
    } else if (result.status === "invalid" || result.status === "conflict") {
      setFeedback(
        result.status === "conflict"
          ? "A montagem mudou em outra aba. Confira as alterações."
          : "Não foi possível aplicar essa alteração.",
      );
    }
  }
  return {
    accept,
    dismissConfirmation() {
      generation.current++;
      setConfirmation(undefined);
    },
    record(result: Applied, command: Command | { type: "import" }) {
      setNotice(noticeFor(result, command));
    },
    confirmation,
    notice,
    expire() {
      return setNotice(undefined);
    },
  };
}

async function pendingContext(
  getStore: GetStore,
  read: ReadBuild,
  command: Command,
) {
  if (!("item" in command)) return editContext(getStore);
  const prices = await read(
    { formatVersion: 1, editRevision: 0, items: [command.item] },
    [],
  );
  return editContext(
    getStore,
    command.item.modelId,
    prices.status === "available" ? prices.items[0]?.position : undefined,
  );
}

export function useBuildPanelEditing(
  getStore: GetStore,
  readImpact: ReadImpact,
  read: ReadBuild,
) {
  const { feedback, setFeedback, busy, run } = useBuildTask();
  const { accept, dismissConfirmation, confirmation, notice, expire, record } =
    useBuildOutcome(readImpact, setFeedback);
  return {
    busy,
    feedback,
    notice,
    expire,
    record,
    dismissConfirmation,
    confirmation: confirmation?.request,
    edit(command: Command, options?: BuildEditOptions) {
      const store = getStore();
      if (!store) return;
      const modelId = "item" in command ? command.item.modelId : undefined;
      void run(async () => {
        const editor = store.editor({
          ...editContext(getStore, modelId, options?.position, options),
          confirmQuantity: options?.confirmQuantity,
        });
        const result = await editor(command, options?.base);

        if (result.status === "confirmation") options?.onConfirmation?.();
        await accept(result, command, options?.onApplied);
      });
    },
    decide(decision: "confirm" | "cancel") {
      if (!confirmation) return;
      const { request, command } = confirmation;
      void run(async () =>
        accept(await request.decide(decision), command, confirmation.onApplied),
      );
    },
    ...pendingActions(getStore, read, run, accept),
    undo() {
      if (!notice) return;
      void run(async () => {
        const result = await notice.undo();
        expire();
        if (result.status !== "undone")
          setFeedback(
            "A montagem mudou. Não foi possível desfazer essa alteração.",
          );
      });
    },
  };
}
function pendingActions(
  getStore: GetStore,
  read: ReadBuild,
  run: ReturnType<typeof useBuildTask>["run"],
  accept: ReturnType<typeof useBuildOutcome>["accept"],
) {
  return {
    resume() {
      const store = getStore();
      const command = store?.getSnapshot().pending;
      if (!store || !command) return;
      void run(async () => {
        const context = await pendingContext(getStore, read, command);
        if (store.getSnapshot().pending !== command) return;
        const outcome = await store.resume(context);
        if (outcome) await accept(outcome, command);
      });
    },
    dismissPending() {
      void getStore()?.cancelPending();
    },
    refresh() {
      void getStore()?.refresh();
    },
  };
}
async function compareChange(
  result: BuildConfirmationRequest,
  command: Command,
  readImpact: ReadImpact,
): Promise<BuildConfirmationRequest> {
  if (command.type === "clear") return result;
  const comparison = await readImpact(result.build, result.proposedBuild).catch(
    () => undefined,
  );
  const request = {
    ...result,
    ...comparison,
    impact: { ...comparison?.impact, ...result.impact },
  };
  if (command.type !== "quantity" && command.type !== "restore") return request;
  const report = await readWorkbenchCompatibility(result.proposedBuild).catch(
    () => null,
  );
  if (!report) return { ...request, unavailable: "Diagnóstico indisponível." };
  const unavailable = comparison?.impact.pc
    ? undefined
    : "Preços indisponíveis.";
  if (!report.summary.conflicts) return { ...request, unavailable };
  return {
    ...request,
    unavailable,
    impact: {
      ...request.impact,
      compatibility: "conflict",
      conflicts: conflictDescriptions(report),
    },
  };
}
