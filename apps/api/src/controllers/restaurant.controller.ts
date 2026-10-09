import { Response } from "express";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { RestaurantService } from "../services/restaurant.service";

const restaurantService = new RestaurantService();

export class RestaurantController {
  async createTable(req: AuthenticatedRequest, res: Response) {
    try {
      const { number, name } = req.body;
      if (!number) {
        return res.status(400).json({ error: "Número da mesa é obrigatório." });
      }

      const table = await restaurantService.createTable(
        req.user!.tenantId,
        Number(number),
        name,
      );
      return res.status(201).json(table);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getTables(req: AuthenticatedRequest, res: Response) {
    try {
      const tables = await restaurantService.getTables(req.user!.tenantId);
      return res.status(200).json(tables);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async updateTableStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const { tableId } = req.params;
      const { status } = req.body;

      if (!status) {
        return res
          .status(400)
          .json({ error: "O novo estado da mesa é obrigatório." });
      }

      const updatedTable = await restaurantService.updateTableStatus(
        req.user!.tenantId,
        tableId as string,
        status,
      );
      return res.status(200).json(updatedTable);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async addItem(req: AuthenticatedRequest, res: Response) {
    try {
      const { tableId } = req.params;
      const { productId, quantity } = req.body;

      if (!productId || !quantity || quantity <= 0) {
        return res
          .status(400)
          .json({ error: "Produto e quantidade válida são obrigatórios." });
      }

      const item = await restaurantService.addItemToTable(
        req.user!.tenantId,
        tableId as string,
        productId,
        Number(quantity),
      );
      return res.status(201).json(item);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getTableOrders(req: AuthenticatedRequest, res: Response) {
    try {
      const { tableId } = req.params;
      const bill = await restaurantService.getTableOrders(
        req.user!.tenantId,
        tableId as string,
      );
      return res.status(200).json(bill);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async checkout(req: AuthenticatedRequest, res: Response) {
    try {
      const { tableId } = req.params;
      const { cashRegisterId, paymentMethod } = req.body;

      if (!cashRegisterId || !paymentMethod) {
        return res
          .status(400)
          .json({
            error: "Caixa aberto e método de pagamento são obrigatórios.",
          });
      }

      const sale = await restaurantService.checkoutTable(
        req.user!.tenantId,
        req.user!.userId,
        tableId as string,
        cashRegisterId,
        paymentMethod,
      );

      return res.status(201).json(sale);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}
