import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  dailyReport,
  monthToDateReport,
  previousMonthReport,
} from '../controllers/reportController.js';

const router = Router();

// Reports are private to the signed-in user
router.use(requireAuth);

router.get('/daily', dailyReport);
router.get('/month-to-date', monthToDateReport);
router.get('/previous-month', previousMonthReport);

export default router;
