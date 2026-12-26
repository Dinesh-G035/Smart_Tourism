import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Destination from '../models/Destination.js';

dotenv.config();

const sampleDestinations = [
  {
    name: 'Meenakshi Amman Temple',
    description: 'A historic Hindu temple located on the southern bank of the Vaigai River in the temple city of Madurai, Tamil Nadu. Dedicated to Thirukamikam Meenakshi (a form of Parvati) and Sundareswarar (a form of Shiva), the temple is famed for its monumental gopurams decorated with thousands of colorful mythological figures.',
    category: 'Temples',
    district: 'Madurai',
    address: 'Madurai Main, Madurai, Tamil Nadu 625001',
    latitude: 9.9195,
    longitude: 78.1193,
    image: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1609766418204-94aae0ecfddc?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1621847468516-1ed5d0df56fe?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Shoe Counter', 'Drinking Water', 'Cloak Room', 'Guided Tours', 'Wheelchair Access'],
    openingInfo: '5:00 AM - 12:30 PM & 4:00 PM - 9:30 PM',
    bestTimeToVisit: 'October to March',
    entryFee: 'Free Entry / Special Darshan: ₹100',
    featured: true,
  },
  {
    name: 'Brihadisvara Temple (Big Temple)',
    description: 'A monumental UNESCO World Heritage Site built by Emperor Raja Raja Chola I between 1003 and 1010 AD. Known as the Peruvudaiyar Kovil, it is one of the largest Hindu temples and exemplary of fully realized Dravidian architecture featuring an 80-tonne granite capstone atop its vimana tower.',
    category: 'Historical Places',
    district: 'Thanjavur',
    address: 'Membalam Rd, Balaganapathy Nagar, Thanjavur, Tamil Nadu 613007',
    latitude: 10.7828,
    longitude: 79.1318,
    image: 'https://images.unsplash.com/photo-1600100397608-f010e0881b77?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1600100397608-f010e0881b77?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['ASI Audio Guide', 'Parking', 'Information Desk', 'Restrooms', 'Garden Walkways'],
    openingInfo: '6:00 AM - 12:30 PM & 4:00 PM - 8:30 PM',
    bestTimeToVisit: 'November to February',
    entryFee: 'Free Entry',
    featured: true,
  },
  {
    name: 'Group of Monuments at Mahabalipuram',
    description: 'A UNESCO World Heritage sanctuary comprising 7th and 8th-century Pallava dynasty rock sanctuaries including the famous Shore Temple facing the Bay of Bengal, Pancha Rathas monolithic rock chariots, and the monumental relief carving "Descent of the Ganges".',
    category: 'Historical Places',
    district: 'Chengalpattu',
    address: 'Shore Temple Rd, Mahabalipuram, Tamil Nadu 603104',
    latitude: 12.6169,
    longitude: 80.1928,
    image: 'https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1616423640778-28d1b53229bd?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Parking', 'Souvenir Stalls', 'Tourist Guides', 'Cafeteria', 'Restrooms'],
    openingInfo: '6:00 AM - 6:00 PM',
    bestTimeToVisit: 'October to March',
    entryFee: '₹40 for Indians / ₹600 for Foreign Tourists',
    featured: true,
  },
  {
    name: 'Nilgiri Mountain Railway & Ooty',
    description: 'Built by the British in 1908 and designated a UNESCO World Heritage Site, this historic steam rack-railway ascends through dense Nilgiri mountain forests, lush tea estates, and 16 tunnels, connecting Mettupalayam to the queen of hill stations, Ooty.',
    category: 'Hill Stations',
    district: 'Nilgiris',
    address: 'Ooty Railway Station, Udhagamandalam, Tamil Nadu 643001',
    latitude: 11.4102,
    longitude: 76.6950,
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Heritage Station Waiting Room', 'Tea Stalls', 'Parking', 'Luggage Cloakroom'],
    openingInfo: '7:00 AM - 6:30 PM (Train schedules vary)',
    bestTimeToVisit: 'March to June & September to November',
    entryFee: 'Train Fare: ₹30 to ₹205',
    featured: true,
  },
  {
    name: 'Kodaikanal Star Lake & Coakers Walk',
    description: 'A serene man-made star-shaped lake situated at an elevation of 2,285 meters amidst scenic palani hills. Boating, horse riding along the perimeter, cycling, and taking panoramic walking trails along Coaker\'s Walk offer pristine misty valley views.',
    category: 'Hill Stations',
    district: 'Dindigul',
    address: 'Kodaikanal Lake, Kodaikanal, Tamil Nadu 624101',
    latitude: 10.2381,
    longitude: 77.4892,
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Boating Club', 'Bicycle Rental', 'Horse Riding', 'Eateries', 'Parking'],
    openingInfo: '6:00 AM - 7:00 PM (Boating till 5:30 PM)',
    bestTimeToVisit: 'September to May',
    entryFee: 'Free Lake Entry / Boating ₹150 - ₹350',
    featured: true,
  },
  {
    name: 'Dhanushkodi Ghost Town & Beach',
    description: 'An abandoned historic coastal town on Pamban Island at the south-eastern tip of India, surrounded by the Gulf of Mannar and Palk Strait. Destroyed during the 1964 cyclone, the windswept ruins, Arichal Munai viewpoint, and convergence of oceans make it an extraordinary site.',
    category: 'Beaches',
    district: 'Ramanathapuram',
    address: 'Dhanushkodi Point, Rameswaram, Tamil Nadu 623526',
    latitude: 9.1764,
    longitude: 79.4187,
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['4x4 Safari Jeeps', 'Scenic Highway Drive', 'Seafood Shacks', 'Rest Areas'],
    openingInfo: '6:00 AM - 5:00 PM (Restricted after sunset for safety)',
    bestTimeToVisit: 'October to April',
    entryFee: 'Free Entry',
    featured: true,
  },
  {
    name: 'Mudumalai Tiger Reserve & Wildlife Sanctuary',
    description: 'Located in the northwestern Nilgiri hills sharing borders with Kerala and Karnataka. Home to Bengal tigers, Indian elephants, leopards, gaur, and over 200 bird species. Features guided jungle safaris and the Asian Elephant Care Center at Theppakadu.',
    category: 'Wildlife',
    district: 'Nilgiris',
    address: 'Theppakadu, Mudumalai, Gudalur, Tamil Nadu 643211',
    latitude: 11.5833,
    longitude: 76.5333,
    image: 'https://images.unsplash.com/photo-1534567153574-2b12153a87f0?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1534567153574-2b12153a87f0?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Forest Safari Vans', 'Elephant Camp', 'Nature Interpretation Center', 'Restrooms', 'Parking'],
    openingInfo: 'Safari Timings: 6:00 AM - 10:00 AM & 2:00 PM - 6:00 PM',
    bestTimeToVisit: 'October to May',
    entryFee: 'Sanctuary Entry: ₹30 / Bus Safari: ₹350',
    featured: false,
  },
  {
    name: 'Marina Beach & Promenade',
    description: 'One of the world\'s longest natural urban beaches spanning 13 km along the Bay of Bengal in Chennai. Known for its lively evening breeze, historical statues commemorating Tamil literary icons, ice cream stalls, lighthouse with panoramic sea elevator, and local street snacks.',
    category: 'Beaches',
    district: 'Chennai',
    address: 'Kamarajar Salai, Triplicane, Chennai, Tamil Nadu 600005',
    latitude: 13.0500,
    longitude: 80.2824,
    image: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Lighthouse Observation Deck', 'Promenade Walking Track', 'Police Patrol Booths', 'Street Food'],
    openingInfo: 'Open 24 Hours (Lighthouse: 10:00 AM - 1:00 PM & 3:00 PM - 5:00 PM, closed Mon)',
    bestTimeToVisit: 'November to February',
    entryFee: 'Free Beach Access / Lighthouse: ₹20',
    featured: false,
  },
  {
    name: 'Hogenakkal Waterfalls',
    description: 'Often referred to as the "Niagara Falls of India", where the Kaveri river forks into multiple streams tumbling through carbonatite rocks. Famous for traditional circular basket-boat (coracle) rides, fresh river-fish delicacies, and medicinal herb-oil massages.',
    category: 'Nature',
    district: 'Dharmapuri',
    address: 'Hogenakkal, Pennagaram Taluk, Dharmapuri, Tamil Nadu 636810',
    latitude: 12.1182,
    longitude: 77.7780,
    image: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Coracle Boating', 'Dressing Rooms', 'Watch Tower', 'Life Jackets', 'Fish Food Court'],
    openingInfo: '8:00 AM - 5:30 PM',
    bestTimeToVisit: 'July to October (Post-Monsoon)',
    entryFee: 'Free Entry / Coracle Ride: ₹750 per boat',
    featured: false,
  },
  {
    name: 'Kanyakumari Sunrise Point & Vivekananda Rock',
    description: 'The southernmost tip of mainland India, where the Indian Ocean, Arabian Sea, and Bay of Bengal converge (Triveni Sangam). Features the majestic Vivekananda Rock Memorial built on an offshore island and the towering 133-foot stone statue of philosopher-poet Thiruvalluvar.',
    category: 'Cultural Places',
    district: 'Kanyakumari',
    address: 'Kanyakumari Beach Rd, Kanyakumari, Tamil Nadu 629702',
    latitude: 8.0780,
    longitude: 77.5550,
    image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Ferry Service', 'Sunset/Sunrise Viewing Deck', 'Cloakroom', 'Auditorium', 'Souvenir Shops'],
    openingInfo: 'Memorial Ferry: 8:00 AM - 4:00 PM / Sunrise Point: 5:00 AM - 7:00 PM',
    bestTimeToVisit: 'October to March',
    entryFee: 'Ferry Ticket: ₹50 / Memorial Entry: ₹20',
    featured: true,
  },
  {
    name: 'Chettinad Heritage Mansions & Culture',
    description: 'A cultural region celebrated for its palatial 19th-century Chettiar merchant mansions built with Burmese teak, Italian marble, and Belgian glass, along with world-renowned spicy Chettinad culinary traditions and handmade Athangudi patterned floor tiles.',
    category: 'Cultural Places',
    district: 'Sivaganga',
    address: 'Kanadukathan, Karaikudi, Sivaganga, Tamil Nadu 630103',
    latitude: 10.1747,
    longitude: 78.7844,
    image: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Heritage Home Stays', 'Traditional Dining Halls', 'Guided Mansion Walk', 'Tile Factory Demo'],
    openingInfo: '9:00 AM - 6:00 PM',
    bestTimeToVisit: 'October to March',
    entryFee: 'Mansion Tour: ₹50 - ₹100',
    featured: false,
  },
  {
    name: 'Courtallam Main Waterfalls (Spa of South India)',
    description: 'Famous perennial waterfalls cascading over the Western Ghats mountain range in Tenkasi district. The waters pass through rich ayurvedic herb forests, earning it the moniker "Natural Spa of South India", attracting wellness tourists seeking natural medicinal bath experiences.',
    category: 'Nature',
    district: 'Tenkasi',
    address: 'Courtallam, Tenkasi, Tamil Nadu 627802',
    latitude: 8.9304,
    longitude: 77.2690,
    image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Bathing Enclosures', 'Police Safety Guards', 'Changing Rooms', 'Ayurvedic Clinics', 'Parking'],
    openingInfo: '6:00 AM - 7:00 PM (Subject to water flow safety levels)',
    bestTimeToVisit: 'June to September (Southwest Monsoon season)',
    entryFee: 'Free Entry',
    featured: false,
  },
  {
    name: 'Madurai Chithirai Festival Ground',
    description: 'The world-famous annual Chithirai Thiruvizha festival celebrating the celestial wedding of Goddess Meenakshi and Lord Sundareswarar, followed by Lord Alagar\'s iconic golden horse journey into the Vaigai River, drawing over one million cultural and festive visitors.',
    category: 'Festivals/Events',
    district: 'Madurai',
    address: 'Vaigai River Bed & Goripalayam, Madurai, Tamil Nadu 625002',
    latitude: 9.9325,
    longitude: 78.1287,
    image: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Crowd Management Corridors', 'First Aid Booths', 'Information Centers', 'Water Distribution'],
    openingInfo: 'Annual Event: Mid-April to Early May (Chithirai Tamil Month)',
    bestTimeToVisit: 'April - May during Chithirai Festival',
    entryFee: 'Free Public Event',
    featured: false,
  },
  {
    name: 'Anamalai Tiger Reserve & Topslip',
    description: 'A pristine tropical rainforest wilderness in the Anamalai Hills of Coimbatore district. Known for teak forests, diverse flora, lion-tailed macaques, Nilgiri tahr, and controlled ecotourism vehicle safaris through Elephant Camp Topslip.',
    category: 'Wildlife',
    district: 'Coimbatore',
    address: 'Pollachi Taluk, Anamalai Hills, Coimbatore, Tamil Nadu 642140',
    latitude: 10.4682,
    longitude: 76.8375,
    image: 'https://images.unsplash.com/photo-1575550959106-5a7defe28b56?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1575550959106-5a7defe28b56?auto=format&fit=crop&w=1200&q=80'
    ],
    facilities: ['Forest Department Cottages', 'Eco Safari Vans', 'Elephant Care Camp', 'Trek Guides'],
    openingInfo: 'Entry Permit: 7:00 AM - 4:00 PM (Safaris: 7:00 AM - 10:00 AM & 3:00 PM - 5:00 PM)',
    bestTimeToVisit: 'October to March',
    entryFee: 'Permit: ₹50 / Vehicle: ₹100',
    featured: false,
  }
];

