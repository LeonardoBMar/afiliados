import { themeCookie, themeCookieDays } from "@/features/appearance/theme.mts";
import { isDevelopment } from "@/lib/env/server";
import { EditorialLink, EditorialPage } from "./editorial-page";
import type { EditorialSection } from "./editorial-page";
import type { ReactNode } from "react";

const sections = [
  {
    id: "tema",
    title: "Preferência de tema",
    content: (
      <>
        <p>
          Ao escolher Obsidian ou Alabaster, o site grava o cookie{" "}
          <code className="font-mono text-mono-sm">{themeCookie}</code> no seu
          navegador por até {themeCookieDays} dias. O cookie guarda apenas o
          tema escolhido, para retomá-lo na próxima visita.
        </p>
        <p>
          Para remover essa preferência, apague os dados deste site nas
          configurações do navegador. O tema inicial volta a ser Obsidian. Se
          você bloquear cookies, a troca de tema funciona na página aberta, mas
          a escolha pode se perder ao recarregar.
        </p>
      </>
    ),
  },
  {
    id: "navegacao",
    title: "Navegação e armazenamento",
    content: (
      <>
        <p>
          A navegação pública é aberta, sem cadastro de visitantes.{" "}
          {isDevelopment
            ? "Nesta demonstração, até cinco buscas confirmadas ficam neste navegador. Você pode apagá-las sem alterar a montagem ou o tema. Não há rastreamento publicitário."
            : "A versão atual não oferece histórico de buscas, armazenamento de montagens ou rastreamento publicitário no KuroTech BR."}
        </p>
        {isDevelopment && (
          <p>
            Na demonstração do Modo Guiado, você pode recuperar uma consulta na
            mesma aba por até 24 horas. Para medir a cobertura e as saídas
            simuladas, o servidor de desenvolvimento registra uma referência
            temporária, jogo, prioridade, horário, resultado, ocorrência de
            saída e motivos de interrupção. Os registros individuais ficam em
            memória por até 30 dias e os totais diários por perfil por até 24
            meses. Essas métricas não incluem seu IP nem identificam visitantes
            de forma permanente.
          </p>
        )}
        <p>
          Para carregar as páginas, seu navegador faz requisições à
          infraestrutura de hospedagem. Essa infraestrutura pode registrar dados
          técnicos, como endereços IP e informações sobre requisições. A
          retenção desses registros depende da configuração da hospedagem.
        </p>
        <p>
          Ao sair para uma loja, passam a valer as práticas de privacidade do
          destino. Em links de afiliado, a loja ou a rede parceira pode usar
          identificadores para atribuir uma compra à indicação.
        </p>
      </>
    ),
  },
  {
    id: "direitos",
    title: "Direitos sobre seus dados",
    content: (
      <p>
        A LGPD prevê direitos como saber se seus dados pessoais são tratados,
        acessar esses dados e pedir a correção de informações inexatas. O
        atendimento de pedidos como a eliminação de dados depende das condições
        aplicáveis ao tratamento.{" "}
        <EditorialLink href="https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares">
          Direitos dos titulares na ANPD
        </EditorialLink>
        .
      </p>
    ),
  },
] satisfies readonly EditorialSection[];

type PrivacyProps = { controls?: ReactNode };
export function Privacy({ controls }: PrivacyProps) {
  const local: EditorialSection = {
    id: "dados-locais",
    title: "Dados neste navegador",
    content: (
      <>
        <p>
          Na demonstração, a Minha Build guarda as peças, quantidades,
          referências de ofertas e, se informados, perfil e orçamento neste
          navegador até você apagar os dados. Os preços são conferidos novamente
          ao abrir a montagem.
        </p>
        <p>
          Limpar só a montagem mantém o tema e as buscas. A limpeza geral também
          apaga as buscas locais, a visualização e seleção da Busca, a
          preferência de tema e os dados do Modo Guiado nesta aba. Ela não apaga
          registros do servidor nem os dados de sessão de outras abas.
        </p>
        {controls}
      </>
    ),
  };
  return (
    <EditorialPage
      title="Privacidade"
      introduction="Veja quais informações a versão atual do KuroTech BR usa, por que são necessárias e o que você pode controlar no navegador."
      sections={
        isDevelopment
          ? [...sections.slice(0, 2), local, ...sections.slice(2)]
          : sections
      }
    />
  );
}
