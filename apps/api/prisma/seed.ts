import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { randomUUID } from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL não está definida em apps/api/.env');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const DEMO_PASSWORD = 'Demo@2026';
const RESET = process.argv.includes('--reset');

type ProductSpec = {
  name: string;
  category: string;
  price: string;
  cost: string;
  service?: boolean;
  raw?: boolean;
};

type DemoCompany = {
  name: string;
  nuit: string;
  businessType: 'RETAIL' | 'RESTAURANT' | 'SERVICES' | 'PHARMACY' | 'CREDIT';
  emailSlug: string;
  products: ProductSpec[];
};

const products = (
  category: string,
  entries: [string, string, string][]
): ProductSpec[] => entries.map(([name, price, cost]) => ({ name, category, price, cost }));

const companies: DemoCompany[] = [
  {
    name: 'Padaria Sol Nascente',
    nuit: '400000001',
    businessType: 'RETAIL',
    emailSlug: 'retalho',
    products: [
      ...products('Pão', [
        ['Pão carcaça', '10.00', '5.00'], ['Pão integral', '35.00', '18.00'],
        ['Pão de forma', '120.00', '65.00'], ['Pão doce', '20.00', '9.00'],
        ['Pão de alho', '45.00', '22.00'], ['Pão de milho', '30.00', '14.00'],
        ['Croissant', '55.00', '28.00'], ['Pão de coco', '40.00', '18.00'],
      ]),
      ...products('Bolos e pastelaria', [
        ['Bolo de chocolate (fatia)', '80.00', '35.00'], ['Bolo de cenoura (fatia)', '65.00', '28.00'],
        ['Bolo de aniversário', '1800.00', '900.00'], ['Pastel de nata', '35.00', '15.00'],
        ['Queque', '30.00', '12.00'], ['Donut', '45.00', '20.00'],
        ['Scone', '40.00', '18.00'], ['Tarte de maçã (fatia)', '75.00', '32.00'],
        ['Biscoitos sortidos (kg)', '450.00', '210.00'],
      ]),
      ...products('Bebidas', [
        ['Água mineral 500ml', '25.00', '12.00'], ['Refrigerante 350ml', '50.00', '30.00'],
        ['Sumo de laranja', '65.00', '35.00'], ['Leite achocolatado', '55.00', '28.00'],
        ['Café expresso', '60.00', '15.00'], ['Chá', '35.00', '8.00'],
        ['Iogurte natural', '45.00', '25.00'], ['Água mineral 1.5L', '45.00', '22.00'],
      ]),
      ...products('Matérias-primas', [
        ['Farinha de trigo (kg)', '75.00', '50.00'], ['Açúcar (kg)', '90.00', '65.00'],
        ['Fermento (kg)', '280.00', '210.00'], ['Óleo alimentar (L)', '160.00', '125.00'],
        ['Manteiga (kg)', '420.00', '340.00'], ['Ovos (dúzia)', '180.00', '140.00'],
        ['Leite (L)', '95.00', '70.00'], ['Chocolate culinário (kg)', '650.00', '500.00'],
      ]).map((product) => ({ ...product, raw: true })),
    ],
  },
  {
    name: 'Marisqueira do Índico',
    nuit: '400000002',
    businessType: 'RESTAURANT',
    emailSlug: 'restaurante',
    products: [
      ...products('Mariscos', [
        ['Camarão grelhado', '850.00', '430.00'], ['Caril de camarão', '720.00', '350.00'],
        ['Lagosta grelhada', '1800.00', '1050.00'], ['Lulas grelhadas', '680.00', '320.00'],
        ['Polvo à lagareiro', '950.00', '480.00'], ['Matapa com camarão', '550.00', '270.00'],
        ['Amêijoas ao alho', '620.00', '290.00'], ['Caranguejo ao coco', '780.00', '390.00'],
      ]),
      ...products('Pratos de peixe', [
        ['Peixe grelhado do dia', '620.00', '280.00'], ['Peixe com molho de coco', '690.00', '320.00'],
        ['Caldeirada de peixe', '750.00', '360.00'], ['Filete de peixe panado', '480.00', '210.00'],
        ['Peixe assado na brasa', '700.00', '330.00'], ['Choco frito', '580.00', '260.00'],
        ['Arroz de marisco', '820.00', '400.00'], ['Cataplana do Índico', '1250.00', '650.00'],
      ]),
      ...products('Carnes e acompanhamentos', [
        ['Frango à zambeziana', '520.00', '250.00'], ['Frango grelhado', '450.00', '210.00'],
        ['Bife à portuguesa', '650.00', '310.00'], ['Prego no pão', '380.00', '170.00'],
        ['Arroz de coco', '120.00', '45.00'], ['Xima', '90.00', '30.00'],
        ['Batata frita', '150.00', '55.00'], ['Salada da casa', '180.00', '70.00'],
      ]),
      ...products('Bebidas', [
        ['Água mineral', '40.00', '15.00'], ['Refrigerante', '75.00', '35.00'],
        ['Sumo natural', '160.00', '60.00'], ['Cerveja 2M', '100.00', '48.00'],
        ['Cerveja Laurentina', '110.00', '52.00'], ['Café', '70.00', '15.00'],
      ]),
    ],
  },
  {
    name: 'Gráfica Rápida Maputo',
    nuit: '400000003',
    businessType: 'SERVICES',
    emailSlug: 'servicos',
    products: [
      ...products('Impressão', [
        ['Impressão A4 preto e branco', '5.00', '1.00'], ['Impressão A4 a cores', '25.00', '8.00'],
        ['Impressão A3 a cores', '75.00', '25.00'], ['Cópia A4', '4.00', '1.00'],
        ['Digitalização por página', '10.00', '1.00'], ['Encadernação simples', '120.00', '35.00'],
      ]).map((product) => ({ ...product, service: true })),
      ...products('Design e publicidade', [
        ['Cartões de visita (100 unidades)', '850.00', '300.00'], ['Banner em lona (m²)', '1200.00', '500.00'],
        ['Design de logótipo', '3500.00', '500.00'], ['Flyers A5 (100 unidades)', '1500.00', '650.00'],
        ['Plastificação A4', '50.00', '15.00'], ['Impressão de fotografia', '100.00', '35.00'],
      ]).map((product) => ({ ...product, service: true })),
      ...products('Produtos físicos', [
        ['Resma A4', '420.00', '300.00'], ['Pasta de arquivo', '180.00', '110.00'],
        ['Caneta azul', '25.00', '12.00'], ['Envelope A4', '15.00', '7.00'],
      ]),
    ],
  },
  {
    name: 'Farmácia Saúde Central',
    nuit: '400000004',
    businessType: 'PHARMACY',
    emailSlug: 'farmacia',
    products: [
      ...products('Medicamentos', [
        ['Paracetamol 500mg (20 comp.)', '85.00', '40.00'], ['Ibuprofeno 400mg (10 comp.)', '120.00', '60.00'],
        ['Amoxicilina 500mg (16 caps.)', '280.00', '160.00'], ['Loratadina 10mg (10 comp.)', '150.00', '75.00'],
        ['Omeprazol 20mg (14 caps.)', '210.00', '110.00'], ['Sais de reidratação oral', '45.00', '18.00'],
        ['Xarope para tosse 100ml', '240.00', '120.00'], ['Vitamina C 1000mg (10 comp.)', '180.00', '90.00'],
        ['Metformina 500mg (30 comp.)', '190.00', '95.00'], ['Losartan 50mg (30 comp.)', '260.00', '130.00'],
        ['Ácido fólico 5mg (20 comp.)', '95.00', '45.00'], ['Cetirizina 10mg (10 comp.)', '130.00', '65.00'],
        ['Diclofenac gel 50g', '220.00', '115.00'], ['Soro fisiológico 500ml', '95.00', '40.00'],
        ['Arteméter/Lumefantrina (20/120mg)', '350.00', '200.00'], ['Azitromicina 500mg (3 comp.)', '320.00', '180.00'],
        ['Aspirina 100mg (30 comp.)', '110.00', '50.00'], ['Antiácido suspensão 200ml', '160.00', '80.00'],
        ['Pomada antibiótica 15g', '200.00', '100.00'], ['Colírio lubrificante 10ml', '280.00', '140.00'],
      ]),
      ...products('Higiene e saúde', [
        ['Máscaras cirúrgicas (10 un.)', '100.00', '45.00'], ['Luvas descartáveis (par)', '25.00', '10.00'],
        ['Termómetro digital', '450.00', '280.00'], ['Pensos rápidos (10 un.)', '75.00', '35.00'],
        ['Álcool etílico 70% (500ml)', '130.00', '70.00'], ['Desinfectante 250ml', '180.00', '95.00'],
        ['Fraldas descartáveis (un.)', '35.00', '20.00'], ['Creme hidratante 200ml', '260.00', '130.00'],
        ['Escova de dentes', '90.00', '40.00'], ['Sabonete antibacteriano', '65.00', '30.00'],
      ]),
    ],
  },
  {
    name: 'MicroCrédito Progresso',
    nuit: '400000005',
    businessType: 'CREDIT',
    emailSlug: 'microcredito',
    products: products('Serviços administrativos', [
      ['Taxa de processamento', '250.00', '0.00'], ['Emissão de extracto', '50.00', '0.00'],
      ['Seguro de crédito', '350.00', '100.00'], ['Bloco de recibos', '120.00', '60.00'],
      ['Pasta de cliente', '80.00', '35.00'], ['Cartão de membro', '100.00', '40.00'],
      ['Fotocópia de contrato', '5.00', '1.00'], ['Serviço de notificação SMS', '25.00', '5.00'],
    ]),
  },
];

