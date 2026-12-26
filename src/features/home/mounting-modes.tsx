"use client";
import { ArrowRight, UserRound, Wrench } from "lucide-react";
import { useId } from "react";
import { Card, CardBody } from "@/components/ui/card";
import { useBuildAccess } from "@/features/navigation/build-access";
import { navigationLinkFor } from "@/features/navigation/navigation-link";
const modes = [
  {
    id: "guided",
    name: "Modo Guiado",
    description:
      "Conte o que você joga e quanto pode gastar para receber uma recomendação de torre.",
    action: "Começar agora",
    Icon: UserRound,
    audience: "Iniciante",
  },
  {
    id: "bench",
    name: "Modo Bancada",
    description:
      "Compare especificações e escolha os componentes da sua torre peça por peça.",
    action: "Abrir bancada",
    Icon: Wrench,
    audience: "Avançado",
  },
] as const;
type ModeId = (typeof modes)[number]["id"];
type ModeCardProps = {
  mode: (typeof modes)[number];
  enabled: boolean;
  resume: boolean;
  ModeTitle: "p" | "h3";
};
type MountingModesProps = {
  demonstration?: Record<ModeId, `#${string}`>;
  guidedAvailable?: boolean;
  benchAvailable?: boolean;
};
export function MountingModes({
  demonstration,
  guidedAvailable,
  benchAvailable,
}: MountingModesProps = {}) {
  const id = useId();
  const build = useBuildAccess();
  const destinations = demonstration ?? {
    guided: guidedAvailable ? "/modo-guiado" : undefined,
    bench: benchAvailable ? "/bancada" : undefined,
  };
  const Heading = demonstration ? "h3" : "h2";
  const ModeTitle = demonstration ? "p" : "h3";

  return (
    <section aria-labelledby={id} className="space-y-gutter-lg">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <Heading
          id={id}
          className="text-headline-lg-mobile md:text-headline-lg"
        >
          Como você quer montar seu PC?
        </Heading>
        {!demonstration && (
          <p className="text-body-md text-on-surface-variant">
            {guidedAvailable || benchAvailable
              ? "Os modos disponíveis usam dados de demonstração."
              : "Os modos de montagem ainda estão em desenvolvimento."}
          </p>
        )}
      </div>
      <div className="grid gap-gutter-lg sm:grid-cols-2">
        {modes.map((mode) => {
          const href = destinations[mode.id];
          const card = (
            <ModeCard
              mode={mode}
              resume={
                !demonstration && mode.id === "bench" && Boolean(build?.count)
              }
              enabled={Boolean(href)}
              ModeTitle={ModeTitle}
            />
          );
          if (!href) return <div key={mode.id}>{card}</div>;

          const ModeLink = navigationLinkFor(href);
          return (
            <ModeLink
              key={mode.id}
              href={href}
              className="block rounded-lg hover:ring-1 hover:ring-outline-control motion-safe:transition-shadow motion-safe:duration-state-change motion-safe:ease-ui"
            >
              {card}
            </ModeLink>
          );
        })}
      </div>
    </section>
  );
}
function ModeCard({ mode, enabled, resume, ModeTitle }: ModeCardProps) {
  return (
    <Card
      tone={mode.id === "guided" ? "highlight" : "default"}
      className="h-full"
    >
      <CardBody>
        <div className="grid gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="grid size-11 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface">
              <mode.Icon aria-hidden="true" size={22} />
            </span>
            <span className="rounded-sm border border-outline-variant bg-surface-container px-3 py-1 text-label-md text-on-surface-variant">
              {mode.audience}
            </span>
          </div>
          <ModeTitle className="text-headline-md">{mode.name}</ModeTitle>
        </div>
        <p className="mt-gutter-sm text-body-md text-pretty text-on-surface-variant">
          {mode.description}
        </p>
      </CardBody>
      {enabled && (
        <p className="flex items-center gap-gutter-sm text-label-lg underline underline-offset-4">
          {resume ? "Continuar montagem" : mode.action}
          <ArrowRight aria-hidden="true" size={16} />
        </p>
      )}
    </Card>
  );
}
