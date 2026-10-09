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
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getCategories(req: AuthenticatedRequest, res: Response) {
    try {
      const categories = await productService.getCategories(req.user!.tenantId);
      return res.status(200).json(categories);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async createProduct(req: AuthenticatedRequest, res: Response) {
    try {
      const { categoryId, name, barcode, price, costPrice, stockQty, minStock } = req.body;
      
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
      });

      return res.status(201).json(product);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getProducts(req: AuthenticatedRequest, res: Response) {
    try {
      const products = await productService.getProducts(req.user!.tenantId);
      return res.status(200).json(products);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}