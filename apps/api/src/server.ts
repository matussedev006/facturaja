import dotenv from "dotenv";
import path from "path";

// Carrega o .env localizado em apps/api/.env
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { authRoutes } from "./modules/auth.routes";
import { cashRoutes } from "./modules/cash.routes";
import { productRoutes } from "./modules/product.routes";
import { saleRoutes } from "./modules/sale.routes";
import { recipeRoutes } from "./modules/recipe.routes";
import { restaurantRoutes } from "./modules/restaurant.routes";
import { serviceOrderRoutes } from "./modules/service-order.routes";
import { customerRoutes } from "./modules/customer.routes";
import { loanRoutes } from "./modules/loan.routes";
import { pharmacyRoutes } from "./modules/pharmacy.routes";
import { dashboardRoutes } from './modules/dashboard.routes'; // Import
import { userRoutes } from './modules/user.routes';
import { tenantRoutes } from './modules/tenant.routes';
import { adminRoutes } from './modules/admin.routes';
import { feedbackRoutes } from './modules/feedback.routes';
import { getJwtSecret } from './config/security';
import { errorHandler } from './middlewares/error.middleware';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const corsOrigins = process.env.CORS_ORIGIN
  ?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean) ?? [];
getJwtSecret();

app.use(cors({ origin: corsOrigins }));
app.use(helmet());
app.use(express.json());

// Rotas do Core Transversal
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tenant", tenantRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/cash", cashRoutes);
app.use("/api/catalog", productRoutes);
app.use("/api/sales", saleRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/restaurant", restaurantRoutes);
app.use("/api/service-orders", serviceOrderRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/loans", loanRoutes);
app.use("/api/pharmacy", pharmacyRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.get("/health", (req, res) => {
  res.json({ status: "OK", system: "FacturaJá API Operational" });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(` Servidor FacturaJá a rodar na porta ${PORT}`);
});
