// O contrato visual usa 16 px como refer�ncia de 1 rem.
export function cssLengthToReferencePixels(value: string | undefined) {
  const match = /^(-?\d+(?:\.\d+)?)(rem|px)$/.exec(value ?? "");
  if (!match) return undefined;
  return Number(match[1]) * (match[2] === "rem" ? 16 : 1);
}
