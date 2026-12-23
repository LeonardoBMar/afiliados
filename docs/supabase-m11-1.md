# Supabase no M11.1

O [M11.1](roadmap.md#m11--backend-administração-e-homologação) prepara as conexões. O catálogo continua simulado. Sem banco, mantenha apenas `SITE_URL`. A leitura real pela DAL está prevista no M11.3.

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

O comando `db:migrate:local` continua usando exclusivamente [loopback](../drizzle.local.config.ts). A configuração do Supabase exige seleção explícita e não faz parte do build, do CI ou da inicialização. Aguarde a aprovação do schema e uma revisão da primeira migração antes de autorizar qualquer aplicação remota.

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

- **Schema físico e propriedade.** Aprovar namespace, proprietário, tabelas, colunas, chaves, restrições e índices. O [ADR 0019](adr/0019-evolucao-versionada-do-banco-de-dados.md) exige separar o acesso à estrutura. Após aprovação, limitar o migrador aos objetos da aplicação e ao histórico do Drizzle. Conferir em banco descartável a permissão exigida por `CREATE SCHEMA IF NOT EXISTS` no histórico, sem conceder criação irrestrita por padrão.
- **Permissões da DAL.** Mapear cada operação a tabelas, colunas e sequências. Só então conceder uso dos schemas e os privilégios necessários. O runtime não deve ser proprietário das tabelas, alterar estruturas ou administrar o histórico. Não há autorização para conceder acesso geral a tabelas atuais ou futuras.
- **RLS e identidade.** Decidir quais objetos estarão expostos à Data API e definir políticas por recurso. A conexão Drizzle não herda automaticamente a sessão do usuário. Validar sessão, papel e propriedade na DAL conforme o [ADR 0001](adr/0001-supabase-drizzle-e-autorizacao-na-dal.md).
- **Aceite com banco.** Em ambiente isolado, confirmar TLS e identidade, negar DDL ao runtime, verificar acessos cruzados e exercitar a criação do zero e a atualização da versão anterior. Os testes locais de configuração não cobrem essas operações.
