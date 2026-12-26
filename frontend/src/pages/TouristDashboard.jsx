import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Compass, 
  Heart, 
  Search, 
  MapPin, 
  User, 
  Sparkles, 
  ArrowRight, 
  Layers, 
  ShieldCheck, 
  Clock,
  Cpu
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import DestinationCard from '../components/DestinationCard';
import StatCard from '../components/StatCard';

const TouristDashboard = () => {
  const { user } = useAuth();
  const [favoritePlaces, setFavoritePlaces] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [favRes, destRes] = await Promise.all([
          api.get('/users/favorites'),
          api.get('/destinations?featured=true'),
        ]);

        if (favRes.data.success) {
          setFavoritePlaces(favRes.data.favorites || []);
        }
        if (destRes.data.success) {
          setRecommended(destRes.data.destinations.slice(0, 3));
        }
      } catch (err) {
        console.error('Error fetching tourist dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/destinations?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/destinations');
    }
  };

  const handleFavoriteChange = (destId, action) => {
    if (action === 'removed') {
      setFavoritePlaces((prev) => prev.filter((p) => p._id !== destId));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Welcome Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-br from-brand-700 via-emerald-800 to-slate-900 text-white p-8 sm:p-12 overflow-hidden shadow-xl">
        <div className="absolute -top-20 -right-20 w-80 h-80 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-200 border border-white/15 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tourist Discovery Hub</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Vanakkam, {user?.name || 'Explorer'}! 👋
          </h1>
          <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
            Welcome to your smart tourism portal. Search destinations across Tamil Nadu, manage your travel wishlist, and stay tuned for real-time crowd alerts.
          </p>

          {/* Quick Search Form */}
          <form
            onSubmit={handleSearchSubmit}
            className="pt-2 flex flex-col sm:flex-row items-center gap-2 max-w-xl"
          >
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search places by name or district..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-emerald-400 shadow-md"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shrink-0 shadow-md transition-all"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatCard
          title="Saved Destinations"
          value={favoritePlaces.length}
          subtitle="Items in your wishlist"
          icon={Heart}
          color="rose"
        />
        <StatCard
          title="Available Destinations"
          value="14+"
          subtitle="Explore across Tamil Nadu"
          icon={Compass}
          color="emerald"
        />
        <StatCard
          title="Crowd Safety Status"
          value="Normal"
          subtitle="AI monitoring ready for Review 1"
          icon={ShieldCheck}
          color="cyan"
        />
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/destinations"
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-brand-500 hover:shadow-md transition-all group flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-brand-50 text-brand-600 group-hover:scale-105 transition-transform">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm">Explore All Places</div>
              <div className="text-xs text-slate-500">Filter by category & district</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600 group-hover:translate-x-1 transition-all" />
        </Link>

        <Link
          to="/favorites"
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-rose-400 hover:shadow-md transition-all group flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600 group-hover:scale-105 transition-transform">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm">My Wishlist</div>
              <div className="text-xs text-slate-500">{favoritePlaces.length} destinations saved</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 group-hover:translate-x-1 transition-all" />
        </Link>

        <Link
          to="/profile"
          className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-indigo-400 hover:shadow-md transition-all group flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition-transform">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm">Manage Profile</div>
              <div className="text-xs text-slate-500">Account settings & info</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
        </Link>
      </div>

      {/* Saved Favorites Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Your Saved Favorites</h2>
            <p className="text-xs text-slate-500 mt-0.5">Quick access to the places you have bookmarked</p>
          </div>
          <Link to="/favorites" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
            View All ({favoritePlaces.length})
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 bg-slate-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : favoritePlaces.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 space-y-3">
            <Heart className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-800 text-sm">No saved favorites yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Click the heart icon on any destination card to save places to your personal travel wishlist.
            </p>
            <Link
              to="/destinations"
              className="inline-block px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold hover:bg-brand-700"
            >
              Discover Destinations
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {favoritePlaces.slice(0, 3).map((destination) => (
              <DestinationCard
                key={destination._id}
                destination={destination}
                onFavoriteChange={handleFavoriteChange}
              />
            ))}
          </div>
        )}
      </div>

      {/* FUTURE MODULE PHASE NOTICE */}
      <div className="p-6 rounded-3xl bg-slate-900 text-white border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold uppercase tracking-wider">
            <Cpu className="w-3.5 h-3.5" />
            <span>AI Predictive System Notice</span>
          </div>
          <h3 className="text-lg font-bold">
            Real-Time AI Crowd Predictions & Smart Re-routing
          </h3>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            AI Crowd volume predictions, hourly density charts, and automated less-crowded alternative routes are part of <strong>Review 1 & Review 4</strong>. Review 0 provides the stable data foundation.
          </p>
        </div>

        <span className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-emerald-400 whitespace-nowrap">
          Phase 1 Active (30%)
        </span>
      </div>
    </div>
  );
};

export default TouristDashboard;
