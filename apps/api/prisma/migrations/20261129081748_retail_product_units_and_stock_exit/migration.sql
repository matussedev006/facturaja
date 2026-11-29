-- CreateEnum
CREATE TYPE "ProductPurpose" AS ENUM ('RESALE', 'FINISHED', 'RAW_MATERIAL');

-- CreateEnum
CREATE TYPE "ProductUnit" AS ENUM ('UNIT', 'BOX', 'PACK', 'BAG', 'KG', 'GRAM', 'LITER', 'METER');

-- AlterEnum
ALTER TYPE "StockMovementType" ADD VALUE 'EXIT';

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "purpose" "ProductPurpose" NOT NULL DEFAULT 'RESALE',
ADD COLUMN     "unit" "ProductUnit" NOT NULL DEFAULT 'UNIT';
