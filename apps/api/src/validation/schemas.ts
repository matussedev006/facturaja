import { z } from 'zod';

const numericValue = z.preprocess(
  (value) => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value.trim()) return Number(value);
    return value;
  },
  z.number().finite()
);
const positiveAmount = numericValue.refine((value) => value > 0);
const nonNegativeAmount = numericValue.refine((value) => value >= 0);
const positiveQuantity = numericValue.refine((value) => value > 0);
const nonNegativeQuantity = numericValue.refine((value) => value >= 0);
const requiredText = z.string().trim().min(1);
const optionalText = z.string().trim().optional();

export const businessTypes = ['RETAIL', 'RESTAURANT', 'SERVICES', 'PHARMACY', 'CREDIT'] as const;
export const paymentMethods = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT'] as const;
export const tableStatuses = ['FREE', 'OCCUPIED', 'BILL_REQUESTED'] as const;
export const loanStatuses = ['PENDING', 'ACTIVE', 'PAID', 'DEFAULTED'] as const;
export const serviceOrderStatuses = ['PENDING', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED'] as const;
const optionalDate = z.string().refine((value) => !Number.isNaN(Date.parse(value))).optional();

export const registerTenantSchema = z.object({
  tenantName: requiredText,
  nuit: requiredText,
  phone: requiredText,
  businessType: z.enum(businessTypes),
  adminName: requiredText,
  adminEmail: z.string().trim().email(),
  adminPassword: z.string().min(8),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const openCashSchema = z.object({
  openingBalance: nonNegativeAmount,
});

export const cashMovementSchema = z.object({
  cashRegisterId: requiredText,
  type: z.enum(['SUPPLY', 'BLEED']),
  amount: positiveAmount,
  reason: requiredText,
});

export const closeCashSchema = z.object({
  cashRegisterId: requiredText,
  physicalCount: nonNegativeAmount,
});

export const saleSchema = z.object({
  cashRegisterId: requiredText,
  paymentMethod: z.enum(paymentMethods),
  items: z.array(z.object({
    productId: requiredText,
    quantity: positiveQuantity,
    unitPrice: nonNegativeAmount.optional(),
  })).min(1),
});

export const categorySchema = z.object({
  name: requiredText,
});

export const productSchema = z.object({
  categoryId: requiredText,
  name: requiredText,
  barcode: optionalText,
  price: positiveAmount,
  costPrice: nonNegativeAmount.optional(),
  stockQty: nonNegativeQuantity,
  minStock: nonNegativeQuantity.optional(),
});

export const restaurantTableSchema = z.object({
  number: z.coerce.number().int().positive(),
  name: optionalText,
});

export const tableStatusSchema = z.object({
  status: z.enum(tableStatuses),
});

export const restaurantOrderSchema = z.object({
  productId: requiredText,
  quantity: positiveQuantity,
});

export const checkoutSchema = z.object({
  cashRegisterId: requiredText,
  paymentMethod: z.enum(paymentMethods),
});

export const customerSchema = z.object({
  name: requiredText,
  phone: optionalText,
  email: z.string().trim().email().optional(),
  nuit: optionalText,
});

export const loanSchema = z.object({
  customerId: requiredText,
  principal: positiveAmount,
  interestRate: nonNegativeAmount,
  collateral: optionalText,
  dueDate: z.coerce.date(),
});

export const loanStatusSchema = z.object({
  status: z.enum(loanStatuses),
});

export const pharmacyBatchSchema = z.object({
  productId: requiredText,
  batchNumber: requiredText,
  quantity: positiveQuantity,
  expiryDate: z.coerce.date(),
});

export const serviceOrderSchema = z.object({
  customerId: requiredText,
  title: requiredText,
  description: optionalText,
  totalAmount: nonNegativeAmount,
  depositAmount: nonNegativeAmount.optional(),
  deliveryDate: z.coerce.date().optional(),
});

export const serviceOrderStatusSchema = z.object({
  status: z.enum(serviceOrderStatuses),
});

const recipeIngredientSchema = z.object({
  rawMaterialId: requiredText,
  quantity: positiveQuantity,
});

export const recipeSchema = z.object({
  productId: requiredText,
  ingredients: z.array(recipeIngredientSchema).min(1),
});

export const saleQuerySchema = z.object({
  startDate: optionalDate,
  endDate: optionalDate,
  userId: z.string().min(1).optional(),
  paymentMethod: z.enum(paymentMethods).optional(),
  cashRegisterId: z.string().min(1).optional(),
});

export const loanQuerySchema = z.object({
  status: z.enum(loanStatuses).optional(),
});

export const serviceOrderQuerySchema = z.object({
  status: z.enum(serviceOrderStatuses).optional(),
});

export const thresholdQuerySchema = z.object({
  days: numericValue.refine(
    (value) => Number.isInteger(value) && value >= 0 && value <= 3650
  ).optional(),
});
