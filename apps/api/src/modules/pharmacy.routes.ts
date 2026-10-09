import { Router } from 'express';
import { PharmacyController } from '../controllers/pharmacy.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const pharmacyController = new PharmacyController();

router.use(authenticateJWT);

router.post('/batches', (req, res) => pharmacyController.createBatch(req, res));
router.get('/expiring-alerts', (req, res) => pharmacyController.getExpiring(req, res));

export const pharmacyRoutes = router;