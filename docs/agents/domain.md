# Documentação do domínio

O KuroTech BR usa um único contexto em pt-BR. O [glossário](../../GLOSSARY.md) define o vocabulário do produto. Os [ADRs](../adr/) explicam escolhas arquiteturais. O [contrato visual](../../DESIGN.md) orienta a interface.

## Antes de trabalhar

Leia o glossário e os ADRs que afetam a mudança. Para o piloto, consulte o [escopo do MVP e os casos de aceite](../mvp.md). Use os termos canônicos em especificações, tickets, testes e textos da interface. Ao encontrar uma ambiguidade, descreva um caso concreto que diferencie os sentidos e resolva-o antes de mudar o termo. Sinalize conflitos citando o número do ADR e o efeito da mudança.

## Como atualizar

- **Glossário** — Use `domain-modeling` durante `/grill-with-docs`. Para cada conceito acordado, dê uma definição em uma ou duas frases, destaque termos relacionados em negrito e indique sinônimos a evitar quando houver ambiguidade. Mantenha detalhes de implementação nas especificações ou nos ADRs.
- **ADR** — Registre uma decisão quando for custosa de reverter, pouco óbvia sem contexto e envolver uma escolha real entre alternativas. Em `docs/adr/`, incremente o maior número e use `NNNN-titulo-em-kebab-case.md`. Inclua título, contexto, decisão e razão em um parágrafo curto. Documente consequências ou alternativas somente se forem úteis.
- **Revisão** — Se uma decisão mudar, registre a nova justificativa em outro ADR, referencie a decisão anterior e atualize os documentos afetados. Mantenha o ADR anterior no repositório. Esta regra do projeto prevalece sobre a orientação de exclusão no template da skill `domain-modeling`. Reavalie a divisão de contextos apenas se áreas do produto passarem a usar a mesma palavra com significados diferentes.
