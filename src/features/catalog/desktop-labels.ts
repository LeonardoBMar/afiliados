import type { DesktopOperatingSystem } from "./desktop-offer-conditions";
export const assemblyLabels = {
  configured: "Montado e configurado",
  "without-os": "Montado sem sistema",
  "partial-assembly": "Montagem parcial",
  "separate-parts": "Peças separadas",
  unconfirmed: "Montagem não confirmada",
};

const licenseLabels = {
  licensed: "licença incluída",
  trial: "licença de avaliação",
  unlicensed: "sem licença",
  "free-open-source": "licença livre",
  unknown: "licença não confirmada",
  "not-applicable": "licença não aplicável",
};

export function systemLabel(os: DesktopOperatingSystem) {
  if (os.installed === "unknown") return "Sistema e licença não confirmados.";
  if (os.installed === "absent")
    return `Requer instalação do sistema · ${licenseLabels[os.license]}`;
  const usability = {
    usable: "utilizável",
    "requires-setup": "configuração necessária",
    unknown: "uso não confirmado",
  };
  return [
    os.name,
    usability[os.usability],
    licenseLabels[os.license],
    os.licenseDetail,
  ]
    .filter(Boolean)
    .join(" · ");
}
