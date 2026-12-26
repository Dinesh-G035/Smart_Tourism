import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  MapPin, 
  ExternalLink, 
  AlertCircle, 
  CheckCircle2,
  SlidersHorizontal,
  X,
  Sparkles
} from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';

const CATEGORIES = [
  'Temples',
  'Hill Stations',
  'Beaches',
  'Historical Places',
  'Wildlife',
  'Cultural Places',
  'Nature',
  'Festivals/Events',
];

const initialFormState = {
  name: '',
  description: '',
  category: 'Temples',
  district: '',
  address: '',
  latitude: '',
  longitude: '',
  image: '',
  images: '',
  facilities: '',
  openingInfo: 'Open all days: 6:00 AM - 8:00 PM',
  bestTimeToVisit: 'October to March',
  entryFee: 'Free Entry',
  featured: false,
};

const ManageDestinations = () => {
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingDestination, setEditingDestination] = useState(null);
  const [deletingDestination, setDeletingDestination] = useState(null);

  const [formData, setFormData] = useState(initialFormState);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [bannerMsg, setBannerMsg] = useState({ type: '', text: '' });

  const fetchDestinations = async () => {
    setLoading(true);
    try {
      const res = await api.get('/destinations');
      if (res.data.success) {
        setDestinations(res.data.destinations);
      }
    } catch (err) {
      console.error('Error fetching destinations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDestinations();
  }, []);

  const openAddModal = () => {
    setEditingDestination(null);
    setFormData(initialFormState);
    setFormError('');
    setIsFormModalOpen(true);
  };

  const openEditModal = (destination) => {
    setEditingDestination(destination);
    setFormData({
      name: destination.name || '',
      description: destination.description || '',
      category: destination.category || 'Temples',
      district: destination.district || '',
      address: destination.address || '',
      latitude: destination.latitude !== undefined ? destination.latitude : '',
      longitude: destination.longitude !== undefined ? destination.longitude : '',
      image: destination.image || '',
      images: destination.images ? destination.images.join(', ') : '',
      facilities: destination.facilities ? destination.facilities.join(', ') : '',
      openingInfo: destination.openingInfo || '',
      bestTimeToVisit: destination.bestTimeToVisit || '',
      entryFee: destination.entryFee || '',
      featured: !!destination.featured,
    });
    setFormError('');
    setIsFormModalOpen(true);
  };

  const openDeleteModal = (destination) => {
    setDeletingDestination(destination);
    setIsDeleteModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setFormError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name || !formData.description || !formData.district || !formData.address || !formData.image) {
      setFormError('Please fill in all mandatory fields.');
      return;
    }

    if (formData.latitude === '' || formData.longitude === '') {
      setFormError('Please provide valid latitude and longitude numbers.');
      return;
    }

    setFormSubmitting(true);
    try {
      const payload = {
        ...formData,
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
      };

      if (editingDestination) {
        const res = await api.put(`/destinations/${editingDestination._id}`, payload);
        if (res.data.success) {
          setDestinations((prev) =>
            prev.map((d) => (d._id === editingDestination._id ? res.data.destination : d))
          );
          setBannerMsg({ type: 'success', text: `"${formData.name}" updated successfully!` });
          setIsFormModalOpen(false);
        }
      } else {
        const res = await api.post('/destinations', payload);
        if (res.data.success) {
          setDestinations((prev) => [res.data.destination, ...prev]);
          setBannerMsg({ type: 'success', text: `"${formData.name}" added successfully!` });
          setIsFormModalOpen(false);
        }
      }
    } catch (err) {
      console.error('Destination save error:', err);
      setFormError(err.response?.data?.message || 'Error saving destination');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingDestination) return;

    try {
      const res = await api.delete(`/destinations/${deletingDestination._id}`);
      if (res.data.success) {
        setDestinations((prev) => prev.filter((d) => d._id !== deletingDestination._id));
        setBannerMsg({ type: 'success', text: `Destination removed successfully.` });
      }
    } catch (err) {
      console.error('Destination delete error:', err);
      setBannerMsg({ type: 'error', text: err.response?.data?.message || 'Error deleting destination' });
    } finally {
      setIsDeleteModalOpen(false);
      setDeletingDestination(null);
    }
  };

  const filteredDestinations = destinations.filter((dest) => {
    const matchesSearch =
      dest.name.toLowerCase().includes(search.toLowerCase()) ||
      dest.district.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || dest.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Manage Tourist Destinations
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Create, update, and manage destination records in the MongoDB database
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-md shadow-brand-600/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Destination</span>
        </button>
      </div>

      {/* Status banner */}
      {bannerMsg.text && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600" />
            )}
            <span className="font-medium">{bannerMsg.text}</span>
          </div>
          <button
            onClick={() => setBannerMsg({ type: '', text: '' })}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name or district..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="w-full sm:w-auto flex items-center gap-2">
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="py-2 px-3 rounded-xl border border-slate-200 text-slate-700 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Destinations Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredDestinations.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-2">
            <p className="font-semibold text-slate-700">No matching destinations found.</p>
            <p className="text-xs">Try adjusting your search terms or category filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-700 text-xs uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-6">Destination</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">District</th>
                  <th className="py-3.5 px-4">Coordinates</th>
                  <th className="py-3.5 px-4 text-center">Featured</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDestinations.map((destination) => (
                  <tr key={destination._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <img
                          src={destination.image}
                          alt=""
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200"
                        />
                        <div>
                          <span className="font-bold text-slate-900 block">{destination.name}</span>
                          <span className="text-xs text-slate-400 line-clamp-1 max-w-xs">
                            {destination.address}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700">
                        {destination.category}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-medium text-slate-800">
                      {destination.district}
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-500">
                      {destination.latitude.toFixed(2)}°, {destination.longitude.toFixed(2)}°
                    </td>
                    <td className="py-4 px-4 text-center">
                      {destination.featured ? (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded">
                          YES
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`/destinations/${destination._id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                          title="View on site"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => openEditModal(destination)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openDeleteModal(destination)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Destination Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingDestination ? 'Edit Destination Details' : 'Add New Tourist Destination'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Destination Name *</label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleFormChange}
                placeholder="e.g. Thiruvalluvar Statue"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Category *</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleFormChange}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">District (Tamil Nadu) *</label>
              <input
                type="text"
                name="district"
                required
                value={formData.district}
                onChange={handleFormChange}
                placeholder="e.g. Kanyakumari"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Full Address *</label>
              <input
                type="text"
                name="address"
                required
                value={formData.address}
                onChange={handleFormChange}
                placeholder="e.g. Kanyakumari Beach Rd, Kanyakumari, Tamil Nadu 629702"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Description *</label>
              <textarea
                name="description"
                rows="3"
                required
                value={formData.description}
                onChange={handleFormChange}
                placeholder="Provide a comprehensive historical, architectural, or scenic description of the destination..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Latitude (GPS) *</label>
              <input
                type="number"
                step="any"
                name="latitude"
                required
                value={formData.latitude}
                onChange={handleFormChange}
                placeholder="e.g. 8.0780"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Longitude (GPS) *</label>
              <input
                type="number"
                step="any"
                name="longitude"
                required
                value={formData.longitude}
                onChange={handleFormChange}
                placeholder="e.g. 77.5550"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 font-mono"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Primary Cover Image URL *</label>
              <input
                type="url"
                name="image"
                required
                value={formData.image}
                onChange={handleFormChange}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Secondary Images (Comma separated URLs)</label>
              <input
                type="text"
                name="images"
                value={formData.images}
                onChange={handleFormChange}
                placeholder="https://image1.jpg, https://image2.jpg"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 text-xs"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Facilities (Comma separated)</label>
              <input
                type="text"
                name="facilities"
                value={formData.facilities}
                onChange={handleFormChange}
                placeholder="Parking, Restrooms, Wheelchair Access, Drinking Water"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Operating Hours</label>
              <input
                type="text"
                name="openingInfo"
                value={formData.openingInfo}
                onChange={handleFormChange}
                placeholder="6:00 AM - 8:00 PM"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Best Time to Visit</label>
              <input
                type="text"
                name="bestTimeToVisit"
                value={formData.bestTimeToVisit}
                onChange={handleFormChange}
                placeholder="October to March"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Entry Ticket / Fee</label>
              <input
                type="text"
                name="entryFee"
                value={formData.entryFee}
                onChange={handleFormChange}
                placeholder="Free Entry / ₹50 for Adult"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="featured"
                name="featured"
                checked={formData.featured}
                onChange={handleFormChange}
                className="w-4 h-4 text-brand-600 rounded border-slate-300 focus:ring-brand-500"
              />
              <label htmlFor="featured" className="text-xs font-semibold text-slate-700 cursor-pointer">
                Highlight on Home Page (Featured)
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsFormModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="px-6 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm disabled:opacity-60"
            >
              {formSubmitting ? 'Saving...' : editingDestination ? 'Update Destination' : 'Save Destination'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Confirm Destination Deletion"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to delete <strong className="text-slate-900">"{deletingDestination?.name}"</strong>? This will permanently remove it from the destination database and clear it from all users' saved favorites.
          </p>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm"
            >
              Yes, Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ManageDestinations;
