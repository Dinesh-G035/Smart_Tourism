import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Search, 
  MapPin, 
  Sparkles, 
  Compass, 
  ShieldCheck, 
  Cpu, 
  Radio, 
  TrendingUp, 
  ArrowRight,
  ChevronRight,
  Palmtree,
  Landmark,
  Mountain,
  Trees,
  Footprints,
  CalendarDays
} from 'lucide-react';
import api from '../services/api';
import DestinationCard from '../components/DestinationCard';

const categories = [
  { name: 'Temples', icon: Landmark, color: 'from-amber-500 to-orange-500', count: 'Heritage & Spiritual' },
  { name: 'Hill Stations', icon: Mountain, color: 'from-emerald-500 to-teal-600', count: 'Western Ghats Retreats' },
  { name: 'Beaches', icon: Palmtree, color: 'from-cyan-500 to-blue-600', count: 'Coastal Promenades' },
  { name: 'Historical Places', icon: Landmark, color: 'from-purple-500 to-indigo-600', count: 'UNESCO World Heritage' },
  { name: 'Wildlife', icon: Trees, color: 'from-lime-500 to-emerald-600', count: 'Sanctuaries & Safaris' },
  { name: 'Cultural Places', icon: Footprints, color: 'from-rose-500 to-pink-600', count: 'Arts, Food & Mansions' },
  { name: 'Nature', icon: Trees, color: 'from-teal-500 to-emerald-700', count: 'Waterfalls & Valleys' },
  { name: 'Festivals/Events', icon: CalendarDays, color: 'from-orange-500 to-rose-600', count: 'Vibrant Celebrations' },
];

const Home = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [featuredDestinations, setFeaturedDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const res = await api.get('/destinations?featured=true');
        if (res.data.success) {
          setFeaturedDestinations(res.data.destinations.slice(0, 6));
        }
      } catch (err) {
        console.error('Error loading featured places:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchFeatured();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/destinations?search=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate('/destinations');
    }
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative min-h-[580px] flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white overflow-hidden py-20 px-4 sm:px-6 lg:px-8">
        {/* Background decorative glows */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-brand-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-5xl mx-auto text-center space-y-8">
          {/* Phase Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-xs font-semibold text-brand-300">
            <Sparkles className="w-3.5 h-3.5 text-brand-400 animate-pulse" />
            <span>AI-Based Smart Tourism Platform • Tamil Nadu</span>
          </div>

          {/* Main Title */}
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight sm:leading-tight">
            Intelligent Travel, Crowd Awareness &{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-300 via-emerald-400 to-cyan-300">
              Tourist Safety
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-300 font-normal leading-relaxed">
            Discover Tamil Nadu's iconic heritage, hill stations, and coastal sanctuaries with modern travel discovery—engineered for seamless integration with upcoming AI crowd forecasting and IoT monitoring.
          </p>

          {/* Search Bar Form */}
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-3xl mx-auto p-2 sm:p-2.5 bg-white/95 rounded-2xl shadow-2xl backdrop-blur-md flex flex-col sm:flex-row items-center gap-2 border border-white/20"
          >
            <div className="flex items-center gap-3 px-3 py-2 sm:py-0 w-full sm:w-auto sm:flex-grow">
              <Search className="w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Madurai, Ooty, Mahabalipuram, Temples..."
                className="w-full bg-transparent border-none text-slate-900 placeholder:text-slate-400 text-sm sm:text-base focus:outline-hidden"
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md transition-all flex items-center justify-center gap-2 shrink-0"
            >
              <span>Explore Places</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
            <span className="text-slate-400">Popular:</span>
            {['Meenakshi Temple', 'Ooty', 'Mahabalipuram', 'Kodaikanal', 'Dhanushkodi'].map((place) => (
              <button
                key={place}
                onClick={() => navigate(`/destinations?search=${encodeURIComponent(place)}`)}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10 transition-colors"
              >
                {place}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Key Foundation Stats */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-md flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900">14+</div>
              <div className="text-xs text-slate-500 font-medium">Tamil Nadu Places</div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-md flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900">8</div>
              <div className="text-xs text-slate-500 font-medium">Tourism Categories</div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-md flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900">Review 0</div>
              <div className="text-xs text-slate-500 font-medium">30% Core Foundation</div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-md flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900">Safety Ready</div>
              <div className="text-xs text-slate-500 font-medium">AI & IoT Architecture</div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600">
              <Sparkles className="w-4 h-4" />
              <span>Handpicked Destinations</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Featured Tamil Nadu Attractions
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Explore timeless architectural marvels, misty hills, and pristine coastlines.
            </p>
          </div>

          <Link
            to="/destinations"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 group"
          >
            <span>View All Destinations</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 bg-slate-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredDestinations.map((destination) => (
              <DestinationCard key={destination._id} destination={destination} />
            ))}
          </div>
        )}
      </section>

      {/* Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600">
            <Compass className="w-4 h-4" />
            <span>Discover by Experience</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Tourism Categories
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.name}
                to={`/destinations?category=${encodeURIComponent(cat.name)}`}
                className="group p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-brand-300 hover:shadow-lg transition-all flex flex-col justify-between"
              >
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${cat.color} text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div className="mt-4">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{cat.count}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Project Vision & Roadmap Callout (Review 0 - 6) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 text-white border border-slate-700 shadow-xl space-y-8">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold uppercase tracking-wider">
              Project Architecture
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Progressive Multi-Review Development Roadmap
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              This final-year project is structured into distinct engineering milestones. Review 0 establishes the functional MERN core and authentic destination management foundation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-800/90 border-2 border-emerald-500 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-400">Review 0 (Current)</span>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded font-semibold">Active • 30%</span>
              </div>
              <p className="text-slate-300">
                MERN stack core, JWT authentication, Tourist & Admin dashboards, Destination CRUD, search/filter, and favorites.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-2 opacity-80">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Review 1</span>
                <span className="px-2 py-0.5 bg-slate-700 text-slate-300 rounded font-semibold">Next Phase</span>
              </div>
              <p className="text-slate-400">
                Python FastAPI microservice, Scikit-learn crowd forecasting models, historical tourist volume analysis.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-2 opacity-80">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Review 2</span>
                <span className="px-2 py-0.5 bg-slate-700 text-slate-300 rounded font-semibold">Hardware</span>
              </div>
              <p className="text-slate-400">
                ESP32 microcontrollers with bidirectional IR sensors for live entry/exit gate visitor tracking.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-2 opacity-80">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Review 3</span>
                <span className="px-2 py-0.5 bg-slate-700 text-slate-300 rounded font-semibold">Safety</span>
              </div>
              <p className="text-slate-400">
                Automated SOS distress beacons, geo-fencing danger alerts, and tourist security response dispatcher.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-2 opacity-80">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Review 4</span>
                <span className="px-2 py-0.5 bg-slate-700 text-slate-300 rounded font-semibold">AI Recommender</span>
              </div>
              <p className="text-slate-400">
                Smart itinerary optimizer suggesting alternative less-crowded attractions based on real-time density.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-2 opacity-80">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Review 5 & 6</span>
                <span className="px-2 py-0.5 bg-slate-700 text-slate-300 rounded font-semibold">Final Polish</span>
              </div>
              <p className="text-slate-400">
                Weather & traffic live integration, service provider portals, secure booking, and system deployment.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
