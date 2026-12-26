import Destination from '../models/Destination.js';
import User from '../models/User.js';

// @desc    Get all destinations with optional search and filters
// @route   GET /api/destinations
// @access  Public
export const getDestinations = async (req, res, next) => {
  try {
    const { search, category, district, featured, sort } = req.query;
    const query = {};

    // Search query matches name, district, description, or address
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { district: searchRegex },
        { description: searchRegex },
        { address: searchRegex },
      ];
    }

    // Category filter
    if (category && category !== 'All') {
      query.category = category;
    }

    // District filter
    if (district && district !== 'All') {
      query.district = district;
    }

    // Featured filter
    if (featured === 'true') {
      query.featured = true;
    }

    // Sorting
    let sortOption = { createdAt: -1 };
    if (sort === 'name-asc') sortOption = { name: 1 };
    if (sort === 'name-desc') sortOption = { name: -1 };
    if (sort === 'newest') sortOption = { createdAt: -1 };

    const destinations = await Destination.find(query).sort(sortOption);

    // Get unique categories and districts for frontend filter dropdowns
    const allDistricts = await Destination.distinct('district');
    const allCategories = await Destination.distinct('category');

    res.status(200).json({
      success: true,
      count: destinations.length,
      districts: allDistricts.sort(),
      categories: allCategories.sort(),
      destinations,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single destination by ID
// @route   GET /api/destinations/:id
// @access  Public
export const getDestinationById = async (req, res, next) => {
  try {
    const destination = await Destination.findById(req.params.id);

    if (!destination) {
      return res.status(404).json({
        success: false,
        message: 'Destination not found',
      });
    }

    // Also get nearby attractions or same category suggestions
    const nearby = await Destination.find({
      _id: { $ne: destination._id },
      $or: [
        { district: destination.district },
        { category: destination.category },
      ],
    }).limit(3);

    res.status(200).json({
      success: true,
      destination,
      nearby,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new destination
// @route   POST /api/destinations
// @access  Private/Admin
export const createDestination = async (req, res, next) => {
  try {
    const {
      name,
      description,
      category,
      district,
      address,
      latitude,
      longitude,
      image,
      images,
      facilities,
      openingInfo,
      bestTimeToVisit,
      entryFee,
      featured,
    } = req.body;

    if (!name || !description || !category || !district || !address || latitude === undefined || longitude === undefined || !image) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all mandatory destination fields',
      });
    }

    // Process facilities array
    let facilitiesArray = [];
    if (Array.isArray(facilities)) {
      facilitiesArray = facilities;
    } else if (typeof facilities === 'string' && facilities.trim() !== '') {
      facilitiesArray = facilities.split(',').map((f) => f.trim()).filter(Boolean);
    }

    // Process secondary images array
    let imagesArray = [];
    if (Array.isArray(images)) {
      imagesArray = images;
    } else if (typeof images === 'string' && images.trim() !== '') {
      imagesArray = images.split(',').map((img) => img.trim()).filter(Boolean);
    }

    const destination = await Destination.create({
      name,
      description,
      category,
      district,
      address,
      latitude: Number(latitude),
      longitude: Number(longitude),
      image,
      images: imagesArray.length > 0 ? imagesArray : [image],
      facilities: facilitiesArray,
      openingInfo: openingInfo || 'Open all days: 6:00 AM - 8:00 PM',
      bestTimeToVisit: bestTimeToVisit || 'October to March',
      entryFee: entryFee || 'Free Entry',
      featured: featured === true || featured === 'true',
    });

    res.status(201).json({
      success: true,
      message: 'Destination created successfully',
      destination,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update destination
// @route   PUT /api/destinations/:id
// @access  Private/Admin
export const updateDestination = async (req, res, next) => {
  try {
    let destination = await Destination.findById(req.params.id);

    if (!destination) {
      return res.status(404).json({
        success: false,
        message: 'Destination not found',
      });
    }

    const updateData = { ...req.body };

    // Process facilities if provided as string
    if (typeof updateData.facilities === 'string') {
      updateData.facilities = updateData.facilities
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean);
    }

    // Process images if provided as string
    if (typeof updateData.images === 'string') {
      updateData.images = updateData.images
        .split(',')
        .map((img) => img.trim())
        .filter(Boolean);
    }

    destination = await Destination.findByIdAndUpdate(
      req.params.id,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      success: true,
      message: 'Destination updated successfully',
      destination,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete destination
// @route   DELETE /api/destinations/:id
// @access  Private/Admin
export const deleteDestination = async (req, res, next) => {
  try {
    const destination = await Destination.findById(req.params.id);

    if (!destination) {
      return res.status(404).json({
        success: false,
        message: 'Destination not found',
      });
    }

    await destination.deleteOne();

    // Also pull deleted destination from all users' favorites
    await User.updateMany(
      { favorites: req.params.id },
      { $pull: { favorites: req.params.id } }
    );

    res.status(200).json({
      success: true,
      message: 'Destination deleted successfully and cleaned from user favorites',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Admin Dashboard Stats
// @route   GET /api/destinations/admin/stats
// @access  Private/Admin
export const getAdminStats = async (req, res, next) => {
  try {
    const totalDestinations = await Destination.countDocuments();
    const totalUsers = await User.countDocuments();
    const totalTourists = await User.countDocuments({ role: 'tourist' });
    const totalAdmins = await User.countDocuments({ role: 'admin' });

    // Calculate total favorites bookmarks across all users
    const users = await User.find().select('favorites');
    const totalFavorites = users.reduce(
      (acc, user) => acc + (user.favorites ? user.favorites.length : 0),
      0
    );

    // Group count by categories
    const categoryStats = await Destination.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    // Group count by districts
    const districtStats = await Destination.aggregate([
      { $group: { _id: '$district', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]);

    // Recent 5 destinations
    const recentDestinations = await Destination.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name category district image createdAt');

    // Recent 5 tourists
    const recentTourists = await User.find({ role: 'tourist' })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email phone createdAt favorites');

    res.status(200).json({
      success: true,
      stats: {
        totalDestinations,
        totalUsers,
        totalTourists,
        totalAdmins,
        totalFavorites,
        categoryStats,
        districtStats,
        recentDestinations,
        recentTourists,
      },
    });
  } catch (error) {
    next(error);
  }
};
