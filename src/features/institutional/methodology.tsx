import { EditorialLink, EditorialPage } from "./editorial-page";
import type { EditorialSection } from "./editorial-page";

const sections = [
  {
    id: "como-escolhemos",
    title: "Como escolhemos",
    content: (
      <>
        <p>
          Uma configuração revisada reúne as peças de uma torre completa.
          Avaliamos processador, placa-mãe, memória, armazenamento, fonte,
          gabinete, vídeo e refrigeração para os modelos e quantidades
          especificados. O vídeo pode ser integrado e o cooler pode vir com o
          processador, se essa combinação atender ao perfil avaliado.
        </p>
        <p>
          A revisão considera encaixes, espaço físico, alimentação e as
          especificações dos fabricantes. Por exemplo, uma placa-mãe pode
          precisar de uma versão específica de BIOS para aceitar um processador.{" "}
          <EditorialLink href="https://www.intel.com/content/www/us/en/support/articles/000092294/processors/intel-core-processors.html">
            Exemplo de compatibilidade no suporte da Intel
          </EditorialLink>
          .
        </p>
        <p>
          Ao trocar um modelo ou quantidade, você passa a ter uma configuração
          personalizada. A revisão original vale para a composição avaliada. Uma
          alteração de preço ou estoque afeta a disponibilidade comercial,
          enquanto a avaliação técnica continua vinculada às peças.
        </p>
      </>
    ),
  },
  {
    id: "desempenho",
    title: "Perfis de jogo e FPS",
    content: (
      <>
        <p>
          Um perfil de jogo reúne o jogo, a resolução e a prioridade gráfica. No
          piloto, os perfis são CS2 e Valorant em 1080p, com prioridade para
          fluidez ou qualidade de imagem. Cada combinação entre torre e perfil
          exige justificativa técnica e uma fonte.
        </p>
        <p>
          FPS significa quadros por segundo. Uma estimativa só aparece quando há
          uma medição comparável, com a configuração, o jogo, a resolução, o
          ajuste gráfico e a fonte da medição. Um resultado em CS2 a 1080p com
          ajustes baixos serve de referência para essas condições. Em qualidade
          alta, o desempenho pode variar.
        </p>
      </>
    ),
  },
  {
    id: "precos",
    title: "Como comparamos preços",
    content: (
      <>
        <p>
          Conferimos na loja o link, o modelo, a quantidade em estoque e o valor
          à vista no PIX. Usamos valores sem cupom, assinatura ou desconto de
          primeira compra. Ao completar 24 horas desde a conferência, a oferta
          expira para fins de comparação.
        </p>
        <p>
          Para cada item, ordenamos as ofertas válidas pelo menor preço da
          quantidade necessária. Em empate, vem primeiro a conferência mais
          recente. Se ainda houver empate, usamos o identificador persistente da
          oferta em ordem crescente. A comissão fica fora da ordenação.
        </p>
        <p>
          O total das peças no PIX soma os menores preços válidos da torre e
          conta cada item incluído apenas uma vez. O cálculo exclui frete,
          montagem, sistema operacional e periféricos.
        </p>
        <p>
          Se existem torres completas para o perfil, mas a mais barata
          ultrapassa o teto informado, há orçamento insuficiente. Se nenhuma
          torre adequada tem todas as peças em estoque com ofertas válidas, há
          indisponibilidade. Nesse caso, faltam dados para apresentar um total
          ou calcular quanto falta no orçamento.
        </p>
      </>
    ),
  },
  {
    id: "compras-nas-lojas",
    title: "Compra nas lojas",
    content: (
      <>
        <p>
          Você finaliza o pedido no site da loja. Antes de pagar, confirme o
          modelo, o preço, o estoque e o frete. A loja cuida do pagamento, da
          entrega e do atendimento da compra.
        </p>
        <p>
          <EditorialLink href="/transparencia#afiliados">
            Como funcionam os links de afiliado
          </EditorialLink>
        </p>
      </>
    ),
  },
] satisfies readonly EditorialSection[];

export function Methodology() {
  return (
    <EditorialPage
      title="Como funciona"
      introduction="Veja como avaliamos as peças da torre, lemos medições de desempenho e calculamos o total no PIX."
      sections={sections}
    />
  );
}
