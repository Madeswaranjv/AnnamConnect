import express from 'express';
import { getAnalyticsOverview, getUserAnalytics } from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/overview', getAnalyticsOverview);
router.get('/user/:id', protect, getUserAnalytics);

export default router;
