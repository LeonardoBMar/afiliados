# Centralizar o acesso ao PostgreSQL e a autorização na DAL

Adotamos Supabase para PostgreSQL e Auth via `@supabase/ssr`, com Drizzle ORM para schema, migrations e consultas tipadas. Uma conexão direta ao banco pode operar com uma identidade diferente da sessão do usuário e [papéis com privilégios podem ignorar a RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html). Para aplicar as mesmas permissões a todas as entradas, a camada de acesso a dados (DAL) verifica no servidor a sessão, o papel e a propriedade do recurso antes de cada operação protegida.

## Consequências

Mantenha as políticas de RLS como proteção adicional e restrinja as consultas ao escopo autorizado. Toda função da DAL deve declarar `import "server-only"`, manter credenciais centralizadas em módulos exclusivos do servidor e retornar DTOs com tipos explícitos contendo somente os campos necessários ao chamador, evitando vazamento de colunas internas em props ou respostas. Teste acessos cruzados entre usuários tanto na leitura quanto na escrita. A integração será instalada com a primeira feature que precisar dela.
