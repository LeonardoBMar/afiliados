# Versionar a evolução do banco com Drizzle

Na integração real, uma implantação precisa preservar o catálogo em uso, a autoria das alterações e as referências salvas. Gerar SQL a partir do schema Drizzle, revisar e versionar as migrations no Git e testá-las em banco isolado permite reproduzir o estado do PostgreSQL e coordenar versões da aplicação.

## Consequências

- Separar conexões e permissões da aplicação e das migrations. Manter a [autorização na DAL](0001-supabase-drizzle-e-autorizacao-na-dal.md). Usar restrições e transações para impedir estados inválidos.
- Em mudanças incompatíveis, ampliar o schema, migrar dados, trocar leituras, validar e remover o legado em entrega posterior. Conferir tanto a criação do zero quanto a atualização da versão anterior.
- Isolar desenvolvimento, homologação e produção. Antes da abertura comercial, ensaiar recuperação do banco e tratar separadamente os objetos do Storage quando houver. Ver o [plano de entrega](../roadmap.md).
