import { Clock, ShieldCheck, Store } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

const topics = [
  {
    fragment: "como-escolhemos",
    title: "Configurações revisadas",
    description: "Avaliamos as peças em conjunto para cada perfil de jogo.",
    Icon: ShieldCheck,
  },
  {
    fragment: "precos",
    title: "Preços conferidos",
    description:
      "Confira quando cada oferta foi verificada e compare os valores no PIX.",
    Icon: Clock,
  },
  {
    fragment: "compras-nas-lojas",
    title: "Compra nas lojas",
    description:
      "Você escolhe a oferta e finaliza a compra diretamente na loja.",
    Icon: Store,
  },
] as const;

export function HomeCuration() {
  return (
    <section
      aria-labelledby="curadoria-titulo"
      className="mx-auto grid w-full max-w-6xl gap-gutter-lg"
    >
      <h2
        id="curadoria-titulo"
        className="text-headline-lg-mobile md:text-headline-lg"
      >
        Como funciona o KuroTech BR
      </h2>
      <ul className="grid gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
        {topics.map(({ fragment, title, description, Icon }) => {
          const titleId = `curadoria-${fragment}`;

          return (
            <li key={fragment} className="min-w-0">
              <a
                href={`/como-funciona#${fragment}`}
                aria-labelledby={titleId}
                className="group block h-full rounded-lg"
              >
                <Card className="h-full">
                  <CardHeader className="gap-gutter-md">
                    <span className="grid size-10 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface">
                      <Icon aria-hidden="true" size={20} />
                    </span>
                    <h3
                      id={titleId}
                      className="text-headline-md underline decoration-outline-control underline-offset-4 group-hover:text-info motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
                    >
                      {title}
                    </h3>
                  </CardHeader>
                  <CardBody>
                    <p className="text-body-md text-pretty text-on-surface-variant">
                      {description}
                    </p>
                  </CardBody>
                </Card>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
