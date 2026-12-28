import { formatBrlFromCents } from "@/lib/format-currency";
import { formatUtcCalendarDate } from "@/lib/format-date";
import type { Configuration } from "../offers/offer-recheck";
type Evidence = Configuration["evidence"];
type Benchmark = Extract<Evidence, { game: string }>["benchmark"];
type SourceData = Pick<Evidence, "reference" | "date" | "methodology">;
const fpsFormat = new Intl.NumberFormat("pt-BR");
type EvidenceSourceProps = {
  kind: "avaliação" | "medição";
  source: SourceData;
};
type GuidedEvidenceProps = {
  configuration: Configuration;
  budgetCents: number;
  profile: string;
};
export function GuidedEvidence({
  configuration,
  budgetCents,
  profile,
}: GuidedEvidenceProps) {
  const { name, revision, evidence } = configuration;
  const gameEvidence = evidence.purpose === "study-work" ? undefined : evidence;
  const { benchmark, preset, gameVersion } = gameEvidence ?? {};
  const evaluatedProfile = knownText(preset)
    ? `${profile} · ajuste ${preset}`
    : profile;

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
          <Measurement benchmark={benchmark} profile={profile} />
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
            <p>{evaluatedProfile}</p>
            {knownText(gameVersion) && (
              <p>Versão avaliada do jogo {gameVersion}</p>
            )}
          </div>
          <EvidenceSource kind="avaliação" source={evidence} />
          {benchmark && <EvidenceSource kind="medição" source={benchmark} />}
        </div>
      </details>
    </div>
  );
}
export function EvidenceSource({ kind, source }: EvidenceSourceProps) {
  const { reference, date, methodology } = source;
  const label = `Fonte da ${kind}`;
  return (
    <div className="grid gap-gutter-xs">
      {reference.simulated ? (
        <p className="text-label-lg text-on-surface">{label} simulada</p>
      ) : (
        <a
          data-guided-focus={`fonte-${kind}`}
          className="w-fit rounded-control py-2 text-label-lg text-info underline underline-offset-2"
          href={reference.url}
        >
          {label}
        </a>
      )}
      {date && <time dateTime={date}>{formatUtcCalendarDate(date)}</time>}
      {knownText(methodology) && <p>{methodology}</p>}
    </div>
  );
}
function Measurement({
  benchmark,
  profile,
}: {
  benchmark: Benchmark;
  profile: string;
}) {
  const detail = "text-body-sm text-on-surface-variant";
  if (!benchmark)
    return (
      <p className={detail}>
        Ainda não temos uma medição comparável de FPS para esta configuração.
      </p>
    );
  const version = knownText(benchmark.gameVersion);
  const simulated = benchmark.reference.simulated ? " · medição simulada" : "";
  const conditions = [
    `${profile} · ajuste ${benchmark.preset}${simulated}`,
    version && `Versão do jogo ${version}`,
    technologyDescription("Reconstrução de imagem", benchmark.upscaling),
    technologyDescription("Geração de quadros", benchmark.frameGeneration),
  ].filter(Boolean);
  return (
    <>
      <p className="font-mono text-mono-md tabular-nums">
        {fpsFormat.format(benchmark.fps)} FPS médios
      </p>
      {conditions.map((condition) => (
        <p key={condition} className={detail}>
          {condition}
        </p>
      ))}
    </>
  );
}
function knownText(value?: string) {
  return value === "unknown" ? undefined : value;
}
function technologyDescription(name: string, setting?: string) {
  if (!knownText(setting)) return;
  if (setting === "disabled") return `${name} desativada`;
  if (setting === "not-applicable") return `${name} inaplicável`;
  return `${name} com ${setting}`;
}
