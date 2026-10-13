import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ProductService } from '../services/product.service';

const productService = new ProductService();

export class ProductController {
  async createCategory(req: AuthenticatedRequest, res: Response) {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ error: 'Nome da categoria é obrigatório.' });

      const category = await productService.createCategory(req.user!.tenantId, name);
      return res.status(201).json(category);
    } catch (error) {
      throw error;
    }
  }

  async getCategories(req: AuthenticatedRequest, res: Response) {
    try {
      const categories = await productService.getCategories(req.user!.tenantId);
      return res.status(200).json(categories);
    } catch (error) {
      throw error;
    }
  }

  async updateCategory(req: AuthenticatedRequest, res: Response) {
    const category = await productService.updateCategory(
      req.user!.tenantId,
      req.params.id as string,
      req.body.name
    );
    return res.status(200).json(category);
  }

  async createProduct(req: AuthenticatedRequest, res: Response) {
    try {
      const { categoryId, name, barcode, price, costPrice, stockQty, minStock, isService } = req.body;
      
      if (!categoryId || !name || price === undefined || stockQty === undefined) {
        return res.status(400).json({ error: 'Campos obrigatórios em falta: categoryId, name, price, stockQuantity.' });
      }

      const product = await productService.createProduct(req.user!.tenantId, {
        categoryId,
        name,
        barcode,
        price: Number(price),
        costPrice: costPrice !== undefined ? Number(costPrice) : undefined,
        stockQty: Number(stockQty),
        minStock: minStock !== undefined ? Number(minStock) : undefined,
        isService,
      });

      return res.status(201).json(product);
    } catch (error) {
      throw error;
    }
  }

  async getProducts(req: AuthenticatedRequest, res: Response) {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const search = req.query.search as string | undefined;
      const products = await productService.getProducts(req.user!.tenantId, page, limit, search);
      return res.status(200).json(products);
    } catch (error) {
      throw error;
    }
  }

  async updateProduct(req: AuthenticatedRequest, res: Response) {
    const product = await productService.updateProduct(
      req.user!.tenantId,
      req.params.id as string,
      req.body
    );
    return res.status(200).json(product);
  }

  async recordStockMovement(req: AuthenticatedRequest, res: Response) {
    const { type, quantity, reason } = req.body;
    const movement = await productService.recordStockMovement(
      req.user!.tenantId,
      req.user!.userId,
      req.params.id as string,
      type,
      quantity,
      reason
    );
    return res.status(201).json(movement);
  }
}