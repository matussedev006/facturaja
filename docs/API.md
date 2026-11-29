# FacturaJá API

Referência dos endpoints actualmente montados em `apps/api/src/server.ts`. Os exemplos são ilustrativos: UUIDs e datas são fictícios e listas podem conter mais elementos.

## Convenções

- Prefixo das rotas: `/api`. A única excepção é `GET /health`.
- JSON nos pedidos e respostas; para rotas protegidas enviar `Authorization: Bearer <token>`.
- `role`: `ADMIN`, `MANAGER`, `CASHIER` ou `ATTENDANT`.
- Tipos de negócio: `RETAIL`, `RESTAURANT`, `SERVICES`, `PHARMACY` ou `CREDIT`.
- A API isola os dados pelo tenant associado ao token. `tenantId`, `userId` e `role` não são fornecidos pelo cliente.
- Campos monetários e quantidades guardados como `Prisma.Decimal` são serializados como **strings decimais** no JSON (por exemplo `"125.50"` e `"2.000"`). Nos pedidos, os campos numéricos aceitam valores JSON numéricos ou strings numéricas, conforme o schema Zod.
- Paginação: `page` é inteiro >= 1 (default `1`); `limit` é inteiro entre 1 e 100 (default `20`). Listagens paginadas respondem com `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`.
- Datas nos pedidos devem ser valores reconhecidos por `Date`/`Date.parse`, normalmente ISO 8601.

### Formato de erro

Erros de aplicação têm o formato:

```json
{ "error": "Mensagem em português." }
```

Erros Zod devolvem `400` e incluem os detalhes:

```json
{
  "error": "Dados de entrada inválidos.",
  "details": [
    { "path": "email", "message": "Invalid email" }
  ]
}
```

JSON malformado devolve `400` com `{ "error": "JSON de entrada inválido." }`. Os status comuns são `400` (entrada/regra de negócio), `401` (token ou credenciais inválidos), `403` (papel/tipo de negócio/permissão), `404` (recurso inexistente ou não acessível no tenant), `409` (conflito) e `500` (erro interno). Login e registo podem devolver `429` ao exceder 10 pedidos por IP em 15 minutos.

## Autenticação

### `POST /api/auth/register`

- **Autenticação / papéis / negócio:** pública.
- **Corpo:** `tenantName` (string, obrigatório), `nuit` (string de exactamente 9 dígitos, obrigatório), `phone` (string não vazia, obrigatório), `businessType` (enum de tipos de negócio, obrigatório), `adminName` (string não vazia, obrigatório), `adminEmail` (email, obrigatório), `adminPassword` (string com pelo menos 8 caracteres, obrigatório).
- **Sucesso:** `201`.

```json
{
  "tenant": { "id": "uuid", "name": "Loja Exemplo", "nuit": "123456789", "businessType": "RETAIL", "plan": "BETA_FREE", "planStatus": "ACTIVE" },
  "user": { "id": "uuid", "name": "Admin", "email": "admin@exemplo.co.mz", "role": "ADMIN", "emailVerified": false },
  "message": "Empresa registada com sucesso. Enviámos um código de confirmação de 6 dígitos para o seu e-mail."
}
```

  A resposta não contém a palavra-passe nem o respectivo hash.
- **Erros:** `400` validação; `409` NUIT ou email já registado; `429` limite de pedidos.

### `POST /api/auth/login`

- **Autenticação / papéis / negócio:** pública.
- **Corpo:** `email` (email, obrigatório), `password` (string não vazia, obrigatório).
- **Sucesso:** `200`.

```json
{
  "token": "<jwt>",
  "user": { "id": "uuid", "name": "Admin", "email": "admin@exemplo.co.mz", "role": "ADMIN" },
  "tenant": { "id": "uuid", "name": "Loja Exemplo", "nuit": "123456789", "businessType": "RETAIL" }
}
```

- **Erros:** `400` validação ou conta não verificada; `401` credenciais inválidas/conta inactiva; `429` limite de pedidos.

### `POST /api/auth/verify`

- **Autenticação / papéis / negócio:** pública.
- **Corpo:** `email` (email, obrigatório), `code` (string de exactamente 6 dígitos, obrigatório).
- **Sucesso:** `200`. Na primeira confirmação, devolve sessão pronta para guardar no cliente:

```json
{
  "message": "Conta confirmada com sucesso.",
  "token": "<jwt>",
  "user": { "id": "uuid", "name": "Admin", "email": "admin@exemplo.co.mz", "role": "ADMIN" },
  "tenant": { "id": "uuid", "name": "Loja Exemplo", "nuit": "123456789", "businessType": "RETAIL" }
}
```

- Se a conta já estiver confirmada, devolve `200` apenas `{ "message": "A sua conta já se encontra confirmada. Pode iniciar sessão." }`.
- **Erros:** `400` código inválido ou expirado; `429` limite de pedidos.

