import { headerExampleSection } from "./header-destinations";

export const catalogSections = {
  header: headerExampleSection,
  home: { id: "home", title: "Home" },
  components: { id: "componentes", title: "Componentes" },
  colors: { id: "cores", title: "Cores semânticas" },
  typography: { id: "tipografia", title: "Tipografia" },
  measures: { id: "medidas", title: "Medidas" },
  footers: { id: "rodapes", title: "Rodapés" },
} as const;
