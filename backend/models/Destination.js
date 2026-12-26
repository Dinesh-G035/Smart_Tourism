import mongoose from 'mongoose';

const destinationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide destination name'],
      trim: true,
      maxlength: [100, 'Destination name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide destination description'],
    },
    category: {
      type: String,
      required: [true, 'Please select a category'],
      enum: [
        'Temples',
        'Beaches',
        'Hill Stations',
        'Wildlife',
        'Historical Places',
        'Cultural Places',
        'Nature',
        'Festivals/Events',
      ],
    },
    district: {
      type: String,
      required: [true, 'Please provide district name'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Please provide address'],
    },
    latitude: {
      type: Number,
      required: [true, 'Please provide latitude coordinate'],
    },
    longitude: {
      type: Number,
      required: [true, 'Please provide longitude coordinate'],
    },
    image: {
      type: String,
      required: [true, 'Please provide primary image URL'],
    },
    images: {
      type: [String],
      default: [],
    },
    facilities: {
      type: [String],
      default: [],
    },
    openingInfo: {
      type: String,
      default: 'Open all days: 6:00 AM - 8:00 PM',
    },
    bestTimeToVisit: {
      type: String,
      default: 'October to March',
    },
    entryFee: {
      type: String,
      default: 'Free Entry',
    },
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Destination = mongoose.model('Destination', destinationSchema);
export default Destination;
