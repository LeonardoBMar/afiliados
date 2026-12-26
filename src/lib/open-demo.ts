export const productExitDestination = "/produto/saida-simulada";
export function openDemo(approval: {
  destination: "/modo-guiado/saida" | typeof productExitDestination;
  affiliate: boolean;
}) {
  // Só criamos a aba após aprovação. Sem Referer, opener ou parâmetros da tentativa.
  const tab = window.open("about:blank", "_blank");
  if (!tab) return false;
  tab.opener = null;
  const link = tab.document.createElement("a");
  link.href = new URL(approval.destination, window.location.origin).href;
  link.rel = approval.affiliate
    ? "sponsored noopener noreferrer"
    : "noopener noreferrer";
  link.click();
  return true;
}
