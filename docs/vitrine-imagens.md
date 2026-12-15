# Ilustrações da vitrine

As três imagens de torres em `public/imagens/vitrine/` foram geradas para o KuroTech BR com a ferramenta integrada ImageGen. São gabinetes genéricos sem marcas de terceiros e ilustram os cards de demonstração da Home. A composição e os preços dos cards vêm do catálogo simulado. As imagens foram otimizadas em WebP a 832 × 624 px.

A direção de arte usa uma torre inteira vista de frente e de lado, em perspectiva de três quartos, sobre piso fosco e fundo neutro. A iluminação suave de estúdio destaca perfurações, acabamentos e componentes visíveis. Cada imagem foi gerada separadamente, sem texto, marcas, acessórios ou iluminação multicolorida.

| Arquivo            | Pedido específico                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `essencial.webp`   | Gabinete compacto micro-ATX em aço preto, frente perfurada e refrigeração a ar sem iluminação.                       |
| `equilibrada.webp` | Gabinete médio em grafite, vidro fumê ao lado, frente perfurada e ventiladores com luz branca fria.                  |
| `desempenho.webp`  | Gabinete ATX em alumínio escuro e vidro panorâmico, refrigeração axial visível e iluminação branca azulada discreta. |

A prévia de compartilhamento da Home em `public/imagens/compartilhamento-home.jpg` usa a ilustração `equilibrada.webp`, o símbolo K de `src/app/icon.svg`, a fonte Inter e as cores do tema Obsidian. A imagem de 1200 × 630 px ilustra a proposta da Home sem associar a torre a uma oferta comercial.

A prévia do Modo Guiado em `src/features/guided-setup/compartilhamento.jpg` usa a torre `desempenho.webp`, o mesmo símbolo e a tipografia Inter em Obsidian. A rota de desenvolvimento `/modo-guiado/compartilhamento` entrega a composição de 1200 × 630 px sem ler as escolhas do visitante. No Marco B, validar a origem e a publicação dessa rota junto com a página.

## Capas dos jogos

Na Home, todas as capas ocupam a mesma área **16:9** em cada largura, inclusive quando empilhadas no celular. Use a arte horizontal com `next/image`, preenchimento proporcional e recorte central. Mantenha os logotipos e rostos visíveis. O espaço reservado deve permanecer igual durante o carregamento e em caso de falha.

As duas artes em `src/features/showcase/covers/` foram fornecidas pelo responsável pelo projeto em 14/12/2026. As importações estáticas permitem ao Next.js gerar uma URL nova quando o conteúdo muda e entregar versões responsivas de cada capa.

| Jogo     | Arquivo local  | Original recebido                                                          | Resolução original |
| -------- | -------------- | -------------------------------------------------------------------------- | ------------------ |
| CS2      | `cs2.jpg`      | `capsule_616x353.jpg`                                                      | 616 × 353 px       |
| Valorant | `valorant.jpg` | `EGS_VALORANT_RiotGames_S1_2560x1440-3f7a97d6442c4dd8bab8544872738fc0.jpg` | 2560 × 1440 px     |

A capa de CS2 foi ampliada com Sharp para 1232 × 693 px com recorte central e nitidez leve. A de Valorant preserva a resolução original. Para novas capas, preferir originais horizontais de pelo menos 1200 × 675 px para telas de alta densidade.

Antes da publicação comercial, confirmar e registrar a autorização de uso das duas artes.
