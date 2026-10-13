# Contas de demonstração

Todas as contas usam a palavra-passe **`Demo@2026`**. Os dados são fictícios e destinados a desenvolvimento/demonstração.

| Empresa | Tipo de negócio | Papel | Email |
|---|---|---|---|
| Padaria Sol Nascente | RETAIL | ADMIN | `admin.retalho@demo.facturaja.test` |
| Padaria Sol Nascente | RETAIL | CASHIER | `cashier.retalho@demo.facturaja.test` |
| Marisqueira do Índico | RESTAURANT | ADMIN | `admin.restaurante@demo.facturaja.test` |
| Marisqueira do Índico | RESTAURANT | CASHIER | `cashier.restaurante@demo.facturaja.test` |
| Marisqueira do Índico | RESTAURANT | MANAGER | `manager.restaurante@demo.facturaja.test` |
| Marisqueira do Índico | RESTAURANT | ATTENDANT | `attendant.restaurante@demo.facturaja.test` |
| Gráfica Rápida Maputo | SERVICES | ADMIN | `admin.servicos@demo.facturaja.test` |
| Gráfica Rápida Maputo | SERVICES | CASHIER | `cashier.servicos@demo.facturaja.test` |
| Farmácia Saúde Central | PHARMACY | ADMIN | `admin.farmacia@demo.facturaja.test` |
| Farmácia Saúde Central | PHARMACY | CASHIER | `cashier.farmacia@demo.facturaja.test` |
| MicroCrédito Progresso | CREDIT | ADMIN | `admin.microcredito@demo.facturaja.test` |
| MicroCrédito Progresso | CREDIT | CASHIER | `cashier.microcredito@demo.facturaja.test` |

## Executar o seed

A partir da raiz do repositório:

```powershell
npm run db:seed
```

O script carrega `apps/api/.env`. Sem argumentos, empresas demo já existentes (identificadas pelos NUIT `400000001` a `400000005`) são ignoradas. Para recriar apenas essas cinco empresas e os respectivos dados de demonstração:

```powershell
npm run db:seed -- --reset
```

`--reset` é restrito aos cinco NUIT acima; não remove nem altera empresas com outros NUIT.

## Dados incluídos

O seed cria utilizadores, clientes, catálogo e histórico de vendas/caixa para cada empresa. Inclui fichas técnicas e stock crítico para a padaria, mesas e comandas activas para o restaurante, ordens de serviço para a gráfica, lotes com diferentes validades e rastreio de vendas para a farmácia, e empréstimos em vários estados para a empresa de microcrédito. Os caixas do operador demo ficam fechados nos dias anteriores e abertos no dia actual.
