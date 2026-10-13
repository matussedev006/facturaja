-- CreateTable
CREATE TABLE "sale_item_batches" (
    "sale_item_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "sale_item_batches_pkey" PRIMARY KEY ("sale_item_id", "batch_id")
);

-- CreateIndex
CREATE INDEX "sale_item_batches_batch_id_idx" ON "sale_item_batches"("batch_id");

-- AddForeignKey
ALTER TABLE "sale_item_batches" ADD CONSTRAINT "sale_item_batches_sale_item_id_fkey" FOREIGN KEY ("sale_item_id") REFERENCES "sale_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_item_batches" ADD CONSTRAINT "sale_item_batches_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "pharmacy_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
