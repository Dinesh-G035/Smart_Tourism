import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  MapPin, 
  Heart, 
  ShieldCheck, 
  PlusCircle, 
  Layers, 
  Compass, 
  ArrowRight,
  TrendingUp,
  Landmark,
  Calendar,
  AlertCircle
} from 'lucide-react';
import api from '../services/api';
import StatCard from '../components/StatCard';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAdminStats = async () => {
      try {
        const res = await api.get('/destinations/admin/stats');
        if (res.data.success) {
          setStats(res.data.stats);
        }
      } catch (err) {
        console.error('Error fetching admin statistics:', err);
        setError('Failed to load admin statistics');
      } finally {
        setLoading(false);
      }
    };

    fetchAdminStats();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="h-8 w-60 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 bg-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl border border-slate-200 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-xl font-bold text-slate-900">Dashboard Unavailable</h3>
        <p className="text-sm text-slate-500">{error || 'Could not load statistics.'}</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Admin Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Administrator Control Center</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Smart Tourism Overview
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            System metrics, tourist activity, and destination repository management
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/destinations"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Manage Destinations</span>
          </Link>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Users className="w-4 h-4" />
            <span>View Users</span>
          </Link>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Destinations"
          value={stats.totalDestinations}
          subtitle="Active Tamil Nadu places"
          icon={MapPin}
          color="emerald"
        />
        <StatCard
          title="Registered Tourists"
          value={stats.totalTourists}
          subtitle="Tourist accounts"
          icon={Users}
          color="indigo"
        />
        <StatCard
          title="Total Wishlist Saves"
          value={stats.totalFavorites}
          subtitle="Bookmarks saved across users"
          icon={Heart}
          color="rose"
        />
        <StatCard
          title="Total Platform Users"
          value={stats.totalUsers}
          subtitle={`${stats.totalAdmins} Admin(s)`}
          icon={ShieldCheck}
          color="amber"
        />
      </div>

      {/* Category Breakdown & Districts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Category Breakdown */}
        <div className="lg:col-span-2 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">Destinations by Category</h3>
            <span className="text-xs text-slate-400 font-medium">8 Categories</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.categoryStats?.map((cat) => (
              <div
                key={cat._id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between"
              >
                <span className="text-xs font-semibold text-slate-600 truncate">{cat._id}</span>
                <span className="text-2xl font-extrabold text-slate-900 mt-2">{cat.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Districts */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="text-lg font-bold text-slate-900">Top Districts Covered</h3>
          <div className="space-y-3">
            {stats.districtStats?.map((dist) => (
              <div
                key={dist._id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs"
              >
                <span className="font-semibold text-slate-700">{dist._id}</span>
                <span className="px-2 py-0.5 rounded-md bg-brand-100 text-brand-800 font-bold">
                  {dist.count} place{dist.count > 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Destinations & Recent Registered Users */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Destinations */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">Recently Added Places</h3>
            <Link to="/admin/destinations" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
              Manage All
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {stats.recentDestinations?.map((place) => (
              <div key={place._id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={place.image}
                    alt=""
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{place.name}</div>
                    <div className="text-xs text-slate-500">
                      {place.district} • <span className="text-brand-600">{place.category}</span>
                    </div>
                  </div>
                </div>
                <Link
                  to={`/destinations/${place._id}`}
                  className="text-xs text-slate-400 hover:text-brand-600 shrink-0 font-medium"
                >
                  View
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Registered Tourists */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">Recently Registered Tourists</h3>
            <Link to="/admin/users" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
              Manage Users
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {stats.recentTourists?.map((tourist) => (
              <div key={tourist._id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center text-sm shrink-0">
                    {tourist.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{tourist.name}</div>
                    <div className="text-xs text-slate-500">{tourist.email}</div>
                  </div>
                </div>
                <span className="text-xs text-slate-400 font-medium shrink-0">
                  {tourist.favorites ? tourist.favorites.length : 0} saved
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
