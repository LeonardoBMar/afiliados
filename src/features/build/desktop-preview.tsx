import { formatBrlFromCents } from "@/lib/format-currency";
import type { DesktopPreview as Preview } from "./build-impact";
type DesktopPreviewProps = { desktop: Preview; comparing?: boolean };
export function DesktopPreview({ desktop, comparing }: DesktopPreviewProps) {
  return (
    <div className="grid gap-2 text-body-sm wrap-anywhere">
      <p>
        {desktop.name} · Revisão {desktop.revision} · PC montado{" "}
        {desktop.priceCents === undefined
          ? "sem preço atual"
          : formatBrlFromCents(desktop.priceCents)}
      </p>
      {comparing ? (
        <p>
          Preços das peças novas no PIX, sem frete, montagem, sistema ou
          periféricos. Comparar não altera a Minha Build.
        </p>
      ) : (
        <p>
          Você passa a montar por peças. O preço do conjunto e os serviços da
          loja não são transferidos. A confirmação altera a Minha Build e não
          realiza uma compra.
        </p>
      )}
      <ul className="grid gap-2">
        {desktop.items.map((item) => (
          <li key={item.modelId}>
            {item.quantity} × {item.name}
            {item.unitsPerKit && ` · kit com ${item.unitsPerKit} unidades`}
            {item.included.length > 0 &&
              ` · inclui ${item.included.join(", ")}`}{" "}
            · {partPrice(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
export function pendingLabel(count: number, desktop: boolean) {
  if (!desktop) return `Preços pendentes no PC · ${count}`;
  return count === 1 ? "1 pendência de preço" : `${count} pendências de preço`;
}
function partPrice(item: Preview["items"][number]) {
  if (item.reused) return "Já possuo";
  return item.priceCents === undefined
    ? "Preço pendente"
    : formatBrlFromCents(item.priceCents);
}
