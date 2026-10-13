# FacturaJá

Sistema multiempresa de gestão comercial para pequenas e médias empresas.

## Pré-requisitos

- Node.js 20 ou superior e npm.
- PostgreSQL acessível localmente ou num servidor.
- Uma base de dados PostgreSQL vazia e credenciais com permissão para criar tabelas.

## Instalação

1. Clone o repositório e, na pasta raiz, instale as dependências:

   ```powershell
   npm install
   npm install --prefix apps/web
   ```

2. Crie `apps/api/.env` a partir de `apps/api/.env.example` e configure:

   - `DATABASE_URL` com a ligação PostgreSQL, por exemplo `postgresql://utilizador:palavra-passe@localhost:5432/facturaja?schema=public`.
   - `JWT_SECRET` com um segredo aleatório longo.
   - `PORT=3000`.
   - `CORS_ORIGIN=http://localhost:5173`.

3. Crie `apps/web/.env` a partir de `apps/web/.env.example`. Para mostrar os atalhos das contas de demonstração no ecrã de entrada, mantenha `VITE_SHOW_DEMO=true`.

4. Gere o cliente Prisma e aplique as migrações:

   ```powershell
   npm run prisma:generate
   npm run prisma:migrate -- --name init
   ```

   Se o projecto já tiver migrações aplicáveis, o Prisma irá aplicá-las e poderá indicar que não é necessário criar uma nova migração.

## Executar

Abra dois terminais na raiz do repositório:

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

O frontend fica disponível em `http://localhost:5173` e a API em `http://localhost:3000`.

## Dados de demonstração

Crie os dados de demonstração com:

```powershell
npm run db:seed
```

O seed cria cinco empresas de demonstração. As contas partilham a palavra-passe `Demo@2026`:

| Empresa | Papel | E-mail |
|---|---|---|
| Retalho | ADMIN | `admin.retalho@demo.facturaja.test` |
| Retalho | CASHIER | `cashier.retalho@demo.facturaja.test` |
| Restaurante | ADMIN | `admin.restaurante@demo.facturaja.test` |
| Restaurante | MANAGER | `manager.restaurante@demo.facturaja.test` |
| Restaurante | CASHIER | `cashier.restaurante@demo.facturaja.test` |
| Restaurante | ATTENDANT | `attendant.restaurante@demo.facturaja.test` |
| Serviços | ADMIN | `admin.servicos@demo.facturaja.test` |
| Serviços | CASHIER | `cashier.servicos@demo.facturaja.test` |
| Farmácia | ADMIN | `admin.farmacia@demo.facturaja.test` |
| Farmácia | CASHIER | `cashier.farmacia@demo.facturaja.test` |
| Microcrédito | ADMIN | `admin.microcredito@demo.facturaja.test` |
| Microcrédito | CASHIER | `cashier.microcredito@demo.facturaja.test` |

Para recriar as empresas e os dados de demonstração:

```powershell
npm run db:seed -- --reset
```

**Atenção:** `--reset` apaga e volta a criar as empresas de demonstração identificadas pelo seed, incluindo quaisquer alterações feitas aos seus dados. Não é um reset global da base de dados.

Uma empresa criada pelo formulário de registo começa sem dados de demonstração.

## Verificação

Compile o frontend e verifique os tipos da API com:

```powershell
npm run build
```
