import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Edit2, ExternalLink, Plus, QrCode, Search, Star, Trash2 } from 'lucide-react';
import More from '../components/More';
import Photo from '../components/Photo';
import TypeRail from '../components/TypeRail';
import { Loading, Note } from '../components/ui';
import { num } from '../lib/crowd';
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
  capacity: '',
  thetaLow: 0.5,
  thetaHigh: 0.8,
  entryCost: 0,
  closedDays: '',
  hours: '',
  capacitySource: '',
};

const ManageDestinations = () => {
  const navigate = useNavigate();
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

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
      capacity: destination.capacity ?? '',
      thetaLow: destination.thetaLow,
      thetaHigh: destination.thetaHigh,
      entryCost: destination.entryCost ?? 0,
      closedDays: destination.closedDays || '',
      hours: destination.hours || '',
      capacitySource: destination.capacitySource || '',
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
      setFormError('Fill in the name, type, district, address, about and photo');
      return;
    }

    if (formData.latitude === '' || formData.longitude === '') {
      setFormError('Add the latitude and longitude');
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
          setBannerMsg({ type: 'success', text: `"${formData.name}" saved` });
          setIsFormModalOpen(false);
        }
      } else {
        const res = await api.post('/destinations', payload);
        if (res.data.success) {
          setDestinations((prev) => [res.data.destination, ...prev]);
          setBannerMsg({ type: 'success', text: `"${formData.name}" added` });
          setIsFormModalOpen(false);
        }
      }
    } catch (err) {
      console.error('Destination save error:', err);
      setFormError(err.response?.data?.message || 'Could not save the place');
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
        setBannerMsg({ type: 'success', text: `Place deleted` });
      }
    } catch (err) {
      console.error('Destination delete error:', err);
      setBannerMsg({ type: 'error', text: err.response?.data?.message || 'Could not delete the place' });
    } finally {
      setIsDeleteModalOpen(false);
      setDeletingDestination(null);
    }
  };

  const [limit, setLimit] = useState(30);
  const matchesSearch = (d) => `${d.name} ${d.district}`.toLowerCase().includes(search.trim().toLowerCase());
  const filteredDestinations = destinations.filter((d) => matchesSearch(d) && (!categoryFilter || d.category === categoryFilter));

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="h1">Places</h1>
        <div className="flex flex-wrap gap-3 w-full sm:w-auto"><label className="relative flex-1 sm:w-72"><span className="sr-only">Search</span><Search className="w-4 h-4 absolute left-4 top-4 text-slate-500" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or district" className="field !pl-11 !rounded-full" /></label>
          <button type="button" onClick={openAddModal} className="btn !min-h-[48px]"><Plus className="w-4 h-4" />Add a place</button></div></div>
      {bannerMsg.text && <div className="flex"><Note kind={bannerMsg.type === 'success' ? 'ok' : 'error'}>{bannerMsg.text}</Note></div>}
      <TypeRail places={destinations.filter(matchesSearch)} value={categoryFilter} onChange={setCategoryFilter} />
      {loading ? <Loading h="h-96" /> : !filteredDestinations.length ? <p className="card text-center text-slate-600 py-12">No places match</p> : (
        <div className="card !p-2 sm:!p-3"><table className="w-full text-left text-sm">
          <thead className="text-xs text-slate-500"><tr><th className="py-3 px-3 font-semibold">Place</th><th className="hidden md:table-cell py-3 px-3 font-semibold">District</th><th className="hidden lg:table-cell py-3 px-3 font-semibold text-right">Holds per day</th><th className="py-3 px-3"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-slate-100">{filteredDestinations.slice(0, limit).map((d) => (
            <tr key={d._id} className="group">
              <td className="py-2.5 px-3 max-w-0 w-full md:w-auto md:max-w-[420px]"><button type="button" onClick={() => openEditModal(d)} className="w-full flex items-center gap-4 text-left min-w-0"><Photo p={d} className="w-14 h-14 rounded-2xl shrink-0" icon="w-6 h-6" /><span className="min-w-0"><span className="flex items-center gap-1.5 font-bold text-slate-900 group-hover:underline"><span className="truncate" title={d.name}>{d.name}</span>{d.featured && <Star className="w-3.5 h-3.5 shrink-0 fill-current text-moderate" aria-label="On the home page" />}</span><span className="block text-slate-500 truncate">{d.category}<span className="md:hidden">, {d.district}</span></span></span></button></td>
              <td className="hidden md:table-cell py-2.5 px-3 text-slate-700">{d.district}</td>
              <td className="hidden lg:table-cell py-2.5 px-3 text-right tnum">{d.capacity ? <span className="font-semibold text-slate-900">{num(d.capacity)}</span> : <span className="text-slate-500">Not set</span>}</td>
              <td className="py-2.5 px-3 text-right whitespace-nowrap"><button type="button" title="Edit" onClick={() => openEditModal(d)} className="btn-2 !hidden sm:!inline-flex mr-1"><Edit2 className="w-4 h-4" />Edit</button><More label={`More for ${d.name}`} items={[['See the page', ExternalLink, () => window.open(`/destinations/${d._id}`, '_blank', 'noopener')], ['QR poster', QrCode, () => navigate(`/admin/poster/${d._id}`)], ['Delete', Trash2, () => openDeleteModal(d), true]]} /></td>
            </tr>))}</tbody>
        </table></div>)}
      {filteredDestinations.length > limit && <button type="button" className="btn-2 mx-auto flex" onClick={() => setLimit(limit + 30)}>Show more <span className="tnum">({filteredDestinations.length - limit} left)</span></button>}

      {/* Add / Edit Destination Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingDestination ? 'Edit place' : 'Add a place'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-high/10 border border-high/10 text-high text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 sm:col-span-2">
              <label className="label">Name</label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleFormChange}
                placeholder="e.g. Thiruvalluvar Statue"
                className="field"
              />
            </div>

            <div className="space-y-1">
              <label className="label">Type</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleFormChange}
                className="field"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="label">District</label>
              <input
                type="text"
                name="district"
                required
                value={formData.district}
                onChange={handleFormChange}
                placeholder="e.g. Kanyakumari"
                className="field"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="label">Address</label>
              <input
                type="text"
                name="address"
                required
                value={formData.address}
                onChange={handleFormChange}
                placeholder="e.g. Kanyakumari Beach Rd, Kanyakumari, Tamil Nadu 629702"
                className="field"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="label">About</label>
              <textarea
                name="description"
                rows="3"
                required
                value={formData.description}
                onChange={handleFormChange}
                placeholder="What will people see there?"
                className="field"
              />
            </div>

            <div className="space-y-1">
              <label className="label">Latitude</label>
              <input
                type="number"
                step="any"
                name="latitude"
                required
                value={formData.latitude}
                onChange={handleFormChange}
                placeholder="e.g. 8.0780"
                className="field"
              />
            </div>

            <div className="space-y-1">
              <label className="label">Longitude</label>
              <input
                type="number"
                step="any"
                name="longitude"
                required
                value={formData.longitude}
                onChange={handleFormChange}
                placeholder="e.g. 77.5550"
                className="field"
              />
            </div>

            <fieldset className="sm:col-span-2 rounded-3xl bg-slate-100 p-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
              <legend className="sr-only">Crowd limits</legend>
              <label><span className="label">Daily capacity</span><input type="number" min="1" name="capacity" value={formData.capacity} onChange={handleFormChange} className="field" /></label>
              {[['thetaLow', 'Filling up from (%)'], ['thetaHigh', 'Crowded from (%)']].map(([k, t]) => (
                <label key={k}><span className="label">{t}</span><input type="number" min="5" max="200" required value={Math.round(formData[k] * 100)} onChange={(e) => setFormData((p) => ({ ...p, [k]: e.target.value / 100 }))} className="field" /></label>
              ))}
              <label><span className="label">Entry cost (₹)</span><input type="number" min="0" name="entryCost" value={formData.entryCost} onChange={handleFormChange} className="field" /></label>
              <label className="col-span-2"><span className="label">Opening times for the planner</span><input name="hours" value={formData.hours} onChange={handleFormChange} placeholder="06:00-12:30,16:00-20:30" className="field" /></label>
              <label className="col-span-2"><span className="label">Who agreed the capacity and limits?</span><input name="capacitySource" maxLength={200} value={formData.capacitySource} onChange={handleFormChange} placeholder="Temple office, 12 Jan 2027" className="field" /></label>
              <div className="col-span-2 lg:col-span-4"><span className="label">Closed on</span><div className="flex flex-wrap gap-1">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => {
                const days = String(formData.closedDays || '').split(',').filter(Boolean), on = days.includes(String(i));
                return <button key={d} type="button" aria-pressed={on} onClick={() => setFormData((p) => ({ ...p, closedDays: (on ? days.filter((x) => x !== String(i)) : [...days, String(i)]).sort().join(',') }))} className={`seg ${on ? 'seg-on' : 'bg-surface'}`}>{d}</button>;
              })}</div></div>
            </fieldset>

            <div className="space-y-1 sm:col-span-2">
              <label className="label">Photo link</label>
              <input
                type="text"
                name="image"
                required
                value={formData.image}
                onChange={handleFormChange}
                placeholder="https://… or /places/photo.jpg"
                className="field"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="label">More photo links, with commas</label>
              <input
                type="text"
                name="images"
                value={formData.images}
                onChange={handleFormChange}
                placeholder="https://image1.jpg, https://image2.jpg"
                className="field"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="label">Facilities, with commas</label>
              <input
                type="text"
                name="facilities"
                value={formData.facilities}
                onChange={handleFormChange}
                placeholder="Parking, Restrooms, Wheelchair Access, Drinking Water"
                className="field"
              />
            </div>

            <div className="space-y-1">
              <label className="label">Opening hours, as shown</label>
              <input
                type="text"
                name="openingInfo"
                value={formData.openingInfo}
                onChange={handleFormChange}
                placeholder="6:00 AM - 8:00 PM"
                className="field"
              />
            </div>

            <div className="space-y-1">
              <label className="label">Best time to visit</label>
              <input
                type="text"
                name="bestTimeToVisit"
                value={formData.bestTimeToVisit}
                onChange={handleFormChange}
                placeholder="October to March"
                className="field"
              />
            </div>

            <div className="space-y-1">
              <label className="label">Entry fee, as shown</label>
              <input
                type="text"
                name="entryFee"
                value={formData.entryFee}
                onChange={handleFormChange}
                placeholder="Free Entry / ₹50 for Adult"
                className="field"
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
                Show on the home page
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3  pt-4">
            <button
              type="button"
              onClick={() => setIsFormModalOpen(false)}
              className="btn-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="btn"
            >
              {formSubmitting ? 'Saving…' : editingDestination ? 'Save changes' : 'Add place'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete this place?"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600"><strong className="text-slate-900">{deletingDestination?.name}</strong> will also leave everyone’s saved places. This cannot be undone.</p>

          <div className="flex items-center justify-end gap-3  pt-4">
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(false)}
              className="btn-2"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              className="btn !bg-[#be123c]"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ManageDestinations;
