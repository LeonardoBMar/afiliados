import { desktopHeaderSection } from "@/features/navigation/desktop-destinations";

export const catalogSections = {
  header: desktopHeaderSection,
  components: { id: "componentes", title: "Componentes" },
  colors: { id: "cores", title: "Cores semânticas" },
  typography: { id: "tipografia", title: "Tipografia" },
  measures: { id: "medidas", title: "Medidas" },
  footers: { id: "rodapes", title: "Rodapés" },
} as const;