const seedData = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_tourism_db';
    await mongoose.connect(mongoUri);
    console.log('MongoDB connected for seeding...');

    // Clear existing data
    await Destination.deleteMany({});
    await User.deleteMany({});
    console.log('Cleared existing Destination and User collections.');

    // Seed Destinations
    const createdDestinations = await Destination.insertMany(sampleDestinations);
    console.log(`Seeded ${createdDestinations.length} Tamil Nadu tourist destinations.`);

    // Create Admin User
    const adminUser = await User.create({
      name: 'System Administrator',
      email: 'admin@smarttourism.com',
      phone: '+91 98765 43210',
      password: 'admin123',
      role: 'admin',
      favorites: [],
    });

    // Create Tourist Demo User with sample favorites
    const touristUser = await User.create({
      name: 'Priya Sundaram',
      email: 'tourist@smarttourism.com',
      phone: '+91 94432 10987',
      password: 'tourist123',
      role: 'tourist',
      favorites: [
        createdDestinations[0]._id, // Meenakshi Temple
        createdDestinations[3]._id, // Ooty
        createdDestinations[9]._id, // Kanyakumari
      ],
    });

    console.log('Demo Users Seeded Successfully:');
    console.log(`- Admin: ${adminUser.email} (Password: admin123) [Role: admin]`);
    console.log(`- Tourist: ${touristUser.email} (Password: tourist123) [Role: tourist, Favorites: 3]`);

    console.log('Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error during data seeding:', error);
    process.exit(1);
  }
};

seedData();
