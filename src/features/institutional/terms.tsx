import { EditorialLink, EditorialPage } from "./editorial-page";
import type { EditorialSection } from "./editorial-page";

const sections = [
  {
    id: "uso",
    title: "Uso das informações",
    content: (
      <>
        <p>
          O KuroTech BR oferece conteúdo editorial para consulta. Use as
          informações como referência para avaliar peças, configurações e
          condições comerciais antes de decidir o que comprar.
        </p>
        <p>
          Ao comparar peças, confirme os modelos e as quantidades. A avaliação
          técnica se aplica à composição e ao perfil de jogo revisados.
          Estimativas de FPS se referem às condições da medição citada.
        </p>
      </>
    ),
  },
  {
    id: "compras-nas-lojas",
    title: "Compras nas lojas",
    content: (
      <>
        <p>
          A loja recebe o pagamento e cuida do pedido, da entrega e do
          atendimento da compra. Consulte nessa loja as condições de entrega,
          garantia, troca e devolução.
        </p>
        <p>
          O preço e o estoque podem mudar depois da última conferência. Antes de
          pagar, confira o modelo, a quantidade, o preço, a forma de pagamento e
          o frete na loja.{" "}
          <EditorialLink href="/transparencia#afiliados">
            Como funcionam os links de afiliado
          </EditorialLink>
          .
        </p>
      </>
    ),
  },
  {
    id: "privacidade",
    title: "Privacidade na navegação",
    content: (
      <p>
        O{" "}
        <EditorialLink href="/privacidade">aviso de privacidade</EditorialLink>{" "}
        explica o uso da preferência de tema e os controles disponíveis para os
        dados do site no navegador.
      </p>
    ),
  },
] satisfies readonly EditorialSection[];

export function Terms() {
  return (
    <EditorialPage
      title="Termos de uso"
      introduction="Veja como usar as informações do KuroTech BR e quem responde por cada parte da compra."
      sections={sections}
    />
  );
}
