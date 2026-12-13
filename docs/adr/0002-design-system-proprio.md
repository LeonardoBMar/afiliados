# Compartilhar componentes próprios e tokens semânticos entre os temas

O projeto combina dois temas, comparação de preços e especificações técnicas em telas produzidas por vários agentes. Para que mudanças visuais alcancem todos os fluxos, concentramos os valores em CSS, expomos papéis semânticos pelo Tailwind v4 e compomos a interface com primitivas próprias em HTML e React. Essa escolha preserva a identidade do KuroTech BR e nos atribui a responsabilidade de validar teclado, contraste e estados em cada componente.

## Consequências

O [contrato visual](../../DESIGN.md) registra os critérios de uso. O catálogo de desenvolvimento demonstra as primitivas nos dois temas. Quando uma interação exigir comportamento complexo de foco ou teclado, avalie uma primitiva acessível sem estilo antes de implementar esse comportamento manualmente.