### `POST /api/auth/resend-verification`

- **Autenticação / papéis / negócio:** pública.
- **Corpo:** `email` (email, obrigatório).
- **Sucesso:** `200` — novo código válido por 15 minutos.
- **Erros:** `400` e-mail inválido; `429` limite de pedidos; `503` falha temporária ao enviar o e-mail.

### `GET /api/auth/me`

- **Autenticação / papéis / negócio:** qualquer utilizador autenticado.
- **Query/corpo:** nenhum.
- **Sucesso:** `200`.

```json
{
  "user": { "id": "uuid", "name": "Admin", "email": "admin@exemplo.co.mz", "role": "ADMIN" },
  "tenant": { "name": "Loja Exemplo", "nuit": "123456789", "businessType": "RETAIL", "phone": "841234567", "address": null, "plan": "BETA_FREE", "planStatus": "ACTIVE" }
}
```

- **Erros:** `401` token inválido/expirado; `404` utilizador não encontrado.

O papel `SUPERADMIN` é atribuído apenas por um operador com acesso administrativo à base de dados, a uma conta activa e verificada. Os endpoints de gestão de funcionários não permitem atribuir esse papel. O middleware volta a ler o papel da base de dados em cada pedido e impede o `SUPERADMIN` de aceder às rotas operacionais dos tenants.

### `PATCH /api/auth/profile`

- **Autenticação:** qualquer utilizador autenticado.
- **Corpo:** `name` (string não vazia, obrigatório).
- **Sucesso:** `200`, utilizador actualizado sem dados de autenticação.
- **Erros:** `400` validação; `401`; `404` utilizador não encontrado.

### `POST /api/auth/change-password`

- **Autenticação / papéis / negócio:** qualquer utilizador autenticado.
- **Corpo:** `currentPassword` (string não vazia, obrigatório), `newPassword` (string com pelo menos 8 caracteres, obrigatório).
- **Sucesso:** `200` — `{ "message": "Palavra-passe alterada com sucesso." }`.
- **Erros:** `400` validação ou palavra-passe actual incorrecta; `401` token inválido; `404` utilizador não encontrado.

## Utilizadores

Todos os endpoints exigem autenticação.

### `POST /api/users`

- **Papel:** apenas `ADMIN`.
- **Tipo de negócio:** qualquer. `ATTENDANT` só pode ser atribuído a empresas de `RESTAURANT`.
- **Corpo:** `name` (string não vazia), `email` (email), `password` (string >= 8 caracteres), `role` (`MANAGER`, `CASHIER` ou `ATTENDANT`); todos obrigatórios.
- **Sucesso:** `201` — utilizador sem palavra-passe:

```json
{ "id": "uuid", "name": "Caixa", "email": "caixa@exemplo.co.mz", "role": "CASHIER", "isActive": true, "createdAt": "2026-10-13T03:00:00.000Z" }
```

- **Erros:** `400` validação ou cargo incompatível com o negócio; `401`; `403` papel sem permissão; `409` email já utilizado.

### `GET /api/users`

- **Papel:** apenas `ADMIN`. **Tipo de negócio:** qualquer.
- **Query/corpo:** nenhum.
- **Sucesso:** `200`, array de utilizadores sem password, por exemplo:

```json
[{ "id": "uuid", "name": "Caixa", "email": "caixa@exemplo.co.mz", "role": "CASHIER", "isActive": true, "createdAt": "2026-10-13T03:00:00.000Z" }]
```

- **Erros:** `401`, `403`.

### `GET /api/users/operators`

- **Papéis:** `ADMIN`, `MANAGER`. **Query/corpo:** nenhum.
- **Sucesso:** `200`, lista no tenant com `id`, `name`, `email` e `role`, usada para filtrar registos por operador.
- **Erros:** `401`; `403`.

### `PATCH /api/users/:id`

- **Papel:** apenas `ADMIN`. **Tipo de negócio:** qualquer.
- **Parâmetros:** `id` (string não vazia).
- **Corpo:** pelo menos um campo; `name` (string não vazia), `role` (`MANAGER`, `CASHIER`, `ATTENDANT`) e/ou `isActive` (boolean), todos opcionais. `ATTENDANT` só está disponível para restauração.
- **Sucesso:** `200`, utilizador actualizado no formato da listagem.
- **Erros:** `400` validação, tentativa de auto-desactivação/alteração do próprio cargo ou remoção do último ADMIN activo; `401`; `403` papel sem permissão; `404` utilizador não encontrado.

### `PATCH /api/users/:id/password`

- **Papéis:** `ADMIN`. **Tipo de negócio:** qualquer.
- **Parâmetros:** `id` (string não vazia). **Corpo:** `password` (string >= 8 caracteres, obrigatório).
- **Sucesso:** `200` — `{ "message": "Palavra-passe redefinida com sucesso." }`.
- **Erros:** `400` validação; `401`; `403`; `404` utilizador não encontrado.

