import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatBrlFromCents } from "@/lib/format-currency";
import { GraphicsCard } from "./artwork";
import {
  ButtonControls,
  QuantityField,
  SpecificationsExample,
} from "./examples";

export function ButtonExample() {
  return (
    <Card>
      <CardHeader>
        <h3 className="text-headline-md">Botões</h3>
        <code className="text-mono-xs text-on-surface-variant" translate="no">
          Button
        </code>
      </CardHeader>
      <ButtonControls />
    </Card>
  );
}

export function InputExample() {
  return (
    <Card>
      <CardHeader>
        <h3 className="text-headline-md">Campos de texto</h3>
        <code className="text-mono-xs text-on-surface-variant" translate="no">
          Input
        </code>
      </CardHeader>
      <CardBody className="@container grid content-center">
        <div className="grid gap-5 @xs:grid-cols-2">
          <Input
            name="configuration"
            label="Nome da configuração do PC"
            placeholder="Ex. PC para CS2"
            autoComplete="off"
            className="@xs:col-span-2"
          />
          <QuantityField />
          <Input
            name="part-availability"
            label="Disponibilidade"
            defaultValue="Sem estoque"
            disabled
          />
        </div>
      </CardBody>
    </Card>
  );
}

export function CardExample() {
  const price = formatBrlFromCents(189_900);

  return (
    <Card tone="highlight" role="article" aria-labelledby="cartao-de-produto">
      <CardHeader>
        <h3 id="cartao-de-produto" className="text-headline-md">
          Cartão de produto
        </h3>
        <code className="text-mono-xs text-on-surface-variant" translate="no">
          Card tone=&quot;highlight&quot;
        </code>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <div className="flex flex-1 items-center justify-center rounded-md bg-surface-container p-3">
          <GraphicsCard />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-title-lg" translate="no">
            GeForce RTX 4060
          </p>
          <span
            className="font-mono text-mono-xs text-on-surface-variant tabular-nums"
            translate="no"
          >
            8&nbsp;GB GDDR6
          </span>
        </div>
      </CardBody>
      <CardFooter className="justify-between">
        <SpecificationsExample />
        <span className="ml-auto text-right font-mono text-mono-lg tabular-nums">
          {price}
        </span>
      </CardFooter>
    </Card>
  );
}
