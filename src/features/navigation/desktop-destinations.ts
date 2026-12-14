export const desktopHeaderSection = {
  id: "cabecalho-desktop",
  title: "Cabeçalho desktop",
} as const;

export const mountingDestinations = [
  { id: "demo-modo-guiado", name: "Modo Guiado" },
  { id: "demo-modo-bancada", name: "Modo Bancada" },
] as const;

export const sectionDestinations = [
  { id: "demo-perifericos", name: "Periféricos" },
  { id: "demo-radar", name: "Radar de Ofertas" },
] as const;

export const searchDestination = {
  id: "demo-busca",
  name: "Buscar peças",
} as const;
export const buildDestination = {
  id: "demo-minha-build",
  name: "Minha Build",
} as const;

export const destinations = [
  ...mountingDestinations,
  ...sectionDestinations,
  searchDestination,
  buildDestination,
];
