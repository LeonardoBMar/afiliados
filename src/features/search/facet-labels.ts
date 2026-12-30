import { benefitLabel } from "@/features/catalog/benefit-labels";
import { categoryLabels, isCategory } from "@/features/catalog/category-labels";
import type { FacetKey } from "./result-schemas";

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
  tamanho: "Tamanho",
  conexao: "Conexão",
  "rapid-trigger": "Rapid Trigger",
  peso: "Peso",
  "taxa-consulta": "Taxa de consulta",
  microfone: "Microfone",
  bateria: "Bateria",
  tecnologia: "Tecnologia",
  transdutores: "Transdutores",
  sensor: "Sensor",
  "formato-mouse": "Formato do mouse",
  comprimento: "Comprimento",
  largura: "Largura",
  altura: "Altura",
  conexoes: "Conexões do monitor",
  ajustes: "Ajustes do monitor",
  montagem: "Montagem",
  sistema: "Sistema operacional",
  composicao: "Composição",
  conectividade: "Conectividade",
  finalidade: "Finalidade",
  desempenho: "Desempenho medido",
  vendedor: "Vendedor",
  cpu: "Processador do PC",
  gpu: "Placa de vídeo do PC",
  ram: "Memória do PC",
  armazenamento: "Armazenamento do PC",
  diagonal: "Diagonal",
  resolucao: "Resolução",
  painel: "Painel",
  beneficio: "Condições comprovadas",
  taxa: "Taxa de atualização",
  sincronizacao: "Sincronização",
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
export function optionLabel(
  key: FacetKey,
  value: string,
  sellerLabels?: Record<string, string>,
) {
  if (key === "vendedor" && sellerLabels)
    return sellerOptionLabel(value, sellerLabels);
  if (key === "beneficio") return benefitLabel(value);
  if (key === "tipo") return types[value] ?? value;
  if (key === "categoria" && value === "peripheral") return "Periféricos";
  if (key === "categoria" && isCategory(value)) return categoryLabels[value];
  return value;
}

function sellerOptionLabel(
  value: string,
  sellerLabels: Record<string, string>,
) {
  const label = sellerLabels[value];
  if (typeof label !== "string") return "Vendedor indisponível";
  const repeated =
    Object.values(sellerLabels).filter((name) => name === label).length > 1;
  return repeated ? `${label} · ${value.slice(0, 6)}` : label;
}

export const removedCriteriaNotice =
  "Removemos as especificações incompatíveis após a mudança de categoria.";
export function resultCount(total: number) {
  return total === 1
    ? "1 resultado encontrado"
    : `${total} resultados encontrados`;
}
