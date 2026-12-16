# Separar as medições de desempenho da recomendação

Uma configuração pode ter vários testes por jogo e uma avaliação de adequação pode existir sem FPS. Manter uma biblioteca de medições independente das recomendações, relacionando cada referência publicada à composição, revisão, perfil e condições de teste. Assim, Home, Guiado, Busca e Bancada podem consultar a mesma evidência e reavaliá-la sem alterar a identidade da montagem ou o histórico de uma tentativa.

## Consequências

- Distinguir a origem da montagem, a revisão técnica aplicável e a evidência de desempenho. Uma equivalência validada para um teste específico não concede o selo de revisão do PC.
- O piloto admite medições da composição exata e avaliações sem número. Comparações exigem evidência positiva de protocolo comparável. Dois campos desconhecidos não demonstram equivalência.
- Preservar medições originais, fontes e histórico. Separar revisão de desempenho das conferências comerciais do [ADR 0003](0003-separar-revisao-tecnica-e-ofertas.md). Seguir o [contrato de personalização e desempenho](../personalizacao-e-desempenho.md).