const customerFirstNames = [
  'Amélia', 'Bento', 'Celina', 'Dário', 'Ernesto', 'Fátima', 'Guilherme', 'Helena',
  'Isaura', 'Joaquim', 'Lídia', 'Mário', 'Neusa', 'Óscar', 'Palmira',
];
const customerLastNames = [
  'Mabote', 'Mucavele', 'Nhantumbo', 'Macuácua', 'Chissano', 'Mondlane',
  'Cossa', 'Matsinhe', 'Tembe', 'Magaia', 'Sitoe', 'Bila', 'Massingue',
];

const recipesByProduct: Record<string, { ingredient: string; quantity: string }[]> = {
  'Pão carcaça': [
    { ingredient: 'Farinha de trigo (kg)', quantity: '0.080' },
    { ingredient: 'Fermento (kg)', quantity: '0.002' },
    { ingredient: 'Óleo alimentar (L)', quantity: '0.005' },
  ],
  'Pão integral': [
    { ingredient: 'Farinha de trigo (kg)', quantity: '0.100' },
    { ingredient: 'Fermento (kg)', quantity: '0.003' },
    { ingredient: 'Açúcar (kg)', quantity: '0.010' },
  ],
  'Bolo de chocolate (fatia)': [
    { ingredient: 'Farinha de trigo (kg)', quantity: '0.060' },
    { ingredient: 'Açúcar (kg)', quantity: '0.040' },
    { ingredient: 'Chocolate culinário (kg)', quantity: '0.025' },
    { ingredient: 'Ovos (dúzia)', quantity: '0.080' },
  ],
  'Pastel de nata': [
    { ingredient: 'Farinha de trigo (kg)', quantity: '0.035' },
    { ingredient: 'Manteiga (kg)', quantity: '0.020' },
    { ingredient: 'Leite (L)', quantity: '0.030' },
    { ingredient: 'Ovos (dúzia)', quantity: '0.040' },
  ],
};

