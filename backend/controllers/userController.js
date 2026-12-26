import User from '../models/User.js';
import Destination from '../models/Destination.js';

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('favorites');
    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.name = req.body.name || user.name;
    user.phone = req.body.phone !== undefined ? req.body.phone : user.phone;

    if (req.body.password) {
      if (req.body.password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters',
        });
      }
      user.password = req.body.password;
    }

    const updatedUser = await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        role: updatedUser.role,
        favorites: updatedUser.favorites,
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user favorite destinations
// @route   GET /api/users/favorites
// @access  Private
export const getFavorites = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('favorites');
    res.status(200).json({
      success: true,
      count: user.favorites.length,
      favorites: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add destination to favorites
// @route   POST /api/users/favorites/:destinationId
// @access  Private
export const addFavorite = async (req, res, next) => {
  try {
    const { destinationId } = req.params;

    const destination = await Destination.findById(destinationId);
    if (!destination) {
      return res.status(404).json({
        success: false,
        message: 'Destination not found',
      });
    }

    const user = await User.findById(req.user._id);

    // Check if already in favorites
    const isFavorited = user.favorites.some(
      (fav) => fav.toString() === destinationId
    );

    if (isFavorited) {
      return res.status(400).json({
        success: false,
        message: 'Destination is already saved in favorites',
        favorites: user.favorites,
      });
    }

    user.favorites.push(destinationId);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Destination added to favorites',
      favorites: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove destination from favorites
// @route   DELETE /api/users/favorites/:destinationId
// @access  Private
export const removeFavorite = async (req, res, next) => {
  try {
    const { destinationId } = req.params;

    const user = await User.findById(req.user._id);

    user.favorites = user.favorites.filter(
      (fav) => fav.toString() !== destinationId
    );

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Destination removed from favorites',
      favorites: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users (Admin only)
// @route   GET /api/users
// @access  Private/Admin
export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    
    // Add count of favorites for each user
    const usersWithStats = users.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      favoritesCount: u.favorites ? u.favorites.length : 0,
      createdAt: u.createdAt,
    }));

    res.status(200).json({
      success: true,
      count: usersWithStats.length,
      users: usersWithStats,
    });
  } catch (error) {
    next(error);
  }
};