### `PATCH /api/tenant/profile`

- **Papel:** apenas `ADMIN`; os dados são sempre limitados ao tenant do token.
- **Corpo:** `name` e `phone` (strings não vazias), `address` (string até 500 caracteres ou `null`), todos obrigatórios. Campos não reconhecidos, incluindo `businessType` e `nuit`, são rejeitados.
- **Sucesso:** `200`, empresa actualizada com `id`, `name`, `nuit`, `phone`, `address` e `businessType`.
- **Erros:** `400` validação; `401`; `403`; `404` empresa não encontrada.

## Administração da plataforma

Todas as rotas abaixo exigem autenticação e o papel `SUPERADMIN`. Esse papel só pode ser atribuído através de acesso administrativo à base de dados, nunca por um endpoint da aplicação.

### `GET /api/admin/overview`

- **Sucesso:** `200`, totais globais de empresas activas/suspensas, utilizadores activos em empresas activas, vendas (quantidade e valor total) e feedback não lido.

### `GET /api/admin/companies`

- **Query:** `page` (inteiro >= 1, default 1), `limit` (inteiro 1–100, default 20), `status` (`ACTIVE` ou `SUSPENDED`, opcional).
- **Sucesso:** `200`, lista paginada com nome, NUIT, tipo de negócio, plano, estado e data de registo.

### `PATCH /api/admin/companies/:id/status`

- **Parâmetros:** `id` da empresa. **Corpo:** `status` (`ACTIVE` ou `SUSPENDED`).
- **Sucesso:** `200`, empresa actualizada.
- **Efeito:** a suspensão bloqueia o acesso normal da empresa à API; o `SUPERADMIN` mantém acesso à área da plataforma.
- **Erros:** `400` estado inválido; `401`; `403`; `404` empresa não encontrada.

### `GET /api/admin/feedback`

- **Query:** `page`, `limit` (paginação padrão) e `filter` (`all` ou `unread`, opcional).
- **Sucesso:** `200`, lista paginada com avaliação, categoria, comentário, página, estado de leitura, utilizador e empresa.

### `PATCH /api/admin/feedback/:id/read`

- **Parâmetros:** `id` do feedback.
- **Sucesso:** `200` — `{ "id": "uuid", "isRead": true }`.
- **Erros:** `401`; `403`; `404` feedback não encontrado.

## Feedback

### `POST /api/feedback`

- **Autenticação:** qualquer utilizador activo de uma empresa activa.
- **Corpo:** `rating` (inteiro de 1 a 5), `category` (`SUGGESTION`, `BUG`, `PRAISE`, `OTHER`), `comment` (texto até 2000 caracteres ou `null`) e `pageRoute` (caminho interno iniciado por `/`).
- **Sucesso:** `201`, confirmação com `id`, avaliação, categoria, estado de leitura e data.
- **Erros:** `400` dados inválidos; `401`; `403`; `429` limite de envios.
- `tenantId` e `userId` são sempre obtidos do token; o cliente não pode escolher a empresa nem o utilizador associados ao feedback.

## Caixa

Todos os endpoints exigem autenticação e papel `ADMIN`, `MANAGER` ou `CASHIER`. CASHIER opera e fecha apenas o seu caixa; ADMIN/MANAGER podem operar caixas do tenant.

### `GET /api/cash/status`

- **Tipo de negócio:** qualquer. **Query/corpo:** nenhum.
- **Sucesso:** `200`.

```json
{ "isOpen": true, "register": { "id": "uuid", "tenantId": "uuid", "userId": "uuid", "user": { "id": "uuid", "name": "Caixa", "email": "caixa@exemplo.co.mz" }, "openingBalance": "500.00", "status": "OPEN", "openedAt": "2026-10-13T03:00:00.000Z", "movements": [] } }
```

  Sem caixa aberto, `isOpen` é `false` e `register` é `null`.
- **Erros:** `401`, `403`.

### `GET /api/cash/history`

- **Papel:** apenas `ADMIN`. Os registos são sempre limitados ao tenant do token.
- **Query:** `page` (inteiro >= 1, default 1), `limit` (inteiro 1–100, default 20), `userId` (opcional; filtra quem abriu, fechou ou movimentou o caixa).
- **Sucesso:** `200`, lista paginada com funcionário de abertura (`user`), funcionário de fecho (`closedBy`) e movimentos, cada um com o respectivo `user`.
- **Erros:** `400` query inválida; `401`; `403`.

### `POST /api/cash/open`

- **Tipo de negócio:** qualquer. **Corpo:** `openingBalance` (número/string decimal >= 0, obrigatório).
- **Sucesso:** `201`, registo criado com `user` (operador que abriu o caixa).
- **Erros:** `400` valor inválido; `401`; `403`; `409` já existe caixa aberto para o operador.