type SalePlanItem = {
  productIndex: number;
  quantity: Prisma.Decimal;
  id: string;
  unitPrice: Prisma.Decimal;
  total: Prisma.Decimal;
  batchAllocations?: { batchIndex: number; quantity: Prisma.Decimal }[];
};

type SalePlan = {
  id: string;
  cashRegisterId?: string;
  createdAt: Date;
  paymentMethod: 'CASH' | 'MPESA' | 'EMOLA' | 'POS_CARD' | 'BANK_TRANSFER' | 'CREDIT_ACCOUNT';
  customerIndex: number | null;
  total: Prisma.Decimal;
  items: SalePlanItem[];
};

const decimal = (value: string | number) => new Prisma.Decimal(value);

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function createCustomerData(tenantId: string, index: number, companyIndex: number) {
  const id = randomUUID();
  const firstName = customerFirstNames[(index + companyIndex * 2) % customerFirstNames.length];
  const lastName = customerLastNames[(index * 3 + companyIndex) % customerLastNames.length];
  const balance = index % 5 === 0 ? decimal(250 + index * 37) : decimal(0);
  return {
    id,
    tenantId,
    name: `${firstName} ${lastName}`,
    nuit: index % 3 === 0 ? `500${String(companyIndex + 1).padStart(2, '0')}${String(index + 1).padStart(4, '0')}` : null,
    phone: `+258${['84', '85', '86', '87'][index % 4]}${String(1000000 + companyIndex * 10000 + index).slice(-7)}`,
    email: null,
    creditLimit: decimal('25000.00'),
    balance,
  };
}

