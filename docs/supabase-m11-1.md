# Supabase no M11.1

O [M11.1](roadmap.md#m11--backend-administração-e-homologação) prepara as conexões. O catálogo continua simulado. Sem banco, mantenha apenas `SITE_URL`. A leitura real pela DAL está prevista no M11.3.

## Núcleo do catálogo v0.2

O [schema Drizzle](../drizzle/schema/catalog.ts) e as [fichas técnicas](../drizzle/schema/specifications.ts) ficam no namespace privado `kurotech`. O histórico das [migrations](../drizzle/migrations/) fica em `drizzle`. A geração local não altera o Supabase.

| Etapa | Responsabilidade                                                                                                                                                                                                                                                            |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0000  | Famílias, modelos exatos, códigos e fontes. A família concentra a marca. Um kit exige quantidade e fonte juntas. A normalização remove espaços externos e converte letras em maiúsculas. Colisões entre modelos ficam disponíveis para revisão.                             |
| 0001  | Revisões, inclusões, CPU, placa-mãe e memória. FK composta garante categoria e revisão. Cada fato presente exige valor e fonte. Ausência e inaplicabilidade exigem apenas fonte. Um fato desconhecido admite fonte opcional e nenhum valor.                                 |
| 0002  | SQL customizado protege IDs, fontes e histórico. Registre a revisão como rascunho, preencha os fatos e publique na mesma transação. Para corrigir, retire a anterior e publique a nova atomicamente. A edição bloqueia a linha da revisão para serializar com a publicação. |
| 0003  | Acrescenta nove categorias de periféricos e acessórios ao enum `kurotech.category`. Preserva os valores anteriores. Conclua a migração antes de gravar modelos com as novas categorias.                                                                                     |

O índice parcial admite uma única revisão publicada vigente por modelo. O cooler fornecido vem de `model_inclusions`. A composição de kits e as decisões de compatibilidade continuam no domínio. Preços, vendedores, ofertas, BIOS e demais regras da Bancada seguem seus contratos próprios. Nenhuma tabela comercial ou matriz de compatibilidade foi antecipada.

As nove tabelas têm RLS habilitada sem políticas ou concessões à aplicação. Mantenha o schema fora da Data API. O proprietário pode ignorar RLS. Antes de liberar a DAL, defina os privilégios mínimos e valide as políticas com os papéis reais. O teste local usa um leitor sem propriedade.

### Identidade e histórico

A primeira publicação do modelo ou de uma ficha, ou o arquivamento do modelo, fixa sua identidade. O marcador interno `identity_locked` persiste mesmo ao retornar para revisão editorial. A DAL deve omiti-lo das entradas. Título e estado continuam editáveis. Família, categoria, subcategoria, revisão física, cor, quantidade e fonte do kit ficam protegidas. Uma composição diferente exige outro ID. Arquive o modelo antigo para preservar referências locais. Rascunhos sem histórico nem dependências podem ser excluídos.

Registre `created_by`, `published_by` e `withdrawn_by` a partir do usuário autorizado no servidor. A autoria de cada evento acompanha seu instante. Uma correção gera outra revisão. O banco não autentica esses UUIDs. A retirada e a publicação substituta podem compartilhar o instante de transição. Datas futuras e publicações anteriores à última retirada são rejeitadas. Use uma transação para as duas operações e reverta ambas em caso de erro.

Os campos textuais rejeitam valores compostos apenas pelos espaços que `String.trim()` remove, inclusive tabulações, quebras de linha e espaços Unicode. O código normalizado usa o mesmo conjunto para remover espaços externos.

### Verificações e versões

Execute `npm run db:check` e `npm test -- scripts/catalog-schema.test.mjs scripts/drizzle-lint.test.mjs`. O primeiro verifica o histórico de snapshots. Os testes executam SQL em [PGlite](https://orm.drizzle.team/docs/connect-pglite) descartável, sem URI, e verificam a integração com o domínio. Repita `npm run db:generate` para detectar diferenças pendentes. Revise o SQL gerado, inclusive a qualificação de enums no schema privado. O gerador não interpreta os triggers customizados.

A [documentação PostgreSQL](https://orm.drizzle.team/llms-full/postgresql.txt) inclui APIs de versões diferentes. Na linha 0.45, mantemos `.enableRLS()` e usamos `drizzle-zod` como dependência de testes. A [integração Zod interna](https://orm.drizzle.team/docs/zod) e a nova sintaxe de [RLS](https://orm.drizzle.team/docs/rls) entram na [revisão conjunta do ORM e Kit para v1](https://orm.drizzle.team/docs/upgrade-v1). Adote relações de consulta apenas quando a DAL precisar delas. Elas não substituem FKs. Meça os planos com volume representativo antes de adicionar índices. Preserve `prepare: false` no pooler transacional.

Os testes distinguem criação do zero, repetição do migrador e aplicação de 0002 sobre 0001 com uma ficha já publicada. Também verificam a reversão de uma troca de ficha que falha depois da retirada. O ensaio em memória não cobre TLS, exposição na Data API, sessões simultâneas ou restauração no ambiente gerenciado. Estas migrations iniciais foram regeneradas antes da primeira aplicação remota. Recrie bases descartáveis que tenham usado os arquivos preliminares. Preserve o histórico após a primeira implantação.

## Configuração privada

Use um projeto de teste isolado. Antes de informar qualquer segredo, confira o projeto, o host e a modalidade em **Connect** no painel. A validação reconhece os formatos de endereço, mas não distingue homologação de produção. Substitua os marcadores apenas no ambiente local ou no gestor de segredos. Nunca envie as URIs ao chat, aos logs, ao Git ou ao cliente.

Nos dois processos, configure os mesmos dois nomes de papel, sem o sufixo de projeto. Use de 1 a 63 caracteres, começando com letra minúscula ASCII ou sublinhado. Os demais caracteres podem incluir dígitos e hífen. Use dois logins próprios, distintos dos papéis administrativos e de serviço do Supabase.

```dotenv
DATABASE_APP_ROLE=<papel_da_aplicacao>
DATABASE_MIGRATION_ROLE=<papel_de_migracao>
```

### Aplicação

No editor local, use `.env.local` na raiz deste worktree. Preserve `SITE_URL` e inclua os dois nomes acima. Para o pooler compartilhado em modo transacional, use o formato abaixo. Codifique os caracteres reservados da senha como percentuais, uma única vez e localmente. Não use o prefixo `NEXT_PUBLIC_`.

```dotenv
DATABASE_URL=postgresql://<papel_da_aplicacao>.<ref>:<senha_codificada>@<host_do_pooler>:6543/postgres?sslmode=verify-full
```

O [cliente](../src/server/database.ts) desativa prepared statements. O pooler dedicado usa `db.<ref>.supabase.co` na porta 6543 com o nome de papel sem sufixo. A conexão direta e o pooler de sessão usam a porta 5432. Confira os [formatos de conexão do Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres).

### Migração

Injete os dois nomes e apenas a URI de migração no processo separado da CLI. A senha deve ser diferente da usada pela aplicação. Mantenha essa URI fora do ambiente do Next.js. A [configuração do Supabase](../drizzle.supabase.config.ts) só aceita porta 5432, com conexão direta ou pooler compartilhado em modo sessão para redes IPv4.

```dotenv
MIGRATION_DATABASE_URL=postgresql://<papel_de_migracao>:<senha_codificada>@db.<ref>.supabase.co:5432/postgres?sslmode=verify-full
# Alternativa em modo sessão
# MIGRATION_DATABASE_URL=postgresql://<papel_de_migracao>.<ref>:<senha_codificada>@<host_do_pooler>:5432/postgres?sslmode=verify-full
```

O comando `db:migrate:local` continua usando exclusivamente [loopback](../drizzle.local.config.ts). A configuração do Supabase exige seleção explícita e não faz parte do build, do CI ou da inicialização. As migrations 0000–0002 já foram aplicadas no projeto de desenvolvimento. Use novas migrations para alterações posteriores.

### Janela de migração no Supabase

No banco `postgres`, o papel `kurotech_migrator` conserva a propriedade dos schemas `kurotech` e `drizzle` e pode alterar os objetos que possui. Fora da janela, mantenha revogado o [CREATE no banco](https://www.postgresql.org/docs/17/ddl-priv.html), que também permite criar outros schemas. O Drizzle 0.45 executa `CREATE SCHEMA IF NOT EXISTS "drizzle"` antes de consultar o histórico. Sem esse privilégio, até uma execução sem alterações falha com `42501`. Gerar SQL e verificar snapshots dispensam a concessão.

1. Confirme o destino, a autorização, o commit e o histórico remoto. Revise o SQL e teste a atualização em banco isolado. Execute `npm run db:check`. Serialize as implantações. Deixe a sessão administrativa disponível até conferir o fechamento.
2. Como administrador do projeto correto, execute a consulta abaixo. Espere dois resultados com `false`. Investigue permissões herdadas ou outra janela em andamento antes de prosseguir.

```sql
SELECT current_database(), rolname,
       has_database_privilege(rolname, current_database(), 'CREATE') AS pode_criar
FROM pg_roles
WHERE rolname IN ('kurotech_migrator', 'kurotech_app');
```

3. Imediatamente antes da execução, confirme a concessão em uma transação administrativa separada. Repita a consulta e confira que apenas o migrador passou para `true`.

```sql
GRANT CREATE ON DATABASE postgres TO kurotech_migrator;
```

4. Em processo isolado na raiz, com ambiente limpo e variáveis privadas de migração já injetadas, execute `npx --no-install drizzle-kit migrate --config=drizzle.supabase.config.ts`. Nunca forneça a URI na linha de comando. Mantenha credenciais administrativas fora desse processo.
5. **Ao terminar, inclusive com falha, cancelamento ou perda de conexão**, encerre a janela como administrador. A concessão persiste se a sessão cair. Reconecte para revogar se necessário. Não dependa da última instrução de uma migration para fechar a janela.

```sql
REVOKE CREATE ON DATABASE postgres FROM kurotech_migrator RESTRICT;
```

6. Repita a consulta e confirme dois resultados com `false`. Compare os hashes e instantes de `drizzle.__drizzle_migrations` com os arquivos versionados e confira a integridade dos objetos. Em caso de falha, verifique o estado antes de abrir outra janela.

### Permissões do gatilho de RLS

O [gatilho de evento](https://supabase.com/docs/guides/database/postgres/event-triggers) `ensure_rls` chama `public.rls_auto_enable()` para tabelas novas em `public`. O administrador retirou `EXECUTE` de `PUBLIC`, `anon` e `authenticated` e confirmou, em transação revertida, que uma tabela nova recebeu RLS. Preserve a função e o gatilho. Confira novamente os privilégios se a função for recriada. Essa configuração administrativa fica fora do histórico do catálogo.

As nove tabelas de `kurotech` ativam RLS nas próprias migrations. O aviso informativo de ausência de políticas é esperado enquanto não houver leitura pela DAL. Reavalie políticas e privilégios em conjunto antes de liberar acesso.

### Verificação TLS

O servidor e a CLI exigem verificação da cadeia e do nome do host ao acessar o Supabase. Sem CA explícita, o Node usa as raízes confiáveis do processo. Se o endpoint exigir a CA do projeto, obtenha o **certificado público** em Database Settings → SSL Configuration no painel correspondente. Confira a origem e a validade. Configure `DATABASE_CA_PEM` apenas no processo que usa esse endpoint, com um certificado PEM completo, delimitadores e quebras de linha reais. Em `.env.local`, use aspas duplas envolvendo as várias linhas. O valor substitui as raízes padrão para essa conexão. Não inclua a chave privada.

A validação local verifica o formato e o atributo de CA do certificado. A cadeia apresentada pelo servidor, sua validade e o nome do host só podem ser confirmados durante uma conexão autorizada. Não desative a validação TLS para contornar erros. Veja [SSL no Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement).

## SQL para revisão de permissões

Este modelo usa identificadores parametrizados do psql. Não faz parte das migrations. Os nomes devem corresponder aos dois papéis configurados, no banco de teste escolhido. Revise os papéis já existentes antes de provisionar. O exemplo deixa os dois papéis sem login e termina com reversão.

```sql
BEGIN;

CREATE ROLE :"app_role" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOINHERIT NOREPLICATION NOBYPASSRLS;
CREATE ROLE :"migration_role" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOINHERIT NOREPLICATION NOBYPASSRLS;

GRANT CONNECT ON DATABASE :"database_name" TO :"app_role", :"migration_role";

ROLLBACK;
```

O administrador deve configurar os logins e suas senhas individualmente em uma etapa privada e autorizada. Evite armazenar senhas em comandos SQL. Verifique os privilégios efetivos, inclusive os concedidos a `PUBLIC` e por participação em outros papéis. O modelo não revoga permissões globais do Supabase. Verifique também se o runtime consegue criar objetos em `public` ou assumir outro papel.

## Decisões pendentes

- **Permissões da DAL.** Mapear cada operação a tabelas, colunas e sequências. Só então conceder uso dos schemas e os privilégios necessários. O runtime não deve ser proprietário das tabelas, alterar estruturas ou administrar o histórico. Não há autorização para conceder acesso geral a tabelas atuais ou futuras.
- **RLS e identidade.** Decidir quais objetos estarão expostos à Data API e definir políticas por recurso. A conexão Drizzle não herda automaticamente a sessão do usuário. Validar sessão, papel e propriedade na DAL conforme o [ADR 0001](adr/0001-supabase-drizzle-e-autorizacao-na-dal.md).
- **Aceite com banco.** Em ambiente isolado, confirmar TLS e identidade, negar DDL ao runtime, verificar acessos cruzados e exercitar a criação do zero e a atualização da versão anterior. Os testes locais de configuração não cobrem essas operações.
