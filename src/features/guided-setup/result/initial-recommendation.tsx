import { Box, Crosshair } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";

export function InitialRecommendation() {
  return (
    <section
      aria-labelledby="recomendacao-inicial"
      className="min-w-0 lg:col-span-7"
    >
      <Card className="overflow-hidden max-sm:p-gutter-md">
        <div
          aria-hidden="true"
          className="relative grid min-h-44 place-items-center overflow-hidden border-b border-outline-variant bg-surface-container guided-blueprint bg-center sm:min-h-60"
        >
          <div className="absolute inset-0 bg-radial from-info/10 via-surface-container/70 to-surface-container" />
          <div className="relative grid size-34 place-items-center rounded-full border border-dashed border-info/40 sm:size-44">
            <span className="absolute -top-1 -left-1 text-info/65">
              <Crosshair size={16} strokeWidth={1} />
            </span>
            <span className="absolute -right-1 -bottom-1 text-info/65">
              <Crosshair size={16} strokeWidth={1} />
            </span>
            <div className="grid size-26 place-items-center rounded-full border border-outline bg-surface-container-low text-info inset-shadow-specular sm:size-32">
              <Box className="size-14 sm:size-18" strokeWidth={1} />
            </div>
          </div>
        </div>
        <CardBody className="grid gap-gutter-sm">
          <h2 id="recomendacao-inicial" className="text-headline-md">
            Sua configuração começa aqui
          </h2>
          <p className="max-w-prose text-on-surface-variant">
            Com suas respostas, você poderá ver uma torre com peças revisadas,
            entender por que ela foi escolhida e comparar os preços no PIX.
          </p>
        </CardBody>
      </Card>
    </section>
  );
}
