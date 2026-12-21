import { EditorialLink, EditorialPage } from "./editorial-page";
import type { EditorialSection } from "./editorial-page";

const sections = [
  {
    id: "proposito",
    title: "Nosso propósito",
    content: (
      <p>
        O KuroTech BR é um projeto editorial brasileiro sobre hardware e
        periféricos. Ajudamos quem vai montar o primeiro PC gamer a entender
        quais peças funcionam em conjunto e o que entra no orçamento da torre.
      </p>
    ),
  },
  {
    id: "curadoria",
    title: "Curadoria para jogar em 1080p",
    content: (
      <p>
        A curadoria do piloto começa com CS2 e Valorant. O ponto de partida é o
        jogo e a prioridade gráfica. A partir desse perfil, avaliamos a
        composição da torre e separamos a revisão técnica da comparação de
        preços e estoque.{" "}
        <EditorialLink href="/como-funciona">
          Conheça a metodologia
        </EditorialLink>
        .
      </p>
    ),
  },
  {
    id: "contato",
    title: "Contato",
    content: (
      <p>
        Ainda não há um canal institucional de contato ativo. Para dúvidas sobre
        uma compra, consulte o atendimento da loja em que o pedido foi feito.
      </p>
    ),
  },
] satisfies readonly EditorialSection[];

export function About() {
  return (
    <EditorialPage
      title="Sobre o KuroTech BR"
      introduction="Um projeto editorial para quem quer entender as peças que está escolhendo e montar uma torre adequada ao jogo e ao orçamento."
      sections={sections}
    />
  );
}