### `POST /api/cash/movement`

- **Tipo de negócio:** qualquer. **Corpo:** `cashRegisterId` (string, obrigatório), `type` (`SUPPLY` ou `BLEED`, obrigatório), `amount` (decimal > 0, obrigatório), `reason` (string não vazia, obrigatório).
- **Sucesso:** `201`, movimento criado:

```json
{ "id": "uuid", "cashRegisterId": "uuid", "userId": "uuid", "user": { "id": "uuid", "name": "Caixa", "email": "caixa@exemplo.co.mz" }, "type": "SUPPLY", "amount": "100.00", "reason": "Reforço", "createdAt": "2026-10-13T03:00:00.000Z" }
```

- **Erros:** `400` entrada inválida; `401`; `403` CASHIER não é proprietário; `404` caixa inexistente/fechado.

### `POST /api/cash/close`

- **Tipo de negócio:** qualquer. **Corpo:** `cashRegisterId` (string, obrigatório), `physicalCount` (decimal >= 0, obrigatório).
- **Sucesso:** `200`, caixa fechado com `user` (abertura), `closedBy` (fecho), `closingBalance`, `systemBalance`, `discrepancy`, `status: "CLOSED"`, totais por método `paymentTotals` e totais de pagamentos de clientes `customerPaymentTotals`.

```json
{
  "id": "uuid", "status": "CLOSED", "openingBalance": "500.00",
  "closingBalance": "700.00", "systemBalance": "700.00", "discrepancy": "0.00",
  "paymentTotals": { "CASH": "150.00", "MPESA": "0.00", "EMOLA": "0.00", "POS_CARD": "0.00", "BANK_TRANSFER": "0.00", "CREDIT_ACCOUNT": "0.00" },
  "customerPaymentTotals": { "CASH": "50.00", "MPESA": "0.00", "EMOLA": "0.00", "POS_CARD": "0.00", "BANK_TRANSFER": "0.00", "CREDIT_ACCOUNT": "0.00" }
}
```

- **Erros:** `400` contagem inválida; `401`; `403` CASHIER não é proprietário; `404` caixa não encontrado/fechado.

## Catálogo

Todos os endpoints exigem autenticação; não exigem tipo de negócio específico. Criação/edição e movimentos de stock requerem `ADMIN` ou `MANAGER`; consultas de categorias/produtos estão disponíveis a qualquer papel autenticado.

### `POST /api/catalog/categories`

- **Corpo:** `name` (string não vazia, obrigatório).
- **Sucesso:** `201` — `{ "id": "uuid", "tenantId": "uuid", "name": "Bebidas" }`.
- **Erros:** `400`, `401`, `403`.

### `GET /api/catalog/categories`

- **Query/corpo:** nenhum.
- **Sucesso:** `200`, array com `_count.products`, por exemplo:

```json
[{ "id": "uuid", "tenantId": "uuid", "name": "Bebidas", "_count": { "products": 4 } }]
```

- **Erros:** `401`.

### `PATCH /api/catalog/categories/:id`

- **Papéis:** `ADMIN`, `MANAGER`. **Parâmetros:** `id`. **Corpo:** `name` (string não vazia, obrigatório).
- **Sucesso:** `200` — `{ "id": "uuid", "tenantId": "uuid", "name": "Bebidas" }`.
- **Erros:** `400`, `401`, `403`, `404` categoria não encontrada no tenant.

### `POST /api/catalog/products`

- **Papéis:** `ADMIN`, `MANAGER`. **Corpo:** `categoryId` (string, obrigatório), `name` (string não vazia, obrigatório), `barcode` (string, opcional), `price` (decimal > 0 para produtos vendáveis; para matéria-prima pode ser omitido ou igual a zero), `costPrice` (decimal >= 0, opcional), `stockQty` (decimal >= 0, obrigatório), `minStock` (decimal >= 0, opcional), `isService` (boolean, opcional, default `false`), `purpose` (`RESALE`, `FINISHED` ou `RAW_MATERIAL`, default `RESALE`) e `unit` (`UNIT`, `BOX`, `PACK`, `BAG`, `KG`, `GRAM`, `LITER` ou `METER`, default `UNIT`).
- `FINISHED` e `RAW_MATERIAL` só estão disponíveis para empresas de Retalho. Uma matéria-prima não pode ser vendida directamente; os produtos de revenda não precisam de ficha técnica.
- **Sucesso:** `201`, produto criado, por exemplo:

```json
{ "id": "uuid", "tenantId": "uuid", "categoryId": "uuid", "name": "Água", "barcode": "123", "price": "25.00", "costPrice": "10.00", "stockQty": "5.000", "minStock": "5.000", "purpose": "RESALE", "unit": "UNIT", "isActive": true, "isService": false, "createdAt": "2026-10-13T03:00:00.000Z" }
```

