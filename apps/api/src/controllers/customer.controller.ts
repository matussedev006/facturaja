import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { CustomerService } from '../services/customer.service';

const customerService = new CustomerService();

export class CustomerController {
  async create(req: AuthenticatedRequest, res: Response) {
    try {
      const { name, phone, email, nuit } = req.body;
      if (!name) {
        return res.status(400).json({ error: 'O nome do cliente é obrigatório.' });
      }

      const customer = await customerService.createCustomer(req.user!.tenantId, {
        name,
        phone,
        email,
        nuit,
      });

      return res.status(201).json(customer);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getAll(req: AuthenticatedRequest, res: Response) {
    try {
      const customers = await customerService.getCustomers(req.user!.tenantId);
      return res.status(200).json(customers);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}