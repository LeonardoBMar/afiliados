import { EditorialLink, EditorialPage } from "./editorial-page";
import type { EditorialSection } from "./editorial-page";

const sections = [
  {
    id: "afiliados",
    title: "Links de afiliados",
    content: (
      <>
        <p>
          O KuroTech BR pode receber comissão quando uma loja atribui uma compra
          à nossa indicação. Um clique encaminha você à loja. A compra é
          concluída no site da loja, que apresenta o preço, o frete, as
          condições de pagamento e os detalhes do pedido.
        </p>
        <p>
          Quando uma oferta puder gerar comissão, o rótulo “Link de afiliado”
          aparece junto à ação antes do clique.
        </p>
      </>
    ),
  },
  {
    id: "independencia-editorial",
    title: "Independência editorial",
    content: (
      <>
        <p>
          A comissão fica fora da ordem das ofertas e da escolha das
          configurações revisadas. Ofertas elegíveis com ou sem vínculo
          comercial seguem os mesmos critérios de validade e preço.
        </p>
        <p>
          Consulte{" "}
          <EditorialLink href="/como-funciona#precos">
            como comparamos preços
          </EditorialLink>{" "}
          e quais condições entram no total das peças no PIX.
        </p>
      </>
    ),
  },
  {
    id: "lojas-monitoradas",
    title: "Lojas monitoradas",
    content: (
      <>
        <p>Ainda não há uma lista pública de lojas monitoradas.</p>
        <p>
          A conferência de ofertas segue um processo manual. O horário de
          conferência de uma oferta indica quando aquelas condições foram
          observadas na loja.
        </p>
      </>
    ),
  },
] satisfies readonly EditorialSection[];

export function Transparency() {
  return (
    <EditorialPage
      title="Transparência"
      introduction="Entenda quem vende as peças, quando uma indicação pode gerar comissão e o que determina a ordem das ofertas."
      sections={sections}
    />
  );
}