- **Erros:** `400` campos/valores inválidos; `401`; `403`; `404` categoria fora do tenant.

### `GET /api/catalog/products`

- **Query:** `page` (inteiro >= 1, opcional, default 1), `limit` (inteiro 1–100, opcional, default 20), `search` (string não vazia, opcional; procura sem distinguir maiúsculas/minúsculas por nome ou código de barras), `excludePurpose` (finalidade a excluir, opcional; o Ponto de venda usa `RAW_MATERIAL`).
- **Sucesso:** `200`, paginação padrão, produtos activos com `category`, por exemplo:

```json
{ "data": [{ "id": "uuid", "name": "Água", "price": "25.00", "stockQty": "5.000", "purpose": "RESALE", "unit": "UNIT", "isService": false, "category": { "id": "uuid", "name": "Bebidas" } }], "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 } }
```

- **Erros:** `400` query inválida; `401`.

### `PATCH /api/catalog/products/:id`

- **Papéis:** `ADMIN`, `MANAGER`. **Parâmetros:** `id`.
- **Corpo:** pelo menos um campo; `name` (string não vazia), `barcode` (string ou `null`), `price` (decimal >= 0; apenas matéria-prima pode ter preço zero), `costPrice` (decimal >= 0 ou `null`), `minStock` (decimal >= 0 ou `null`), `categoryId` (string), `isActive` (boolean), `isService` (boolean), `purpose` (`RESALE`, `FINISHED` ou `RAW_MATERIAL`) e `unit` (enum de unidades), todos opcionais. `stockQty` não é editável nesta rota. Não é possível alterar a finalidade ou unidade de um produto ligado a uma ficha técnica, nem alterar uma unidade com stock, movimentos ou vendas registados.
- **Sucesso:** `200`, produto actualizado com `category`.
- **Erros:** `400`; `401`; `403`; `404` produto ou categoria não encontrado no tenant.

### `POST /api/catalog/products/:id/stock`

- **Papéis:** `ADMIN`, `MANAGER`. **Parâmetros:** `id`.
- **Corpo:** `type` (`ENTRY`, `EXIT` ou `ADJUSTMENT`, obrigatório), `quantity` (decimal, obrigatório; entrada e saída > 0, ajuste diferente de 0), `reason` (string não vazia, obrigatório). Uma saída reduz stock e não pode deixá-lo negativo. O ajuste é uma diferença assinada: positivo aumenta, negativo reduz.
- **Sucesso:** `201` — movimento:

```json
{ "id": "uuid", "tenantId": "uuid", "productId": "uuid", "userId": "uuid", "type": "ENTRY", "quantity": "5.000", "reason": "Reposição", "createdAt": "2026-10-13T03:00:00.000Z" }
```

- **Erros:** `400` dados inválidos, saída superior ao stock ou ajuste que deixaria stock negativo; `401`; `403`; `404` produto não encontrado no tenant.

### `GET /api/catalog/stock-movements`

- **Papel:** apenas `ADMIN`. Os registos são sempre limitados ao tenant do token.
- **Query:** `page` (inteiro >= 1, default 1), `limit` (inteiro 1–100, default 20), `userId` (opcional; filtra pelo funcionário responsável).
- **Sucesso:** `200`, lista paginada com produto, unidade e operador (`user`) de cada movimento.
- **Erros:** `400` query inválida; `401`; `403`.

## Vendas

### `POST /api/sales`

- **Autenticação / papéis:** token obrigatório; `ADMIN`, `MANAGER`, `CASHIER`. **Tipo de negócio:** qualquer; tenants `PHARMACY` consomem lotes FEFO para produtos físicos.
- **Corpo:** `cashRegisterId` (string, obrigatório), `paymentMethod` (`CASH`, `MPESA`, `EMOLA`, `POS_CARD`, `BANK_TRANSFER`, `CREDIT_ACCOUNT`, obrigatório), `customerId` (string, opcional; obrigatório para `CREDIT_ACCOUNT`), `discount` (decimal >= 0, opcional), `items` (array não vazio, obrigatório) com cada item contendo `productId` (string) e `quantity` (decimal > 0). O preço é lido do catálogo; `unitPrice` não faz parte do contrato.
- Em empresas de Retalho, produtos classificados como `RAW_MATERIAL` não podem ser vendidos directamente.
- **Sucesso:** `201`, venda e itens:

```json
{
  "id": "uuid", "tenantId": "uuid", "cashRegisterId": "uuid", "userId": "uuid",
  "customerId": null, "totalAmount": "50.00", "discount": "0.00", "paymentMethod": "CASH",
  "createdAt": "2026-10-13T03:00:00.000Z",
  "items": [{ "id": "uuid", "saleId": "uuid", "productId": "uuid", "quantity": "2.000", "unitPrice": "25.00", "total": "50.00", "batches": [] }]
}
```

