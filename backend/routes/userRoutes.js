import express from 'express';
import {
  getProfile,
  updateProfile,
  getFavorites,
  addFavorite,
  removeFavorite,
  getAllUsers,
} from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';
import { adminOnly } from '../middleware/adminMiddleware.js';

const router = express.Router();

// User profile
router.route('/profile')
  .get(protect, getProfile)
  .put(protect, updateProfile);

// Favorites management
router.route('/favorites')
  .get(protect, getFavorites);

router.route('/favorites/:destinationId')
  .post(protect, addFavorite)
  .delete(protect, removeFavorite);

// Admin user management
router.route('/')
  .get(protect, adminOnly, getAllUsers);

export default router;
