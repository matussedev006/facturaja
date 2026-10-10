import { Router } from 'express';
import { LoanController } from '../controllers/loan.controller';
import { authenticateJWT, authorizeRoles, requireBusinessType } from '../middlewares/auth.middleware';
import { BusinessType, Role } from '@prisma/client';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { loanQuerySchema, loanSchema, loanStatusSchema, thresholdQuerySchema } from '../validation/schemas';

const router = Router();
const loanController = new LoanController();

router.use(authenticateJWT);
router.use(requireBusinessType(BusinessType.CREDIT));
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER));

router.post('/', validateBody(loanSchema), (req, res) => loanController.create(req, res));
router.get('/', validateQuery(loanQuerySchema), (req, res) => loanController.getAll(req, res));
router.patch('/:id/status', validateBody(loanStatusSchema), (req, res) => loanController.updateStatus(req, res));
router.get('/alerts', validateQuery(thresholdQuerySchema), (req, res) => loanController.getAlerts(req, res));

export const loanRoutes = router;