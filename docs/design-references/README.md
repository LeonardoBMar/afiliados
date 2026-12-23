# Referências visuais do Stitch

Use o par de desenhos da tela como referência de composição para implementação e QA. Consulte [DESIGN.md](../../DESIGN.md) para tokens e componentes e os contratos de jornada para as adaptações aprovadas. Os protótipos contêm dados ilustrativos, scripts e links externos. A renderização completa dos HTML depende de acesso à rede. Não importe esses arquivos na aplicação.

| Tela                 | Obsidian                                           | Alabaster                                                    |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Home                 | [Escuro](stitch/1._home_vitrine_bento/code.html)   | [Claro](stitch/1._home_tema_claro/code.html)                 |
| Modo Guiado          | [Escuro](stitch/2._modo_guiado/code.html)          | [Claro](stitch/2._modo_guiado_tema_claro/code.html)          |
| Bancada              | [Escuro](stitch/3._modo_bancada_pro/code.html)     | [Claro](stitch/3._modo_bancada_pro_tema_claro/code.html)     |
| Periféricos          | [Escuro](stitch/4._perif_ricos/code.html)          | [Claro](stitch/4._perif_ricos_tema_claro/code.html)          |
| Setups da comunidade | [Escuro](stitch/5._setups_da_comunidade/code.html) | [Claro](stitch/5._setups_da_comunidade_tema_claro/code.html) |
| Busca e filtros      | [Escuro](stitch/6._busca_e_filtros/code.html)      | [Claro](stitch/6._busca_e_filtros_tema_claro/code.html)      |

### Detalhe do produto

Para `/produto/[modelId]`, use a tela 6 (Busca e filtros) em [Obsidian](stitch/6._busca_e_filtros/code.html) e [Alabaster](stitch/6._busca_e_filtros_tema_claro/code.html). Não há desenho próprio do detalhe. Amplie o cartão de um único modelo e preserve a imagem quadrada, marca e categoria em monoespaçada, hierarquia do título e preço no PIX. No desktop, posicione a imagem à esquerda e nome, disponibilidade, ofertas e ficha à direita. No celular, empilhe essas regiões. A busca e os filtros permanecem em `/busca`.

O pacote também inclui o [guia visual original](stitch/kurotech_br_design_system.md) e a [imagem de referência](stitch/padr_o_da_industria/screen.png). Mantenha os originais intactos até o encerramento do projeto. A remoção da pasta nessa etapa não apaga o histórico do Git.
