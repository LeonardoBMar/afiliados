const labels = new Map([
  ["cupom", "Cupom disponível"],
  ["minima-30", "Menor preço observado em 30 dias"],
  ["minima-90", "Menor preço observado em 90 dias"],
]);
export function benefitLabel(value: string) {
  return labels.get(value) ?? value;
}
