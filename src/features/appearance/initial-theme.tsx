import { surface, themeCookie } from "./theme.mts";

// O HTML público é compartilhado. Defina o tema antes do conteúdo e mantenha
// a meta fora do viewport estático, que a hidratação restauraria em Obsidian.
export function InitialTheme() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
      (() => {
        let light = false;
        try {
          light = document.cookie.split(";").some(c => c.trim() === "${themeCookie}=light");
        } catch { light = false; }
        document.documentElement.classList.toggle("light", light);
        const meta = document.createElement("meta");
        meta.name = "theme-color";
        meta.content = light ? "${surface.light}" : "${surface.dark}";
        document.head.append(meta);
      })();
    `,
      }}
    />
  );
}