- **Erros:** `400` validação, caixa inválido/fechado, cliente não encontrado, stock/lotes insuficientes, limite de crédito excedido ou desconto maior que subtotal; `401`; `403` desconto por CASHIER; `404` caixa, produto ou cliente não encontrado.

### `GET /api/sales`

- **Papéis:** `ADMIN`, `MANAGER`. **Tipo de negócio:** qualquer.
- **Query:** paginação padrão; `startDate`, `endDate` (datas parseáveis, opcionais), `userId` (string, opcional), `paymentMethod` (enum de métodos de pagamento, opcional), `cashRegisterId` (string, opcional).
- **Sucesso:** `200`, lista paginada com `user`, itens e detalhes resumidos do produto:

```json
{ "data": [{ "id": "uuid", "totalAmount": "50.00", "discount": "0.00", "paymentMethod": "CASH", "user": { "id": "uuid", "name": "Caixa", "email": "caixa@exemplo.co.mz" }, "items": [{ "quantity": "2.000", "unitPrice": "25.00", "total": "50.00", "product": { "id": "uuid", "name": "Água", "barcode": "123" } }] }], "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 } }
```

- **Erros:** `400` query inválida; `401`; `403`.

## Clientes

Todos os endpoints exigem autenticação e aceitam `ADMIN`, `MANAGER` ou `CASHIER`. Qualquer tipo de negócio.

### `POST /api/customers`

- **Corpo:** `name` (string não vazia, obrigatório), `phone` (string, opcional), `email` (email, opcional), `nuit` (string de 9 dígitos, opcional).
- **Sucesso:** `201`, cliente:

```json
{ "id": "uuid", "tenantId": "uuid", "name": "Cliente", "nuit": "123456789", "phone": "841234567", "email": "cliente@exemplo.co.mz", "creditLimit": "0.00", "balance": "0.00", "createdAt": "2026-10-13T03:00:00.000Z" }
```

- **Erros:** `400` validação; `401`; `403`.

### `GET /api/customers`

- **Query:** paginação padrão; `search` (string não vazia, opcional; pesquisa insensitive por nome, NUIT ou telefone).
- **Sucesso:** `200`, paginação padrão, cada elemento é um cliente no formato da criação.
- **Erros:** `400`; `401`; `403`.

### `PATCH /api/customers/:id`

- **Parâmetros:** `id`. **Corpo:** pelo menos um campo; `name` (string não vazia), `phone` (string ou `null`), `nuit` (9 dígitos ou `null`) e/ou `creditLimit` (decimal >= 0), opcionais.
- **Sucesso:** `200`, cliente actualizado no formato da criação.
- **Erros:** `400`; `401`; `403`; `404` cliente não encontrado no tenant.

### `POST /api/customers/:id/payments`

- **Parâmetros:** `id` (cliente). **Corpo:** `amount` (decimal > 0, obrigatório), `paymentMethod` (`CASH`, `MPESA`, `EMOLA`, `POS_CARD` ou `BANK_TRANSFER`, obrigatório), `cashRegisterId` (string, obrigatório).
- **Sucesso:** `201` — pagamento:

```json
{ "id": "uuid", "tenantId": "uuid", "customerId": "uuid", "cashRegisterId": "uuid", "userId": "uuid", "amount": "50.00", "paymentMethod": "CASH", "createdAt": "2026-10-13T03:00:00.000Z" }
```

- **Erros:** `400` montante inválido ou acima do saldo devedor; `401`; `403` caixa pertence a outro operador; `404` cliente ou caixa aberto não encontrado.

## Restaurante

Todos os endpoints exigem autenticação e tipo de negócio `RESTAURANT`.

### `POST /api/restaurant/tables`

- **Papéis:** `ADMIN`, `MANAGER`. **Corpo:** `number` (inteiro positivo, obrigatório), `name` (string, opcional).
- **Sucesso:** `201` — `{ "id": "uuid", "tenantId": "uuid", "number": 1, "name": "Mesa 1", "status": "FREE", "createdAt": "2026-10-13T03:00:00.000Z" }`.
- **Erros:** `400`; `401`; `403`; `409` número de mesa já registado.

### `GET /api/restaurant/tables`

- **Papéis:** qualquer papel autenticado. **Query/corpo:** nenhum.
- **Sucesso:** `200`, array de mesas, no formato da criação.
- **Erros:** `401`; `403` tipo de negócio incorrecto.

### `PATCH /api/restaurant/tables/:tableId/status`

- **Papéis:** `ADMIN`, `MANAGER`, `ATTENDANT`. **Parâmetros:** `tableId`. **Corpo:** `status` (`FREE`, `OCCUPIED`, `BILL_REQUESTED`, obrigatório).
- **Sucesso:** `200`, mesa actualizada.
- **Erros:** `400`; `401`; `403`; `404` mesa não encontrada.

