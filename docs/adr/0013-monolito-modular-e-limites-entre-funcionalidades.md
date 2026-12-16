# Manter o KuroTech BR em um monólito modular

Home, Guiado, Bancada e Busca dependem das mesmas decisões de catálogo, preço e adequação. Manter um repositório, uma aplicação Next.js e um contexto de domínio com módulos por responsabilidade reduz a coordenação de implantações e permite testar as regras sem o framework.

## Consequências

- As jornadas compõem consultas e operações públicas dos módulos. O domínio puro recebe dados e relógio, sem acessar React, Next.js, banco ou fixtures. A infraestrutura implementa os contratos de leitura e escrita.
- A [Minha Build](0007-montagem-compartilhada-e-edicao-na-bancada.md) pode ser usada sem carregar a interface da Bancada. Evitar dependências circulares e validar os limites das [funcionalidades](../architecture.md) ao evoluir o código.
- Executar trabalhos assíncronos fora da navegação. Extrair serviços ou pacotes quando medições ou necessidades independentes de implantação, escala e isolamento justificarem o custo.
