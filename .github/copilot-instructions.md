# FacturaJá: instruções permanentes

## Projecto
Sistema multi-tenant de gestão comercial para PMEs em Moçambique (Retalho/Produção, Restauração, Serviços, Farmácia, Microcrédito). Monorepo npm; por agora só existe o backend em `apps/api`.

## Stack
Node.js + TypeScript 6 (strict), Express 5, Prisma 7 (client de `@prisma/client` com driver adapter `@prisma/adapter-pg`), PostgreSQL, Zod 4, jsonwebtoken + bcryptjs, tsx. Windows + PowerShell.

## Estrutura (apps/api)
- `prisma/schema.prisma` e `prisma.config.ts`. Os comandos `prisma` correm a partir de `apps/api`.
- `src/config`, `src/errors/app-error.ts`, `src/middlewares` (auth, validate, error), `src/validation/schemas.ts` (Zod), `src/modules/*.routes.ts`, `src/controllers`, `src/services`.
- Padrão: Route (validação Zod + RBAC) -> Controller (fino) -> Service (regras de negócio + Prisma).
- Papéis: ADMIN, MANAGER, CASHIER, ATTENDANT. Tipos de negócio: RETAIL, RESTAURANT, SERVICES, PHARMACY, CREDIT.

## Regras obrigatórias
1. Multi-tenancy: toda a query Prisma filtra por `tenantId`. `tenantId`, `userId` e `role` vêm SEMPRE do token (`req.user`), nunca do body. Um ID vindo do cliente só é válido com `findFirst({ where: { id, tenantId } })`.
2. Erros: usar as classes de `errors/app-error.ts` (criar `ForbiddenError` 403 se não existir). Nunca `throw new Error` solto nem expor mensagens internas. Mensagens ao utilizador em português.
3. Validação: todo body/query/params validado com Zod nas rotas (`validateBody`/`validateQuery`; criar `validateParams` se for preciso).
4. Dinheiro e quantidades: usar `Prisma.Decimal`. Proibido somar ou multiplicar valores monetários ou de stock com `Number`/float.
5. Concorrência: várias escritas => `prisma.$transaction`. Stock e saldos alterados com `updateMany` condicional (`where ... gte`) verificando `count`; nunca ler e depois escrever.
6. Documentos emitidos (vendas, movimentos de caixa, comandas pagas) nunca se apagam; usam-se estados.
7. Migrações: `npx prisma migrate dev --name <nome>` a partir de `apps/api`. NUNCA correr `migrate reset`, `db push --force-reset`, `DROP` nem apagar dados. Se houver conflito de migração, parar e reportar.
8. Não instalar dependências além das indicadas na tarefa. Não alterar ficheiros fora do âmbito. Não fazer commit.
9. Manter o estilo existente (imports sem extensão, nomes, pastas).
10. No fim de cada tarefa: correr `npx tsc --noEmit -p apps/api/tsconfig.json` e `npx prisma validate` (em apps/api), corrigir erros e responder com: (a) ficheiros alterados, (b) suposições feitas, (c) checklist de validação manual para Thunder Client (pedido, corpo, resposta esperada, incluindo casos de erro e de isolamento entre empresas).
Se algo for ambíguo, escolhe a opção mais simples coerente com estas regras e regista-a nas suposições; não pares para perguntar.
## Frontend (apps/web)
Stack: React + Vite + TypeScript strict, Tailwind CSS v4 (@tailwindcss/vite), react-router-dom, @tanstack/react-query, zustand, lucide-react, recharts, @fontsource-variable/inter, clsx. Proibido instalar outras bibliotecas de UI ou dependências sem pedido explícito.
Fonte da verdade da API: docs/API.md. Valores monetários e quantidades chegam como strings decimais: converter só para apresentação (Intl.NumberFormat 'pt-MZ', moeda MZN, sufixo "MT"). Idioma: português de Moçambique, tratamento formal, datas dd/mm/aaaa.
Estrutura: src/lib (api.ts, format.ts, demo-accounts.ts), src/store (auth), src/components/ui (Button, Input, Select, Card, Table, Badge, Modal, EmptyState, PageHeader, Skeleton, Toast), src/components/layout, src/pages/<modulo>, src/features/<modulo>/api.ts (hooks react-query).
Cliente HTTP: fetch wrapper em src/lib/api.ts com base '/api', Authorization Bearer, em 401 limpa a sessão e vai para /entrar; erros `{ error }` mostrados em português (toast ou inline).
Sessão em zustand com persist (localStorage). Todo ecrã tem estados de loading (skeleton), vazio (EmptyState com texto útil) e erro (mensagem + "Tentar novamente").
Validar tarefas de frontend com `npm run build` em apps/web (tsc + vite) e entregar checklist de teste no browser. As regras 1 a 9 do backend continuam a valer quando se toca em apps/api.

## Design (obrigatório; aspecto corporativo sóbrio, referência ERPNext e Invoice Ninja)
- Tokens em CSS variables (@theme em index.css): fundo #F6F7F9, superfície #FFFFFF, borda #E4E7EC, texto #1D2939, texto secundário #667085, primária #1E4E8C (hover #173F73), sucesso #067647 sobre #ECFDF3, aviso #B54708 sobre #FFFAEB, erro #B42318 sobre #FEF3F2. Nenhuma outra cor. Sem gradientes, sem sombras fortes (borda de 1px; shadow-sm só se necessário), sem animações decorativas.
- Tipografia: Inter, base 14px, título de página 20px/600, sem texto em maiúsculas (excepto cabeçalhos de tabela pequenos). Raio 6px.
- Ícones lucide de 16px apenas na navegação lateral e em acções onde acrescentam clareza. Proibido: emojis, ilustrações, ícones decorativos em cartões, ícones coloridos, texto de marketing exagerado.
- Layout da app: sidebar fixa à esquerda (240px, fundo branco, borda direita), topo com nome da empresa, utilizador e "Sair"; conteúdo com largura máxima de 1280px. Tabelas densas (linhas de 40px), cabeçalho cinzento claro, números alinhados à direita, badges de estado com fundo suave. Formulários com label por cima, inputs de 36px, erro por baixo do campo, um só botão primário por vista.
- Utilizável a 1280px e em tablet (sidebar colapsável). O POS é optimizado para desktop.