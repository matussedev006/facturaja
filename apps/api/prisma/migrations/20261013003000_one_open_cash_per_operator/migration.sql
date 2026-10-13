CREATE UNIQUE INDEX "cash_registers_tenant_id_user_id_open_key"
ON "cash_registers" ("tenant_id", "user_id")
WHERE "status" = 'OPEN';
