"use client";

import { useRef, useState } from "react";
import type { Command, Context } from "./coordination";
import type { BuildSnapshot, openBuildStore } from "./local-store";
import type { Build } from "./schemas";
import type { BuildImpact } from "./operations";

type Store = ReturnType<typeof openBuildStore>;
type GetStore = () => Store | undefined;
type Outcome = Awaited<ReturnType<ReturnType<Store["editor"]>>>;
type Applied = Extract<Outcome, { status: "applied" }>;
export type BuildConfirmationRequest = Extract<
  Outcome,
  { status: "confirmation" }
>;
export type BuildPosition = ReturnType<Context["modelFor"]>;
type ReadImpact = (current: Build, proposed: Build) => Promise<BuildImpact>;

function editContext(
  getStore: GetStore,
  modelId?: string,
  position?: BuildPosition,
): Context {
  return {
    clock: () => new Date(),
    modelFor(id) {
      if (modelId === id && position) return position;
      const current = getStore()?.getSnapshot().prices;
      return current?.status === "available"
        ? current.items.find((item) => item.modelId === id)?.position
        : undefined;
    },
  };
}

function noticeFor(result: Applied, command: Command) {
  const messages = {
    add: "Item adicionado à Minha Build.",
    remove: "Item removido da Minha Build.",
    clear: "Montagem limpa.",
    edit: "Montagem atualizada.",
  };
  const kind = command.type;
  return {
    revision: result.build.editRevision,
    message:
      kind === "add" || kind === "remove" || kind === "clear"
        ? messages[kind]
        : messages.edit,
    undo: result.undo,
    highlight: "item" in command ? command.item.modelId : undefined,
  };
}

function useBuildTask() {
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFeedback("");
    try {
      await action();
    } catch {
      setFeedback("Não foi possível atualizar a montagem.");
    } finally {
      setBusy(false);
      running.current = false;
    }
  }
  return { feedback, setFeedback, busy, run };
}

function useBuildOutcome(
  readImpact: ReadImpact,
  setFeedback: (message: string) => void,
) {
  const [confirmation, setConfirmation] = useState<{
    request: BuildConfirmationRequest;
    command: Command;
  }>();
  const [notice, setNotice] = useState<ReturnType<typeof noticeFor>>();
  async function accept(result: Outcome, command: Command) {
    setConfirmation(undefined);
    if (result.status === "confirmation") {
      const impact =
        command.type === "clear"
          ? result.impact
          : await readImpact(result.build, result.proposedBuild).catch(
              () => result.impact,
            );
      setConfirmation({ request: { ...result, impact }, command });
    } else if (result.status === "applied") {
      setNotice(noticeFor(result, command));
    } else if (result.status === "invalid" || result.status === "conflict") {
      setFeedback(
        result.status === "conflict"
          ? "A montagem mudou em outra aba. Confira as alterações."
          : "Não foi possível aplicar essa alteração.",
      );
    }
  }
  return { accept, confirmation, notice, expire: () => setNotice(undefined) };
}

export function useBuildPanelEditing(
  getStore: GetStore,
  snapshot: BuildSnapshot,
  readImpact: ReadImpact,
) {
  const { feedback, setFeedback, busy, run } = useBuildTask();
  const { accept, confirmation, notice, expire } = useBuildOutcome(
    readImpact,
    setFeedback,
  );
  return {
    busy,
    feedback,
    notice,
    expire,
    confirmation: confirmation?.request,
    edit(command: Command, position?: BuildPosition) {
      const store = getStore();
      if (!store) return;
      const modelId = "item" in command ? command.item.modelId : undefined;
      void run(async () =>
        accept(
          await store.editor(editContext(getStore, modelId, position))(command),
          command,
        ),
      );
    },
    decide(decision: "confirm" | "cancel") {
      if (!confirmation) return;
      const { request, command } = confirmation;
      void run(async () => accept(await request.decide(decision), command));
    },
    resume() {
      const store = getStore();
      const command = snapshot.pending;
      if (!store || !command) return;
      void run(async () => {
        const outcome = await store.resume(editContext(getStore));
        if (outcome) await accept(outcome, command);
      });
    },
    dismissPending: () => void getStore()?.cancelPending(),
    refresh: () => void getStore()?.refresh(),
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
