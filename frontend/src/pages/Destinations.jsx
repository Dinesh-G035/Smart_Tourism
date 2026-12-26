import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Filter, MapPin, X, SlidersHorizontal, RefreshCw } from 'lucide-react';
import api from '../services/api';
import DestinationCard from '../components/DestinationCard';

const ALL_CATEGORIES = [
  'All',
  'Temples',
  'Hill Stations',
  'Beaches',
  'Historical Places',
  'Wildlife',
  'Cultural Places',
  'Nature',
  'Festivals/Events',
];

const Destinations = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialCategory = searchParams.get('category') || 'All';
  const initialDistrict = searchParams.get('district') || 'All';

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [district, setDistrict] = useState(initialDistrict);
  const [sort, setSort] = useState('newest');

  const [destinations, setDestinations] = useState([]);
  const [districtsList, setDistrictsList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sync state with URL params
  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setCategory(searchParams.get('category') || 'All');
    setDistrict(searchParams.get('district') || 'All');
  }, [searchParams]);

  // Fetch destinations
  const fetchDestinations = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (category !== 'All') params.append('category', category);
      if (district !== 'All') params.append('district', district);
      if (sort) params.append('sort', sort);

      const res = await api.get(`/destinations?${params.toString()}`);
      if (res.data.success) {
        setDestinations(res.data.destinations);
        if (res.data.districts) {
          setDistrictsList(res.data.districts);
        }
      }
    } catch (err) {
      console.error('Error fetching destinations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDestinations();
  }, [category, district, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateUrlParams({ search, category, district });
    fetchDestinations();
  };

  const updateUrlParams = (newParams) => {
    const params = new URLSearchParams();
    if (newParams.search) params.set('search', newParams.search);
    if (newParams.category && newParams.category !== 'All') params.set('category', newParams.category);
    if (newParams.district && newParams.district !== 'All') params.set('district', newParams.district);
    setSearchParams(params);
  };

  const handleCategorySelect = (cat) => {
    setCategory(cat);
    updateUrlParams({ search, category: cat, district });
  };

  const handleDistrictChange = (dist) => {
    setDistrict(dist);
    updateUrlParams({ search, category, district: dist });
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setDistrict('All');
    setSort('newest');
    setSearchParams({});
  };

  const hasActiveFilters = search !== '' || category !== 'All' || district !== 'All';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Explore Tamil Nadu Destinations
        </h1>
        <p className="text-slate-600 text-sm sm:text-base">
          Browse through {destinations.length} verified destinations across cultural, spiritual, and nature tourism categories.
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-grow">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by destination name, city, or keywords..."
              className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  updateUrlParams({ search: '', category, district });
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* District dropdown */}
          <div className="w-full sm:w-56">
            <select
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200 text-slate-700 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
            >
              <option value="All">All Districts (Tamil Nadu)</option>
              {districtsList.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          {/* Sort dropdown */}
          <div className="w-full sm:w-44">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200 text-slate-700 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
            >
              <option value="newest">Newest First</option>
              <option value="name-asc">Name (A to Z)</option>
              <option value="name-desc">Name (Z to A)</option>
            </select>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors shrink-0 shadow-xs flex items-center justify-center gap-1.5"
          >
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
        </form>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-2 text-xs scrollbar-none">
          <span className="text-slate-400 font-semibold uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Category:
          </span>
          {ALL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategorySelect(cat)}
              className={`px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-all ${
                category === cat
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Active Filters Bar */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <span className="font-semibold">Active filters:</span>
              {search && (
                <span className="bg-brand-50 text-brand-700 px-2 py-0.5 rounded-md border border-brand-200">
                  Search: "{search}"
                </span>
              )}
              {category !== 'All' && (
                <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200">
                  {category}
                </span>
              )}
              {district !== 'All' && (
                <span className="bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded-md border border-cyan-200">
                  {district}
                </span>
              )}
            </div>

            <button
              onClick={resetFilters}
              className="text-slate-500 hover:text-rose-600 font-medium flex items-center gap-1 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Reset All
            </button>
          </div>
        )}
      </div>

      {/* Grid of destinations */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 bg-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : destinations.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Search className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No destinations found</h3>
          <p className="text-sm text-slate-500">
            No tourist spots matched your current search and filter criteria. Try resetting filters to explore all destinations.
          </p>
          <button
            onClick={resetFilters}
            className="px-4 py-2 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {destinations.map((destination) => (
            <DestinationCard key={destination._id} destination={destination} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Destinations;
