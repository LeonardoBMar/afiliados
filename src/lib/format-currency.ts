const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatBrlFromCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(
      `Valor monetário em centavos deve ser um inteiro seguro: ${String(cents)}`,
    );
  }

  // Intl interpreta a string decimal sem arredondar os centavos em ponto flutuante.
  return brlFormatter.format(`${cents}e-2` as Intl.StringNumericLiteral);
}