function makeSalePlan(company: DemoCompany, productsList: ProductSpec[], companyIndex: number, customerCount: number, now: Date) {
  const random = seededRandom(20261013 + companyIndex * 97);
  const plans: SalePlan[] = [];
  const methods: SalePlan['paymentMethod'][] = [
    'CASH', 'CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT',
  ];

  for (let dayOffset = 30; dayOffset >= 1; dayOffset -= 1) {
    const day = new Date(now);
    day.setDate(now.getDate() - dayOffset);
    day.setHours(0, 0, 0, 0);
    const weekday = day.getDay() !== 0 && day.getDay() !== 6;

    let saleCount = company.businessType === 'CREDIT'
      ? (dayOffset % 5 === 0 ? 1 : 0)
      : weekday ? 8 + Math.floor(random() * 5) : 4 + Math.floor(random() * 4);

    for (let saleIndex = 0; saleIndex < saleCount; saleIndex += 1) {
      plans.push(makeOneSale(company, productsList, random, day, methods, plans.length, customerCount, false));
    }
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const todayCount = company.businessType === 'CREDIT' ? 6 : 5 + Math.floor(random() * 6);
  for (let saleIndex = 0; saleIndex < todayCount; saleIndex += 1) {
    plans.push(makeOneSale(company, productsList, random, today, methods, plans.length, customerCount, true));
  }
  return plans;
}

function makeOneSale(
  company: DemoCompany,
  productSpecs: ProductSpec[],
  random: () => number,
  saleDay: Date,
  methods: SalePlan['paymentMethod'][],
  saleIndex: number,
  customerCount: number,
  today: boolean
): SalePlan {
  const saleTime = new Date(saleDay);
  saleTime.setHours(today ? 8 + (saleIndex % 11) : 8 + Math.floor(random() * 12), Math.floor(random() * 60), 0, 0);
  const methodIndex = company.businessType === 'RESTAURANT'
    ? Math.floor(random() * (methods.length - 1))
    : Math.floor(random() * methods.length);
  const paymentMethod = methods[methodIndex];
  const customerIndex = paymentMethod === 'CREDIT_ACCOUNT' ? saleIndex % customerCount : null;
  const saleableProducts = productSpecs
    .map((product, index) => ({ product, index }))
    .filter(({ product }) => !product.raw);
  const itemCount = 1 + Math.floor(random() * 5);
  const items: SalePlanItem[] = [];
  let total = decimal(0);

  for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
    const selected = saleableProducts[Math.floor(random() * saleableProducts.length)];
    const quantity = decimal([1, 1, 1, 2, 2, '0.500'][Math.floor(random() * 6)]);
    const unitPrice = decimal(selected.product.price);
    const itemTotal = unitPrice.mul(quantity).toDecimalPlaces(2);
    items.push({
      productIndex: selected.index,
      quantity,
      id: randomUUID(),
      unitPrice,
      total: itemTotal,
    });
    total = total.add(itemTotal);
  }
  return {
    id: randomUUID(),
    createdAt: saleTime,
    paymentMethod,
    customerIndex,
    total: total.toDecimalPlaces(2),
    items,
  };
}

function createPharmacyBatches(
  tenantId: string,
  productRows: { id: string; name: string }[],
  demand: Prisma.Decimal[],
  today: Date
) {
  const batchRows: {
    id: string;
    tenantId: string;
    productId: string;
    batchNumber: string;
    quantity: Prisma.Decimal;
    expiryDate: Date;
    createdAt: Date;
  }[] = [];

  for (let index = 0; index < productRows.length; index += 1) {
    const product = productRows[index];
    const sold = demand[index];
    const futureExpiry = new Date(today);
    futureExpiry.setMonth(futureExpiry.getMonth() + 10 + (index % 6));
    const standardBatchId = randomUUID();

    if (index < 5) {
      const expiry = new Date(today);
      expiry.setDate(expiry.getDate() + [8, 22, 42, 62, 86][index]);
      batchRows.push({
        id: randomUUID(),
        tenantId,
        productId: product.id,
        batchNumber: `LOTE-DEMO-${String(index + 1).padStart(2, '0')}-A`,
        quantity: sold.add(decimal(20)),
        expiryDate: expiry,
        createdAt: new Date(today.getTime() - 60 * 86400000),
      });
    }

    batchRows.push({
      id: standardBatchId,
      tenantId,
      productId: product.id,
      batchNumber: `LOTE-DEMO-${String(index + 1).padStart(2, '0')}-B`,
      quantity: sold.add(decimal(60)),
      expiryDate: futureExpiry,
      createdAt: new Date(today.getTime() - 60 * 86400000),
    });

    if (index === 5) {
      const expired = new Date(today);
      expired.setDate(expired.getDate() - 2);
      batchRows.push({
        id: randomUUID(),
        tenantId,
        productId: product.id,
        batchNumber: 'LOTE-DEMO-EXPIRADO',
        quantity: decimal(12),
        expiryDate: expired,
        createdAt: new Date(today.getTime() - 120 * 86400000),
      });
    }
  }
  return batchRows;
}

async function deleteDemoTenant(tx: Prisma.TransactionClient, tenantId: string) {
  await tx.saleItemBatch.deleteMany({ where: { saleItem: { sale: { tenantId } } } });
  await tx.orderItem.deleteMany({ where: { tenantId } });
  await tx.saleItem.deleteMany({ where: { sale: { tenantId } } });
  await tx.customerPayment.deleteMany({ where: { tenantId } });
  await tx.serviceOrder.deleteMany({ where: { tenantId } });
  await tx.loan.deleteMany({ where: { tenantId } });
  await tx.sale.deleteMany({ where: { tenantId } });
  await tx.cashMovement.deleteMany({ where: { cashRegister: { tenantId } } });
  await tx.stockMovement.deleteMany({ where: { tenantId } });
  await tx.pharmacyBatch.deleteMany({ where: { tenantId } });
  await tx.cashRegister.deleteMany({ where: { tenantId } });
  await tx.recipeIngredient.deleteMany({ where: { product: { tenantId } } });
  await tx.restaurantTable.deleteMany({ where: { tenantId } });
  await tx.product.deleteMany({ where: { tenantId } });
  await tx.category.deleteMany({ where: { tenantId } });
  await tx.customer.deleteMany({ where: { tenantId } });
  await tx.supplier.deleteMany({ where: { tenantId } });
  await tx.user.deleteMany({ where: { tenantId } });
  await tx.tenant.delete({ where: { id: tenantId }, select: { id: true } });
}

