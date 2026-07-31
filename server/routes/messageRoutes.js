import express from 'express';
import {
  createOrGetRoom,
  getMessagesForRoom,
  getMessageThreads,
  sendMessage,
} from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/threads', getMessageThreads);
router.get('/:roomId', getMessagesForRoom);
router.post('/rooms', createOrGetRoom);
router.post('/', sendMessage);

export default router;
