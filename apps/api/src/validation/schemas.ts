import { z } from 'zod';

const numericValue = z.preprocess(
  (value) => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value.trim()) return Number(value);
    return value;
  },
  z.number({ error: 'Indique um valor numérico válido.' }).finite({ message: 'Indique um valor numérico válido.' })
);
const positiveAmount = numericValue.refine((value) => value > 0, { message: 'O valor deve ser superior a zero.' });
const nonNegativeAmount = numericValue.refine((value) => value >= 0, { message: 'O valor não pode ser negativo.' });
const positiveQuantity = numericValue.refine((value) => value > 0, { message: 'A quantidade deve ser superior a zero.' });
const nonNegativeQuantity = numericValue.refine((value) => value >= 0, { message: 'A quantidade não pode ser negativa.' });
const requiredText = z.string({ error: 'Indique um texto válido.' }).trim().min(1, { message: 'Este campo é obrigatório.' });
const optionalText = z.string({ error: 'Indique um texto válido.' }).trim().optional();
const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const businessTypes = ['RETAIL', 'RESTAURANT', 'SERVICES', 'PHARMACY', 'CREDIT'] as const;
export const paymentMethods = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT'] as const;
export const productPurposes = ['RESALE', 'FINISHED', 'RAW_MATERIAL'] as const;
export const productUnits = ['UNIT', 'BOX', 'PACK', 'BAG', 'KG', 'GRAM', 'LITER', 'METER'] as const;
export const tableStatuses = ['FREE', 'OCCUPIED', 'BILL_REQUESTED'] as const;
export const loanStatuses = ['PENDING', 'ACTIVE', 'PAID', 'DEFAULTED'] as const;
export const serviceOrderStatuses = ['PENDING', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED'] as const;
const optionalDate = z.string().refine((value) => !Number.isNaN(Date.parse(value))).optional();

export const registerTenantSchema = z.object({
  tenantName: requiredText,
  nuit: z.string().regex(/^\d{9}$/, 'O NUIT deve conter exactamente 9 dígitos.'),
  phone: requiredText,
  businessType: z.enum(businessTypes, { error: 'Seleccione um tipo de negócio válido.' }),
  adminName: requiredText,
  adminEmail: z.string().trim().email(),
  adminPassword: z.string().min(8),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const verifyAccountSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().regex(/^\d{6}$/, 'O código de confirmação deve conter exactamente 6 dígitos.'),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().email(),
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
  customerId: requiredText.optional(),
  discount: nonNegativeAmount.optional(),
  items: z.array(z.object({
    productId: requiredText,
    quantity: positiveQuantity,
  })).min(1),
}).superRefine((sale, context) => {
  if (sale.paymentMethod === 'CREDIT_ACCOUNT' && !sale.customerId) {
    context.addIssue({
      code: 'custom',
      path: ['customerId'],
      message: 'O cliente é obrigatório para vendas a crédito.',
    });
  }
});

export const categorySchema = z.object({
  name: requiredText,
});

export const productSchema = z.object({
  categoryId: requiredText,
  name: requiredText,
  barcode: optionalText,
  price: nonNegativeAmount.default(0),
  costPrice: nonNegativeAmount.optional(),
  stockQty: nonNegativeQuantity,
  minStock: nonNegativeQuantity.optional(),
  isService: z.boolean().default(false),
  purpose: z.enum(productPurposes, { error: 'Seleccione uma finalidade de produto válida.' }).default('RESALE'),
  unit: z.enum(productUnits, { error: 'Seleccione uma unidade de medida válida.' }).default('UNIT'),
}).superRefine((product, context) => {
  if (product.purpose !== 'RAW_MATERIAL' && product.price <= 0) {
    context.addIssue({ code: 'custom', path: ['price'], message: 'O preço de venda deve ser superior a zero.' });
  }
  if (product.isService && product.purpose !== 'RESALE') {
    context.addIssue({ code: 'custom', path: ['purpose'], message: 'Um serviço não pode ser classificado como produto físico.' });
  }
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
  nuit: z.string().regex(/^\d{9}$/, 'O NUIT deve conter exactamente 9 dígitos.').optional(),
});

export const customerUpdateSchema = z.object({
  name: requiredText.optional(),
  phone: optionalText.nullable(),
  nuit: z.string().regex(/^\d{9}$/, 'O NUIT deve conter exactamente 9 dígitos.').nullable().optional(),
  creditLimit: nonNegativeAmount.optional(),
}).refine((data) => Object.keys(data).length > 0);

export const productUpdateSchema = z.object({
  name: requiredText.optional(),
  barcode: z.string().trim().nullable().optional(),
  price: nonNegativeAmount.optional(),
  costPrice: nonNegativeAmount.nullable().optional(),
  minStock: nonNegativeQuantity.nullable().optional(),
  categoryId: requiredText.optional(),
  isActive: z.boolean().optional(),
  isService: z.boolean().optional(),
  purpose: z.enum(productPurposes, { error: 'Seleccione uma finalidade de produto válida.' }).optional(),
  unit: z.enum(productUnits, { error: 'Seleccione uma unidade de medida válida.' }).optional(),
}).refine((data) => Object.keys(data).length > 0);

export const categoryUpdateSchema = z.object({
  name: requiredText,
});

export const stockMovementSchema = z.object({
  type: z.enum(['ENTRY', 'EXIT', 'ADJUSTMENT'], { error: 'Seleccione um tipo de movimento válido.' }),
  quantity: numericValue,
  reason: requiredText,
}).superRefine((movement, context) => {
  if ((movement.type === 'ENTRY' || movement.type === 'EXIT') && movement.quantity <= 0) {
    context.addIssue({
      code: 'custom',
      path: ['quantity'],
      message: movement.type === 'ENTRY' ? 'A entrada deve ser maior que zero.' : 'A saída deve ser maior que zero.',
    });
  }
  if (movement.type === 'ADJUSTMENT' && movement.quantity === 0) {
    context.addIssue({ code: 'custom', path: ['quantity'], message: 'O ajuste não pode ser zero.' });
  }
});

export const userCreateSchema = z.object({
  name: requiredText,
  email: z.string().trim().email(),
  password: z.string().min(8),
  role: z.enum(['MANAGER', 'CASHIER', 'ATTENDANT']),
}).strict();

export const userUpdateSchema = z.object({
  name: requiredText.optional(),
  role: z.enum(['MANAGER', 'CASHIER', 'ATTENDANT']).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((data) => Object.keys(data).length > 0);

export const passwordResetSchema = z.object({
  password: z.string().min(8),
});

export const profileNameSchema = z.object({
  name: requiredText,
}).strict();

export const feedbackCreateSchema = z.object({
  rating: z.number({ error: 'A avaliação deve ser um número inteiro de 1 a 5.' })
    .int({ error: 'A avaliação deve ser um número inteiro de 1 a 5.' })
    .min(1, { error: 'A avaliação mínima é 1 estrela.' })
    .max(5, { error: 'A avaliação máxima é 5 estrelas.' }),
  category: z.enum(['SUGGESTION', 'BUG', 'PRAISE', 'OTHER'], {
    error: 'Seleccione uma categoria de feedback válida.',
  }),
  comment: z.string({ error: 'As observações devem ser texto.' })
    .trim()
    .max(2000, { error: 'As observações não podem exceder 2000 caracteres.' })
    .nullable()
    .optional(),
  pageRoute: z.string({ error: 'Indique a página de origem do feedback.' })
    .trim()
    .min(1, { error: 'Indique a página de origem do feedback.' })
    .max(500, { error: 'O endereço da página não pode exceder 500 caracteres.' })
    .refine(
    (route) => route.startsWith('/') && !route.startsWith('//'),
    'Indique um endereço interno válido.'
  ),
}).strict();

export const tenantProfileSchema = z.object({
  name: requiredText,
  phone: requiredText,
  address: z.string().trim().max(500).nullable(),
}).strict();

export const adminTenantQuerySchema = z.object({
  page: paginationFields.page,
  limit: paginationFields.limit,
  status: z.enum(['ACTIVE', 'SUSPENDED'], { error: 'O estado da empresa é inválido.' }).optional(),
});

export const adminTenantStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED'], { error: 'O estado da empresa é inválido.' }),
}).strict();

export const adminFeedbackQuerySchema = z.object({
  page: paginationFields.page,
  limit: paginationFields.limit,
  filter: z.enum(['all', 'unread'], { error: 'O filtro de feedback é inválido.' }).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export const idParamsSchema = z.object({
  id: requiredText,
});

export const cashHistoryQuerySchema = z.object({
  page: paginationFields.page,
  limit: paginationFields.limit,
  userId: requiredText.optional(),
});

export const stockMovementQuerySchema = z.object({
  page: paginationFields.page,
  limit: paginationFields.limit,
  userId: requiredText.optional(),
});

export const customerPaymentSchema = z.object({
  amount: positiveAmount,
  paymentMethod: z.enum(['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER']),
  cashRegisterId: requiredText,
});

export const customerIdParamsSchema = z.object({
  id: requiredText,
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
  ingredients: z.array(recipeIngredientSchema, { error: 'Indique uma lista de insumos válida.' })
    .min(1, { error: 'A ficha técnica deve conter pelo menos um insumo.' }),
});

export const saleQuerySchema = z.object({
  ...paginationFields,
  startDate: optionalDate,
  endDate: optionalDate,
  userId: z.string().min(1).optional(),
  paymentMethod: z.enum(paymentMethods).optional(),
  cashRegisterId: z.string().min(1).optional(),
});

export const productQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().min(1).optional(),
  excludePurpose: z.enum(productPurposes, { error: 'A finalidade de produto a excluir é inválida.' }).optional(),
});

export const customerQuerySchema = z.object({
  ...paginationFields,
  search: z.string().trim().min(1).optional(),
});

export const loanQuerySchema = z.object({
  ...paginationFields,
  status: z.enum(loanStatuses).optional(),
});

export const serviceOrderQuerySchema = z.object({
  ...paginationFields,
  status: z.enum(serviceOrderStatuses).optional(),
});

export const dashboardSalesTrendQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(14),
});

export const thresholdQuerySchema = z.object({
  days: numericValue.refine(
    (value) => Number.isInteger(value) && value >= 0 && value <= 3650
  ).optional(),
});
