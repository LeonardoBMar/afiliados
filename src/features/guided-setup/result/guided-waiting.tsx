"use client";
import { useId } from "react";
import { Card, CardBody } from "@/components/ui/card";

type GuidedWaitingProps = { slow: boolean };
export function GuidedWaiting({ slow }: GuidedWaitingProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <Card className="max-sm:p-gutter-md">
        <CardBody className="grid gap-gutter-md">
          <h2 id={titleId} className="text-headline-md">
            Procurando configuração…
          </h2>
          <p
            role="status"
            aria-label="Carregando configuração"
            className="text-on-surface-variant empty:sr-only"
          >
            {slow && "Ainda estamos consultando as configurações…"}
          </p>
          <div aria-hidden="true" className="grid gap-gutter-sm">
            <div className="h-40 rounded-md bg-surface-container" />
            <div className="h-4 w-2/3 rounded-control bg-surface-container-high" />
            <div className="h-4 w-1/2 rounded-control bg-surface-container-high" />
          </div>
        </CardBody>
      </Card>
    </section>
  );
}
