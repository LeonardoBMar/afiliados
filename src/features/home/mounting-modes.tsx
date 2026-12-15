import { ArrowRight, UserRound, Wrench } from "lucide-react";
import { useId } from "react";
import { Card, CardBody } from "@/components/ui/card";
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

export function MountingModes({
  demonstration,
  guidedAvailable = false,
}: {
  demonstration?: Record<ModeId, `#${string}`>;
  guidedAvailable?: boolean;
} = {}) {
  const id = useId();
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
            {guidedAvailable
              ? "O Modo Guiado está disponível para demonstração."
              : "Os modos de montagem ainda estão em desenvolvimento."}
          </p>
        )}
      </div>
      <div className="grid gap-gutter-lg sm:grid-cols-2">
        {modes.map(
          ({ id: mode, name, description, action, audience, Icon }) => {
            const titleId = `${id}-${mode}`;
            const actionId = `${titleId}-action`;
            const href =
              demonstration?.[mode] ??
              (guidedAvailable && mode === "guided"
                ? "/modo-guiado"
                : undefined);
            const card = (
              <Card
                tone={mode === "guided" ? "highlight" : "default"}
                className="h-full"
              >
                <CardBody>
                  <div className="grid gap-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="grid size-11 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface">
                        <Icon aria-hidden="true" size={22} />
                      </span>
                      <span className="rounded-sm border border-outline-variant bg-surface-container px-3 py-1 text-label-md text-on-surface-variant">
                        {audience}
                      </span>
                    </div>
                    <ModeTitle id={titleId} className="text-headline-md">
                      {name}
                    </ModeTitle>
                  </div>
                  <p className="mt-gutter-sm text-body-md text-pretty text-on-surface-variant">
                    {description}
                  </p>
                </CardBody>
                {href && (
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

            if (!href) return <div key={mode}>{card}</div>;

            const ModeLink = navigationLinkFor(href);
            return (
              <ModeLink
                key={mode}
                aria-labelledby={`${titleId} ${actionId}`}
                href={href}
                className="block rounded-lg hover:ring-1 hover:ring-outline-control motion-safe:transition-shadow motion-safe:duration-state-change motion-safe:ease-ui"
              >
                {card}
              </ModeLink>
            );
          },
        )}
      </div>
    </section>
  );
}
