import express from 'express';
import {
  getAdminContacts,
  getAdminFoodPosts,
  getAdminOverview,
  getAdminUsers,
  getAdminVolunteers,
  moderateFoodPost,
  replyAdminContact,
  updateAdminUser,
  updateAdminVolunteer,
} from '../controllers/adminController.js';
import { adminOnly, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, adminOnly);

router.get('/overview', getAdminOverview);
router.get('/users', getAdminUsers);
router.patch('/users/:id', updateAdminUser);
router.get('/food-posts', getAdminFoodPosts);
router.patch('/food-posts/:id', moderateFoodPost);
router.get('/volunteers', getAdminVolunteers);
router.patch('/volunteers/:id', updateAdminVolunteer);
router.get('/contacts', getAdminContacts);
router.patch('/contacts/:id/reply', replyAdminContact);

export default router;