async function resetDemoCompanies() {
  const demoTenants = await prisma.$queryRaw<{ id: string }[]>`
    SELECT "id"
    FROM "tenants"
    WHERE "nuit" IN (${Prisma.join(companies.map((company) => company.nuit))})
  `;
  await prisma.$transaction(
    async (tx) => {
      for (const tenant of demoTenants) {
        await deleteDemoTenant(tx, tenant.id);
      }
    },
    { maxWait: 10000, timeout: 120000 }
  );
}

async function seedCompany(company: DemoCompany, companyIndex: number) {
  const existingTenants = await prisma.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "tenants" WHERE "nuit" = ${company.nuit} LIMIT 1
  `;
  const existingTenant = existingTenants[0];
  if (existingTenant) {
    return { skipped: true, users: 0, sales: 0 };
  }

  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const customersCount = 10 + (companyIndex % 6);
  const customerRows = Array.from({ length: customersCount }, (_, index) =>
    createCustomerData('', index, companyIndex)
  );
  const cashierId = randomUUID();
  const roles: { role: 'ADMIN' | 'MANAGER' | 'CASHIER' | 'ATTENDANT'; name: string; emailRole: string }[] = [
    { role: 'ADMIN', name: 'Administrador Demonstração', emailRole: 'admin' },
    { role: 'CASHIER', name: 'Operador Demonstração', emailRole: 'cashier' },
  ];
  if (company.businessType === 'RESTAURANT') {
    roles.push(
      { role: 'MANAGER', name: 'Gestor Demonstração', emailRole: 'manager' },
      { role: 'ATTENDANT', name: 'Atendente Demonstração', emailRole: 'attendant' }
    );
  }
  const userIds = Object.fromEntries(roles.map((user) => [user.role, user.role === 'CASHIER' ? cashierId : randomUUID()]));
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const tenantId = randomUUID();
  const categoryNames = [...new Set(company.products.map((product) => product.category))];
  const categoryIds = Object.fromEntries(categoryNames.map((name) => [name, randomUUID()]));
  const productRows = company.products.map((product) => ({
    id: randomUUID(),
    tenantId,
    categoryId: categoryIds[product.category],
    name: product.name,
    barcode: `${company.nuit.slice(-3)}${String(company.products.indexOf(product) + 1).padStart(6, '0')}`,
    price: decimal(product.price),
    costPrice: decimal(product.cost),
    stockQty: decimal(0),
    minStock: decimal('5.000'),
    isActive: true,
    isService: product.service ?? false,
  }));
  const customers = customerRows.map((customer) => ({ ...customer, tenantId }));
  const sales = makeSalePlan(company, company.products, companyIndex, customers.length, now);

  const productIndexByName = new Map(company.products.map((product, index) => [product.name, index]));
  const physicalDemand = company.products.map(() => decimal(0));
  const rawDemand = company.products.map(() => decimal(0));
  const customerCredit = customers.map((customer) => customer.balance);
  for (const sale of sales) {
    if (sale.paymentMethod === 'CREDIT_ACCOUNT' && sale.customerIndex !== null) {
      customerCredit[sale.customerIndex] = customerCredit[sale.customerIndex].add(sale.total);
    }
    for (const item of sale.items) {
      const spec = company.products[item.productIndex];
      if (!spec.service && !recipesByProduct[spec.name]) {
        physicalDemand[item.productIndex] = physicalDemand[item.productIndex].add(item.quantity);
      }
      const recipe = recipesByProduct[spec.name];
      if (recipe) {
        for (const ingredient of recipe) {
          const ingredientIndex = productIndexByName.get(ingredient.ingredient);
          if (ingredientIndex !== undefined) {
            rawDemand[ingredientIndex] = rawDemand[ingredientIndex].add(
              decimal(ingredient.quantity).mul(item.quantity)
            );
          }
        }
      }
    }
  }

  const pharmacyBatches = company.businessType === 'PHARMACY'
    ? createPharmacyBatches(tenantId, productRows, physicalDemand, today)
    : [];

  for (let index = 0; index < company.products.length; index += 1) {
    const spec = company.products[index];
    if (company.businessType === 'PHARMACY') {
      productRows[index].stockQty = pharmacyBatches
        .filter((batch) => batch.productId === productRows[index].id)
        .reduce((sum, batch) => sum.add(batch.quantity), decimal(0))
        .sub(physicalDemand[index]);
    } else if (spec.service) {
      productRows[index].stockQty = decimal('0.000');
    } else if (spec.raw) {
      productRows[index].stockQty = rawDemand[index].add(decimal('250.000'));
    } else {
      const finalStock = company.businessType === 'RETAIL' && index < 3
        ? decimal(index + 1)
        : decimal('80.000');
      productRows[index].stockQty = physicalDemand[index].add(finalStock);
      productRows[index].minStock = company.businessType === 'RETAIL' && index < 3
        ? decimal('5.000')
        : decimal('10.000');
    }
  }

  const batchAllocations: {
    saleItemId: string;
    batchId: string;
    quantity: Prisma.Decimal;
  }[] = [];
  if (company.businessType === 'PHARMACY') {
    for (let saleIndex = 0; saleIndex < sales.length; saleIndex += 1) {
      const sale = sales[saleIndex];
      for (const item of sale.items) {
        let remaining = item.quantity;
        const available = pharmacyBatches
          .map((batch, batchIndex) => ({ batch, batchIndex }))
          .filter(({ batch }) => batch.productId === productRows[item.productIndex].id && batch.expiryDate >= today)
          .sort((a, b) => a.batch.expiryDate.getTime() - b.batch.expiryDate.getTime());
        item.batchAllocations = [];
        for (const { batch } of available) {
          if (remaining.lte(0)) break;
          const batchInitial = batch.quantity;
          const alreadyAllocated = batchAllocations
            .filter((allocation) => allocation.batchId === batch.id)
            .reduce((sum, allocation) => sum.add(allocation.quantity), decimal(0));
          const availableQuantity = batchInitial.sub(alreadyAllocated);
          if (availableQuantity.lte(0)) continue;
          const allocated = availableQuantity.lt(remaining) ? availableQuantity : remaining;
          item.batchAllocations.push({ batchIndex: pharmacyBatches.indexOf(batch), quantity: allocated });
          batchAllocations.push({ saleItemId: item.id, batchId: batch.id, quantity: allocated });
          remaining = remaining.sub(allocated);
        }
        if (remaining.gt(0)) {
          throw new Error(`Lotes de demonstração insuficientes para ${productRows[item.productIndex].name}.`);
        }
      }
    }
    for (const batch of pharmacyBatches) {
      const allocated = batchAllocations
        .filter((allocation) => allocation.batchId === batch.id)
        .reduce((sum, allocation) => sum.add(allocation.quantity), decimal(0));
      batch.quantity = batch.quantity.sub(allocated);
    }
    for (let index = 0; index < productRows.length; index += 1) {
      productRows[index].stockQty = pharmacyBatches
        .filter((batch) => batch.productId === productRows[index].id)
        .reduce((sum, batch) => sum.add(batch.quantity), decimal(0));
    }
  }

  const userRows = roles.map((user) => ({
    id: userIds[user.role],
    tenantId,
    name: user.name,
    email: `${user.emailRole}.${company.emailSlug}@demo.facturaja.test`,
    password: passwordHash,
    role: user.role,
    isActive: true,
    emailVerified: true,
    createdAt: new Date(now.getTime() - 90 * 86400000),
    updatedAt: now,
  }));
  const registerRows: {
    id: string;
    tenantId: string;
    userId: string;
    openingBalance: Prisma.Decimal;
    closingBalance: Prisma.Decimal | null;
    systemBalance: Prisma.Decimal | null;
    discrepancy: Prisma.Decimal | null;
    status: 'OPEN' | 'CLOSED';
    openedAt: Date;
    closedAt: Date | null;
  }[] = [];
  const movements: {
    id: string;
    cashRegisterId: string;
    type: 'SUPPLY' | 'BLEED';
    amount: Prisma.Decimal;
    reason: string;
    createdAt: Date;
  }[] = [];
  const random = seededRandom(9000 + companyIndex);

  for (let dayOffset = 30; dayOffset >= 0; dayOffset -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - dayOffset);
    const registerId = randomUUID();
    const daySales = sales.filter((sale) => sale.createdAt.toDateString() === day.toDateString());
    const openingBalance = decimal('1000.00');
    let systemBalance = openingBalance;
    for (const sale of daySales) {
      if (sale.paymentMethod === 'CASH') systemBalance = systemBalance.add(sale.total);
    }
    if (dayOffset > 0 && dayOffset % 6 === 0) {
      const supply = decimal('200.00');
      movements.push({
        id: randomUUID(), cashRegisterId: registerId, type: 'SUPPLY', amount: supply,
        reason: 'Fundo de maneio para demonstração', createdAt: new Date(day.getTime() + 7 * 3600000),
      });
      systemBalance = systemBalance.add(supply);
    }
    if (dayOffset > 0 && dayOffset % 9 === 0) {
      const bleed = decimal('50.00');
      movements.push({
        id: randomUUID(), cashRegisterId: registerId, type: 'BLEED', amount: bleed,
        reason: 'Sangria de caixa para demonstração', createdAt: new Date(day.getTime() + 18 * 3600000),
      });
      systemBalance = systemBalance.sub(bleed);
    }

    let discrepancy = decimal(0);
    if (dayOffset > 0 && [3, 11, 19, 27].includes(dayOffset)) {
      discrepancy = decimal(Math.round(-200 + random() * 301));
    }
    const isOpen = dayOffset === 0;
    const closedAt = isOpen ? null : new Date(day.getTime() + 22 * 3600000);
    registerRows.push({
      id: registerId,
      tenantId,
      userId: cashierId,
      openingBalance,
      closingBalance: isOpen ? null : systemBalance.add(discrepancy),
      systemBalance: isOpen ? null : systemBalance,
      discrepancy: isOpen ? null : discrepancy,
      status: isOpen ? 'OPEN' : 'CLOSED',
      openedAt: new Date(day.getTime() + 7 * 3600000),
      closedAt,
    });

    for (const sale of daySales) {
      sale.cashRegisterId = registerId;
    }
  }

  const saleRows = sales.map((sale) => ({
    id: sale.id,
    tenantId,
    userId: cashierId,
    cashRegisterId: sale.cashRegisterId!,
    customerId: sale.customerIndex === null ? null : customers[sale.customerIndex % customers.length].id,
    totalAmount: sale.total,
    discount: decimal('0.00'),
    paymentMethod: sale.paymentMethod,
    createdAt: sale.createdAt,
  }));
  const saleItemRows = sales.flatMap((sale) => sale.items.map((item) => ({
    id: item.id,
    saleId: sale.id,
    productId: productRows[item.productIndex].id,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    total: item.total,
  })));

  const stockMovements = company.businessType === 'RETAIL'
    ? productRows.filter((product, index) => company.products[index].raw).slice(0, 2).map((product) => ({
        id: randomUUID(),
        tenantId,
        productId: product.id,
        userId: userIds.ADMIN,
        type: 'ENTRY' as const,
        quantity: decimal('250.000'),
        reason: 'Stock inicial de demonstração',
      }))
    : [];

  await prisma.$transaction(async (tx) => {
    await tx.tenant.create({
      data: {
        id: tenantId,
        name: company.name,
        nuit: company.nuit,
        address: 'Maputo, Moçambique',
        phone: `+25884000000${companyIndex + 1}`,
        businessType: company.businessType,
        hasTableService: company.businessType === 'RESTAURANT',
        createdAt: new Date(now.getTime() - 90 * 86400000),
        updatedAt: now,
      },
      select: { id: true },
    });
    await tx.user.createMany({ data: userRows });
    await tx.category.createMany({
      data: categoryNames.map((name) => ({
        id: categoryIds[name],
        tenantId,
        name,
      })),
    });
    await tx.product.createMany({ data: productRows });
    await tx.customer.createMany({
      data: customers.map((customer, index) => ({
        ...customer,
        balance: customerCredit[index],
      })),
    });
    if (stockMovements.length) await tx.stockMovement.createMany({ data: stockMovements });

    const recipeRows = Object.entries(recipesByProduct).flatMap(([finishedName, ingredients]) => {
      const finishedIndex = productIndexByName.get(finishedName);
      if (finishedIndex === undefined || company.businessType !== 'RETAIL') return [];
      return ingredients.flatMap((ingredient) => {
        const rawIndex = productIndexByName.get(ingredient.ingredient);
        return rawIndex === undefined ? [] : [{
          id: randomUUID(),
          productId: productRows[finishedIndex].id,
          rawMaterialId: productRows[rawIndex].id,
          quantity: decimal(ingredient.quantity),
        }];
      });
    });
    if (recipeRows.length) await tx.recipeIngredient.createMany({ data: recipeRows });

    if (pharmacyBatches.length) await tx.pharmacyBatch.createMany({ data: pharmacyBatches });

    await tx.cashRegister.createMany({ data: registerRows });
    await tx.cashMovement.createMany({ data: movements });
    await tx.sale.createMany({ data: saleRows });
    await tx.saleItem.createMany({ data: saleItemRows });
    if (batchAllocations.length) await tx.saleItemBatch.createMany({ data: batchAllocations });

    if (company.businessType === 'RESTAURANT') {
      const tables = Array.from({ length: 10 }, (_, index) => ({
        id: randomUUID(),
        tenantId,
        number: index + 1,
        name: `Mesa ${index + 1}`,
        status: index < 4 ? 'FREE' as const : index < 7 ? 'OCCUPIED' as const : 'BILL_REQUESTED' as const,
        createdAt: new Date(now.getTime() - 60 * 86400000),
      }));
      await tx.restaurantTable.createMany({ data: tables });
      const openTables = [tables[4], tables[5], tables[7]];
      const menu = productRows.filter((_product, index) => !company.products[index].name.startsWith('Água mineral'));
      const orderItems = openTables.flatMap((table, tableIndex) =>
        Array.from({ length: 2 + (tableIndex % 2) }, (_, itemIndex) => {
          const product = menu[(tableIndex * 4 + itemIndex) % menu.length];
          const quantity = decimal(itemIndex === 0 ? 1 : 2);
          return {
            id: randomUUID(),
            tenantId,
            tableId: table.id,
            productId: product.id,
            saleId: null,
            quantity,
            unitPrice: product.price,
            totalPrice: product.price.mul(quantity),
            status: itemIndex === 0 ? 'PREPARING' as const : 'PENDING' as const,
            createdAt: new Date(now.getTime() - (3 - tableIndex) * 3600000),
          };
        })
      );
      await tx.orderItem.createMany({ data: orderItems });
    }

    if (company.businessType === 'SERVICES') {
      const statuses = ['PENDING', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED'] as const;
      await tx.serviceOrder.createMany({
        data: Array.from({ length: 12 }, (_, index) => {
          const createdAt = new Date(now.getTime() - (index * 2 + 1) * 86400000);
          const totalAmount = decimal(750 + index * 275);
          return {
            id: randomUUID(),
            tenantId,
            customerId: customers[index % customers.length].id,
            userId: cashierId,
            title: [
              'Impressão de material escolar', 'Cartões de visita', 'Banner promocional',
              'Catálogo de produtos', 'Impressão de monografia', 'Flyers de campanha',
              'Plastificação de documentos', 'Impressão de fotografias', 'Design de logótipo',
              'Encadernação de relatório', 'Impressão de convites', 'Cópias de arquivo',
            ][index],
            description: 'Ordem de serviço de demonstração.',
            totalAmount,
            depositAmount: totalAmount.div(4).toDecimalPlaces(2),
            status: statuses[index % statuses.length],
            deliveryDate: new Date(createdAt.getTime() + 5 * 86400000),
            createdAt,
            updatedAt: createdAt,
          };
        }),
      });
    }

    if (company.businessType === 'CREDIT') {
      await tx.loan.createMany({
        data: Array.from({ length: 12 }, (_, index) => {
          const principal = decimal(5000 + index * 1800);
          const interestRate = decimal([8, 10, 12, 15][index % 4]);
          const dueDate = new Date(now);
          if (index < 4) dueDate.setDate(now.getDate() + 5 + index * 8);
          else if (index < 8) dueDate.setDate(now.getDate() - 30 - index);
          else dueDate.setDate(now.getDate() - 10 - index * 4);
          const status = index < 4 ? 'ACTIVE' as const : index < 8 ? 'PAID' as const : index < 11 ? 'DEFAULTED' as const : 'PENDING' as const;
          const createdAt = new Date(dueDate.getTime() - 75 * 86400000);
          return {
            id: randomUUID(),
            tenantId,
            customerId: customers[index % customers.length].id,
            principal,
            interestRate,
            totalAmount: principal.add(principal.mul(interestRate).div(100)).toDecimalPlaces(2),
            status,
            collateral: index % 2 === 0 ? 'Equipamento doméstico' : null,
            dueDate,
            createdAt,
          };
        }),
      });
    }
  }, { maxWait: 10000, timeout: 120000 });

  return {
    skipped: false,
    users: userRows.length,
    sales: saleRows.length,
  };
}

async function main() {
  const requiredTables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT "table_name"
    FROM "information_schema"."tables"
    WHERE "table_schema" = current_schema()
      AND "table_name" IN ('customer_payments', 'order_items', 'sale_item_batches', 'stock_movements')
  `;
  const availableTables = new Set(requiredTables.map((table) => table.table_name));
  const missingTables = ['customer_payments', 'order_items', 'sale_item_batches', 'stock_movements']
    .filter((table) => !availableTables.has(table));
  if (missingTables.length > 0) {
    throw new Error(
      `O schema da base de dados está desactualizado. Faltam as tabelas: ${missingTables.join(', ')}. ` +
      'Aplique as migrações pendentes antes de executar o seed.'
    );
  }

  if (RESET) await resetDemoCompanies();

  const results: { company: string; nuit: string; users: number; sales: number; skipped: boolean }[] = [];
  for (let index = 0; index < companies.length; index += 1) {
    const company = companies[index];
    const result = await seedCompany(company, index);
    results.push({ company: company.name, nuit: company.nuit, ...result });
  }

  console.log('\nContas de demonstração (palavra-passe comum: Demo@2026)');
  console.table(companies.flatMap((company) => [
    { empresa: company.name, papel: 'ADMIN', email: `admin.${company.emailSlug}@demo.facturaja.test` },
    { empresa: company.name, papel: 'CASHIER', email: `cashier.${company.emailSlug}@demo.facturaja.test` },
    ...(company.businessType === 'RESTAURANT' ? [
      { empresa: company.name, papel: 'MANAGER', email: `manager.${company.emailSlug}@demo.facturaja.test` },
      { empresa: company.name, papel: 'ATTENDANT', email: `attendant.${company.emailSlug}@demo.facturaja.test` },
    ] : []),
  ]));
  console.log('\nResultado do seed');
  console.table(results);
}

main()
  .catch((error: unknown) => {
    console.error('Falha ao executar o seed de demonstração:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
