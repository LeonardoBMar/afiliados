import { formatBrlFromCents } from "@/lib/format-currency";
import type { GuidedConsultationResult } from "./schemas";

type Configuration = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"];
type Evidence = Configuration["evidence"];

const dateFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });
const fpsFormat = new Intl.NumberFormat("pt-BR");

function Source({
  kind,
  evidence: { reference, date, methodology },
}: {
  kind: "avaliação" | "medição";
  evidence: Pick<Evidence, "reference" | "date" | "methodology">;
}) {
  return (
    <div className="grid gap-gutter-xs">
      {reference.simulated ? (
        <p className="text-label-lg text-on-surface">
          Fonte da {kind} simulada
        </p>
      ) : (
        <a
          data-guided-focus={`fonte-${kind}`}
          className="w-fit rounded-control py-2 text-label-lg text-info underline underline-offset-2"
          href={reference.url}
        >
          Fonte da {kind}
        </a>
      )}
      {date && <time dateTime={date}>{dateFormat.format(new Date(date))}</time>}
      {methodology && <p>{methodology}</p>}
    </div>
  );
}

export function GuidedEvidence({
  configuration,
  budgetCents,
  profile,
}: {
  configuration: Configuration;
  budgetCents: number;
  profile: string;
}) {
  const { name, revision, evidence } = configuration;
  const gameEvidence = evidence.purpose === "study-work" ? undefined : evidence;
  const benchmark = gameEvidence?.benchmark;

  return (
    <div className="grid gap-gutter-md border-t border-outline-variant pt-gutter-md wrap-anywhere">
      <div className="grid gap-gutter-xs">
        <h3 className="text-title-lg">Por que esta torre?</h3>
        <p className="text-body-md text-on-surface-variant">
          {evidence.rationale}
        </p>
        <p className="mt-gutter-xs text-body-sm text-on-surface-variant">
          As ofertas atuais mantêm a torre dentro do teto de{" "}
          <span className="font-mono tabular-nums">
            {formatBrlFromCents(budgetCents)}
          </span>
          .
        </p>
      </div>
      {gameEvidence && (
        <div className="grid gap-gutter-xs rounded-md bg-surface-container p-gutter-md">
          <h3 className="text-title-md">Desempenho em jogo</h3>
          {benchmark ? (
            <>
              <p className="font-mono text-mono-md tabular-nums">
                {fpsFormat.format(benchmark.fps)} FPS médios
              </p>
              <p className="text-body-sm text-on-surface-variant">
                {profile} · ajuste {benchmark.preset}
                {benchmark.reference.simulated && " · medição simulada"}
              </p>
              {benchmark.gameVersion && (
                <p className="text-body-sm text-on-surface-variant">
                  Versão do jogo {benchmark.gameVersion}
                </p>
              )}
              {benchmark.upscaling && (
                <p className="text-body-sm text-on-surface-variant">
                  Reconstrução de imagem com {benchmark.upscaling}
                </p>
              )}
              {benchmark.frameGeneration && (
                <p className="text-body-sm text-on-surface-variant">
                  Geração de quadros com {benchmark.frameGeneration}
                </p>
              )}
            </>
          ) : (
            <p className="text-body-sm text-on-surface-variant">
              Ainda não temos uma medição comparável de FPS para esta
              configuração.
            </p>
          )}
        </div>
      )}
      <details>
        <summary className="min-h-11 w-fit cursor-pointer rounded-control py-3 text-label-lg text-info hover:underline">
          Ver critérios e fontes
        </summary>
        <div className="mt-2 grid gap-gutter-md border-l border-outline-variant pl-gutter-md text-body-sm text-on-surface-variant">
          <div>
            <p>
              {name} · revisão {revision}
            </p>
            <p>
              {profile}
              {gameEvidence?.preset && ` · ajuste ${gameEvidence.preset}`}
            </p>
            {gameEvidence?.gameVersion && (
              <p>Versão avaliada do jogo {gameEvidence.gameVersion}</p>
            )}
          </div>
          <Source kind="avaliação" evidence={evidence} />
          {benchmark && <Source kind="medição" evidence={benchmark} />}
        </div>
      </details>
    </div>
  );
}
