import { Card } from "@/components/ui/card";

type ShowcaseSkeletonProps = { initial?: boolean };
export function ShowcaseSkeleton({ initial = false }: ShowcaseSkeletonProps) {
  return (
    <div className="grid w-full gap-gutter-md" role="status">
      <p className="text-body-md text-on-surface-variant">
        {initial ? "Carregando vitrine…" : "Atualizando configurações…"}
      </p>
      {initial && (
        <div aria-hidden="true" className="grid gap-gutter-lg">
          <div className="grid gap-gutter-lg sm:grid-cols-2">
            <div className="aspect-video rounded-lg bg-surface-container" />
            <div className="aspect-video rounded-lg bg-surface-container" />
          </div>
          <div className="h-56 rounded-lg bg-surface-container-low xl:h-28" />
        </div>
      )}
      <div
        aria-hidden="true"
        className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3"
      >
        {[1, 2, 3].map((slot) => (
          <Card key={slot}>
            <div className="grid gap-2">
              <div className="h-5 w-1/3 rounded-control bg-surface-container-high" />
              <div className="h-6 w-2/3 rounded-control bg-surface-container" />
            </div>
            <div className="aspect-4/3 rounded-control bg-surface-container" />
            <div className="min-h-37 rounded-control bg-surface-container" />
            <div className="ml-auto h-8 w-1/2 rounded-control bg-surface-container-high" />
          </Card>
        ))}
      </div>
    </div>
  );
}
