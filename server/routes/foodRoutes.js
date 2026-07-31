import express from 'express';
import { body, query } from 'express-validator';
import {
  claimFoodPost,
  createFoodPost,
  deleteFoodPost,
  getAllFoodPosts,
  getFoodImagePreview,
  getFoodPostById,
  getFoodSuggestions,
  getNearbyFoodPosts,
  updateFoodPost,
} from '../controllers/foodController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadFoodImages } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = express.Router();

router.get('/', getAllFoodPosts);
router.get('/nearby', [query('lat').optional().isFloat(), query('lng').optional().isFloat()], validateRequest, getNearbyFoodPosts);
router.get('/image-preview', getFoodImagePreview);
router.get('/suggestions', getFoodSuggestions);
router.get('/:id', getFoodPostById);
router.post(
  '/',
  protect,
  (req, res, next) => uploadFoodImages(req, res, next),
  [
    body('title').notEmpty().withMessage('title is required'),
    body('description').notEmpty().withMessage('description is required'),
    body('quantityValue').notEmpty().withMessage('quantityValue is required'),
    body('location')
      .custom((value, { req }) => Boolean(value || req.body.address || req.body.pickupAddress))
      .withMessage('location is required'),
    body('expiresAt').notEmpty().withMessage('expiresAt is required'),
  ],
  validateRequest,
  createFoodPost,
);
router.put('/:id', protect, (req, res, next) => uploadFoodImages(req, res, next), updateFoodPost);
router.delete('/:id', protect, deleteFoodPost);
router.put('/:id/claim', protect, claimFoodPost);

export default router;
