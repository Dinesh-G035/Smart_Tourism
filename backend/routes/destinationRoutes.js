import express from 'express';
import {
  getDestinations,
  getDestinationById,
  createDestination,
  updateDestination,
  deleteDestination,
  getAdminStats,
} from '../controllers/destinationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { adminOnly } from '../middleware/adminMiddleware.js';

const router = express.Router();

// Public destination endpoints
router.route('/')
  .get(getDestinations)
  .post(protect, adminOnly, createDestination);

// Admin dashboard statistics endpoint
router.route('/admin/stats')
  .get(protect, adminOnly, getAdminStats);

router.route('/:id')
  .get(getDestinationById)
  .put(protect, adminOnly, updateDestination)
  .delete(protect, adminOnly, deleteDestination);

export default router;
