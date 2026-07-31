import express from 'express';
import {
  createVolunteer,
  deleteVolunteer,
  getAllVolunteers,
  getVolunteerById,
  updateVolunteer,
} from '../controllers/volunteerController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getAllVolunteers);
router.get('/:id', getVolunteerById);
router.post('/', createVolunteer);
router.put('/:id', protect, updateVolunteer);
router.delete('/:id', protect, deleteVolunteer);

export default router;