### `POST /api/restaurant/tables/:tableId/orders`

- **Papéis:** `ADMIN`, `MANAGER`, `ATTENDANT`. **Parâmetros:** `tableId`. **Corpo:** `productId` (string, obrigatório), `quantity` (decimal > 0, obrigatório).
- **Sucesso:** `201`, item da comanda com produto:

```json
{ "id": "uuid", "tenantId": "uuid", "tableId": "uuid", "productId": "uuid", "quantity": "2.000", "unitPrice": "25.00", "totalPrice": "50.00", "status": "PENDING", "saleId": null, "product": { "id": "uuid", "name": "Água", "price": "25.00" } }
```

- **Erros:** `400`; `401`; `403`; `404` mesa ou produto não encontrado.

### `GET /api/restaurant/tables/:tableId/orders`

- **Papéis:** qualquer papel autenticado. **Parâmetros:** `tableId`. **Query/corpo:** nenhum.
- **Sucesso:** `200`.

```json
{ "table": { "id": "uuid", "number": 1, "status": "OCCUPIED" }, "items": [{ "id": "uuid", "quantity": "2.000", "unitPrice": "25.00", "totalPrice": "50.00", "status": "PENDING", "product": { "id": "uuid", "name": "Água" } }], "total": "50.00" }
```

- **Erros:** `401`; `403`; `404` mesa não encontrada.

### `POST /api/restaurant/tables/:tableId/checkout`

- **Papéis:** `ADMIN`, `MANAGER`, `CASHIER`. **Parâmetros:** `tableId`. **Corpo:** `cashRegisterId` (string, obrigatório), `paymentMethod` (enum de métodos de pagamento, obrigatório).
- **Sucesso:** `201`, venda com itens emitida; os itens da comanda ficam `PAID` e ligados à venda.
- **Erros:** `400` pagamento/conta inválidos, caixa não aberto; `401`; `403` tipo de negócio ou propriedade do caixa; `404` mesa/caixa; `409` conta já fechada em checkout concorrente.

## Fichas técnicas

Todos os endpoints exigem autenticação e papel `ADMIN` ou `MANAGER`, e estão disponíveis apenas para empresas de Retalho. A ficha técnica associa insumos (`RAW_MATERIAL`) a um produto final (`FINISHED`); produtos de revenda (`RESALE`) não precisam de ficha técnica.

### `POST /api/recipes`

- **Corpo:** `productId` (string, obrigatório; deve identificar um produto final), `ingredients` (array não vazio, obrigatório) de `{ "rawMaterialId": string, "quantity": decimal > 0 }` com produtos classificados como matéria-prima.
- **Sucesso:** `201` — `{ "message": "Ficha Técnica configurada com sucesso.", "result": { "count": 2 } }`.
- **Erros:** `400` dados/quantidades/finalidade inválidos; `401`; `403` tipo de negócio; `404` produto ou matéria-prima não disponível no tenant.

### `GET /api/recipes/:productId`

- **Parâmetros:** `productId`. **Query/corpo:** nenhum.
- **Sucesso:** `200`, array de ingredientes, por exemplo:

```json
[{ "id": "uuid", "productId": "uuid", "rawMaterialId": "uuid", "quantity": "0.250", "product": { "name": "Produto composto" } }]
```

- **Erros:** `401`; `403`. Produto sem ficha técnica devolve `[]`.

## Empréstimos

Todos os endpoints exigem autenticação, tipo de negócio `CREDIT` e papel `ADMIN` ou `MANAGER`.

### `POST /api/loans`

- **Corpo:** `customerId` (string, obrigatório), `principal` (decimal > 0), `interestRate` (decimal >= 0), `collateral` (string, opcional), `dueDate` (data, obrigatório).
- **Sucesso:** `201`, empréstimo criado com `customer`, incluindo `principal`, `interestRate`, `totalAmount`, `status: "PENDING"` e `dueDate`.
- **Erros:** `400`; `401`; `403`; `404` cliente não encontrado.

### `GET /api/loans`

- **Query:** paginação padrão; `status` (`PENDING`, `ACTIVE`, `PAID`, `DEFAULTED`, opcional).
- **Sucesso:** `200`, paginação padrão, empréstimos com `customer`.
- **Erros:** `400`; `401`; `403` papel ou tipo de negócio.

### `PATCH /api/loans/:id/status`

- **Parâmetros:** `id`. **Corpo:** `status` (`PENDING`, `ACTIVE`, `PAID`, `DEFAULTED`, obrigatório).
- **Sucesso:** `200`, empréstimo actualizado com `customer`.
- **Erros:** `400`; `401`; `403`; `404` empréstimo não encontrado.

