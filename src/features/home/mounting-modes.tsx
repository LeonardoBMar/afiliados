import { ArrowRight, WandSparkles, Wrench } from "lucide-react";
import { useId } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

const modes = [
  {
    id: "guided",
    name: "Modo Guiado",
    description:
      "Conte o que você joga e quanto pode gastar para receber uma recomendação de torre.",
    action: "Começar agora",
    Icon: WandSparkles,
  },
  {
    id: "bench",
    name: "Modo Bancada",
    description:
      "Compare especificações e escolha os componentes da sua torre peça por peça.",
    action: "Abrir bancada",
    Icon: Wrench,
  },
] as const;

const cardClasses = {
  guided: "h-full border-outline-control bg-surface-container-high!",
  bench: "h-full",
};

const iconClasses = {
  guided: "bg-primary text-on-primary",
  bench:
    "border border-outline-variant bg-surface-container-high text-on-surface",
};

type ModeId = (typeof modes)[number]["id"];

export function MountingModes({
  demonstration,
}: {
  demonstration?: Record<ModeId, `#${string}`>;
} = {}) {
  const id = useId();
  const Heading = demonstration ? "h3" : "h2";
  const ModeTitle = demonstration ? "p" : "h3";

  return (
    <section aria-labelledby={id} className="space-y-gutter-lg">
      <div className="space-y-gutter-sm">
        <Heading
          id={id}
          className="text-headline-lg-mobile md:text-headline-lg"
        >
          Como você quer montar seu PC?
        </Heading>
        {!demonstration && (
          <p className="text-on-surface-variant">
            Os modos de montagem ainda estão em desenvolvimento.
          </p>
        )}
      </div>
      <div className="grid gap-gutter-lg sm:grid-cols-2">
        {modes.map(({ id: mode, name, description, action, Icon }) => {
          const titleId = `${id}-${mode}`;
          const actionId = `${titleId}-action`;
          const card = (
            <Card className={cardClasses[mode]}>
              <CardHeader className="gap-gutter-md">
                <span
                  className={`grid size-11 place-items-center rounded-md ${iconClasses[mode]}`}
                >
                  <Icon aria-hidden="true" size={22} />
                </span>
                <ModeTitle id={titleId} className="text-headline-md">
                  {name}
                </ModeTitle>
              </CardHeader>
              <CardBody>
                <p className="text-body-lg text-pretty text-on-surface-variant">
                  {description}
                </p>
              </CardBody>
              {demonstration && (
                <p
                  id={actionId}
                  className="flex items-center gap-gutter-sm text-label-lg underline underline-offset-4"
                >
                  {action}
                  <ArrowRight aria-hidden="true" size={16} />
                </p>
              )}
            </Card>
          );

          return demonstration ? (
            <a
              key={mode}
              aria-labelledby={`${titleId} ${actionId}`}
              href={demonstration[mode]}
              className="block rounded-lg hover:ring-1 hover:ring-outline-control motion-safe:transition-shadow motion-safe:duration-state-change motion-safe:ease-ui"
            >
              {card}
            </a>
          ) : (
            <div key={mode}>{card}</div>
          );
        })}
      </div>
    </section>
  );
}
