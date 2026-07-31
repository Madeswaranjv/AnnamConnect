import express from 'express';
import { getAllMessages, submitContactForm } from '../controllers/contactController.js';
import { adminOnly, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', submitContactForm);
router.get('/', protect, adminOnly, getAllMessages);

export default router;
