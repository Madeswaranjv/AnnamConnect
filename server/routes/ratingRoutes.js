import express from 'express';
import { body } from 'express-validator';
import { getUserRatings, submitRating } from '../controllers/ratingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = express.Router();

router.get('/:userId', getUserRatings);
router.post(
  '/',
  protect,
  [body('userId').notEmpty(), body('rating').isInt({ min: 1, max: 5 })],
  validateRequest,
  submitRating,
);

export default router;