### `GET /api/loans/alerts`

- **Query:** `days` (número inteiro entre 0 e 3650, opcional; default 7).
- **Sucesso:** `200` — `{ "thresholdDays": 7, "count": 1, "alerts": [{ "id": "uuid", "principal": "1000.00", "totalAmount": "1100.00", "status": "ACTIVE", "dueDate": "2026-10-20T00:00:00.000Z", "customer": { "id": "uuid", "name": "Cliente" } }] }`.
- **Erros:** `400`; `401`; `403`.

## Farmácia

Todos os endpoints exigem autenticação, tipo de negócio `PHARMACY` e papel `ADMIN`, `MANAGER` ou `CASHIER`.

### `POST /api/pharmacy/batches`

- **Corpo:** `productId` (string, obrigatório), `batchNumber` (string não vazia, obrigatório), `quantity` (decimal > 0, obrigatório), `expiryDate` (data, obrigatório).
- **Sucesso:** `201`, lote criado com produto; a quantidade aumenta também o stock agregado do produto.
- **Erros:** `400`; `401`; `403`; `404` produto não encontrado no tenant.

### `GET /api/pharmacy/expiring-alerts`

- **Query:** `days` (inteiro entre 0 e 3650, opcional; default 30).
- **Sucesso:** `200` — `{ "thresholdDays": 30, "count": 1, "batches": [{ "id": "uuid", "productId": "uuid", "batchNumber": "L-001", "quantity": "5.000", "expiryDate": "2026-10-25T00:00:00.000Z", "product": { "id": "uuid", "name": "Medicamento" } }] }`.
- **Erros:** `400`; `401`; `403` papel ou tipo de negócio.

## Ordens de serviço

Todos os endpoints exigem autenticação, tipo de negócio `SERVICES` e papel `ADMIN`, `MANAGER` ou `CASHIER`.

### `POST /api/service-orders`

- **Corpo:** `customerId` (string, obrigatório), `title` (string não vazia, obrigatório), `description` (string, opcional), `totalAmount` (decimal >= 0, obrigatório), `depositAmount` (decimal >= 0, opcional; default 0), `deliveryDate` (data, opcional).
- **Sucesso:** `201`, ordem com `customer`, `user`, `status: "PENDING"`, valores monetários decimais como strings.
- **Erros:** `400`; `401`; `403`; `404` cliente não encontrado.

### `GET /api/service-orders`

- **Query:** paginação padrão; `status` (`PENDING`, `IN_PROGRESS`, `READY`, `DELIVERED`, `CANCELLED`, opcional).
- **Sucesso:** `200`, paginação padrão; cada ordem inclui `customer` e `user`.
- **Erros:** `400`; `401`; `403`.

### `PATCH /api/service-orders/:id/status`

- **Parâmetros:** `id`. **Corpo:** `status` (`PENDING`, `IN_PROGRESS`, `READY`, `DELIVERED`, `CANCELLED`, obrigatório).
- **Sucesso:** `200`, ordem actualizada com `customer`.
- **Erros:** `400`; `401`; `403`; `404` ordem não encontrada.

## Dashboard

### `GET /api/dashboard/summary`

- **Autenticação / papéis:** token obrigatório; `ADMIN` ou `MANAGER`. **Tipo de negócio:** qualquer.
- **Query/corpo:** nenhum.
- **Sucesso:** `200`.

```json
{
  "sales": { "todayTotal": "1250.00", "todayCount": 8 },
  "stock": { "criticalCount": 2, "criticalItems": [{ "id": "uuid", "name": "Água", "currentStock": "1.000", "minStock": "5.000" }] },
  "serviceOrders": { "activeCount": 3 },
  "loans": { "activeCount": 1, "totalCapitalToRecover": "1100.00" },
  "restaurant": { "openTableCount": 0 }
}
```

- **Erros:** `401`; `403`.

### `GET /api/dashboard/sales-trend`

- **Autenticação / papéis:** token obrigatório; `ADMIN` ou `MANAGER`. **Tipo de negócio:** qualquer.
- **Query:** `days` (inteiro entre 1 e 90, opcional; default 14).
- **Sucesso:** `200`, com uma entrada por dia, incluindo dias sem vendas (total e contagem iguais a zero).

```json
{
  "days": 2,
  "data": [
    { "date": "2026-10-01", "total": "1250.00", "count": 8 },
    { "date": "2026-10-02", "total": "0", "count": 0 }
  ]
}
```

- **Erros:** `400` valor de `days` inválido; `401`; `403`.

## Saúde

### `GET /health`

- **Autenticação / papéis / negócio:** pública.
- **Query/corpo:** nenhum.
- **Sucesso:** `200` — `{ "status": "OK", "system": "FacturaJá API Operational" }`.
- **Erros:** nenhum erro de domínio documentado.
