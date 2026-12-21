import type { FacetKey } from "./result-schemas";
export const categoryLabels: Record<string, string> = {
  memory: "RAM",
  mouse: "Mouse",
  ssd: "SSD",
  hdd: "HD",
  cpu: "Processador",
  graphics: "GPU",
  "placa-de-video": "GPU",
  case: "Gabinete",
  motherboard: "Placa-mãe",
  powerSupply: "Fonte",
  fan: "Ventoinha",
  "liquid-cooler": "Water cooler",
  "air-cooler": "Air cooler",
  storage: "Armazenamento",
  cooling: "Refrigeração",
  accessory: "Acessórios",
  configuration: "Configurações",
  keyboard: "Teclado",
  computador: "PC montado",
  suporte: "Suporte",
};
export const groupLabels: Record<FacetKey, string> = {
  tipo: "Tipo",
  categoria: "Categoria",
  marca: "Marca",
  chip: "Fabricante do chip",
  video: "Memória de vídeo",
  capacidade: "Capacidade",
  geracao: "Geração",
  frequencia: "Taxa de transferência",
  layout: "Layout",
  switch: "Switch",
  cpu: "Processador do PC",
  gpu: "Placa de vídeo do PC",
  ram: "Memória do PC",
  armazenamento: "Armazenamento do PC",
  resolucao: "Resolução",
  painel: "Painel",
  taxa: "Taxa de atualização",
  potencia: "Potência",
  formato: "Formato da placa",
  soquete: "Soquete",
  diametro: "Diâmetro",
  protocolo: "Protocolo",
};
const types: Record<string, string> = {
  component: "Componentes",
  peripheral: "Periféricos",
  accessory: "Acessórios",
  configuration: "Configurações",
  desktop: "PCs montados",
};
export function optionLabel(key: FacetKey, value: string) {
  if (key === "tipo") return types[value] ?? value;
  if (key === "categoria" && Object.hasOwn(categoryLabels, value))
    return categoryLabels[value] ?? value;
  return value;
}
