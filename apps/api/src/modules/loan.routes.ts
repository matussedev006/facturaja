import { Router } from 'express';
import { LoanController } from '../controllers/loan.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const loanController = new LoanController();

router.use(authenticateJWT);

router.post('/', (req, res) => loanController.create(req, res));
router.get('/', (req, res) => loanController.getAll(req, res));
router.patch('/:id/status', (req, res) => loanController.updateStatus(req, res));
router.get('/alerts', (req, res) => loanController.getAlerts(req, res));

export const loanRoutes = router;