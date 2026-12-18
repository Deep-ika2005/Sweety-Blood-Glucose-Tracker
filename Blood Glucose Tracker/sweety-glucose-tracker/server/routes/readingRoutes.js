import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  listReadings,
  createReading,
  updateReading,
  deleteReading,
} from '../controllers/readingController.js';

const router = Router();

// Every reading route requires a valid JWT
router.use(requireAuth);

router.get('/', listReadings);
router.post('/', createReading);
router.put('/:id', updateReading);
router.delete('/:id', deleteReading);

export default router;
