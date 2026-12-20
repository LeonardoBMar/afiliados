# Leitura simulada do catálogo em M02.3

A [entrega CAT06](https://github.com/LeonardoBMar/afiliados/issues/99) estabelece uma referência local para M04 e M11.6. Com as dependências do lockfile instaladas por `npm ci`, execute `npm run measure:catalog` sem outros testes em andamento. O modo dedicado do Vitest separa a medição da suíte funcional.

## Amostra e consulta

O [gerador](../src/mocks/catalog-sample.ts) mantém os dez modelos das três torres do catálogo de desenvolvimento e acrescenta 19 séries sintéticas de dez modelos. Cada modelo tem uma oferta em cada uma de cinco lojas. A primeira loja preserva o preço das peças da montagem e cada loja seguinte acrescenta 100 centavos. As séries adicionais representam produtos fora das configurações candidatas. A amostra usa IDs e preços determinísticos.

O [ensaio](../scripts/catalog.measure.ts) usa CS2, fluidez, 1080p e teto de 500.000 centavos em `2026-12-13T15:00:00Z`. As ofertas foram observadas às 14h UTC desse dia. O teto é aplicado depois da leitura para permitir o cálculo do mínimo disponível. A resposta esperada é a Torre B, revisão 1, por 462.000 centavos.

## Resultado local de 18/12/2026

Windows 10.0.26300 x64, AMD Ryzen 7 5700X, Node.js 24.20.0 e Vitest 5.1.2. Cada modalidade teve 20 aquecimentos e 100 consultas sequenciais. A leitura completa foi executada primeiro. O p95 corresponde à 95ª duração em ordem crescente entre as 100 leituras bem-sucedidas. Exceções e divergências da recomendação contam como erros.

| Leitura    | Modelos retornados | Ofertas retornadas |      p95 | Erros |
| ---------- | -----------------: | -----------------: | -------: | ----: |
| Completa   |                200 |              1.000 | 6,294 ms |     0 |
| Por perfil |                 10 |                 50 | 0,696 ms |     0 |

O cronômetro inclui o pedido, o recorte quando solicitado, a validação Zod, a avaliação das candidatas e a produção da resposta. O ensaio lê a amostra já preparada. Ficam de fora a geração inicial e a cópia profunda que o adaptador de desenvolvimento faz para isolar cada cenário. O adaptador prepara e valida cada variante uma vez por instância do módulo. A fonte em memória percorre arrays. Não há rede, banco, renderização ou concorrência. A ordem fixa, o aquecimento e a carga da máquina podem afetar os resultados. A medição não estima capacidade de produção.

## Sugestões da Busca em M04

O mesmo comando mede `ssd 1 tera` na amostra completa de CAT06, com o mesmo relógio, 20 aquecimentos e 100 consultas sequenciais. O intervalo de 250 ms entre a digitação e o envio fica fora do cronômetro. A meta de p95 de até 300 ms vale após o envio. O ensaio local cobre a consulta em memória, inclusive validação, correspondência e montagem da resposta. Não mede HTTP, renderização ou capacidade em produção.

No mesmo ambiente em 20/12/2026, a primeira rodada de BUS03 estabeleceu a referência de 15,438 ms de p95 e zero erros. Após a integração dos dados dos cartões, a consulta registrou 11,333 ms e zero erros, diferença de −4,105 ms. A variação isolada não comprova ganho de desempenho.

Cada resposta deve trazer oito produtos da família de SSDs da amostra. Exceções e respostas divergentes contam como erros. Se o p95 ou os erros superarem a referência, o ensaio repete a rodada uma vez nas mesmas condições e registra os dois resultados com suas diferenças. A última rodada precisa respeitar a meta e não ter erros.

Em M11.6, replique os dados em homologação, preserve o instante e os filtros, verifique a paridade da resposta e registre separadamente os tempos da DAL.
