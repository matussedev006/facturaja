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
    } catch (error) {
      throw error;
    }
  }

  async getAll(req: AuthenticatedRequest, res: Response) {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const search = req.query.search as string | undefined;
      const customers = await customerService.getCustomers(req.user!.tenantId, page, limit, search);
      return res.status(200).json(customers);
    } catch (error) {
      throw error;
    }
  }

  async update(req: AuthenticatedRequest, res: Response) {
    const customer = await customerService.updateCustomer(
      req.user!.tenantId,
      req.params.id as string,
      req.body
    );
    return res.status(200).json(customer);
  }

  async receivePayment(req: AuthenticatedRequest, res: Response) {
    try {
      const { amount, paymentMethod, cashRegisterId } = req.body;
      const payment = await customerService.receivePayment(
        req.user!.tenantId,
        req.user!.userId,
        req.user!.role,
        req.params.id as string,
        Number(amount),
        paymentMethod,
        cashRegisterId
      );
      return res.status(201).json(payment);
    } catch (error) {
      throw error;
    }
  }
}