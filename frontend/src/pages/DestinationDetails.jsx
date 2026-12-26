import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  MapPin, 
  Heart, 
  Clock, 
  Calendar, 
  Ticket, 
  Navigation, 
  ShieldCheck, 
  Cpu, 
  Sparkles, 
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Layers,
  Radio
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DestinationCard from '../components/DestinationCard';

const DestinationDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isFavorite, toggleFavorite } = useAuth();

  const [destination, setDestination] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [activeImage, setActiveImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isLiking, setIsLiking] = useState(false);

  useEffect(() => {
    const fetchDestination = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/destinations/${id}`);
        if (res.data.success) {
          setDestination(res.data.destination);
          setActiveImage(res.data.destination.image);
          setNearby(res.data.nearby || []);
        }
      } catch (err) {
        console.error('Error fetching destination details:', err);
        setError('Destination not found or server error.');
      } finally {
        setLoading(false);
      }
    };

    fetchDestination();
    window.scrollTo(0, 0);
  }, [id]);

  const favorited = destination ? isFavorite(destination._id) : false;

  const handleFavoriteClick = async () => {
    if (!user) {
      navigate('/login?redirect=' + encodeURIComponent(window.location.pathname));
      return;
    }
    setIsLiking(true);
    await toggleFavorite(destination._id);
    setIsLiking(false);
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 space-y-6">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="h-96 bg-slate-200 rounded-3xl animate-pulse" />
        <div className="h-40 bg-slate-200 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !destination) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl border border-slate-200 text-center space-y-4">
        <h3 className="text-xl font-bold text-slate-900">Destination Not Found</h3>
        <p className="text-sm text-slate-500">{error || 'The requested destination does not exist.'}</p>
        <Link
          to="/destinations"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Destinations
        </Link>
      </div>
    );
  }

  const galleryImages = [
    destination.image,
    ...(destination.images && destination.images.filter((img) => img !== destination.image)),
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Back button & Category badge */}
      <div className="flex items-center justify-between">
        <Link
          to="/destinations"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Destinations</span>
        </Link>

        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          {destination.category}
        </span>
      </div>

      {/* Main Showcase Hero */}
      <div className="space-y-4">
        <div className="relative h-[380px] sm:h-[480px] rounded-3xl overflow-hidden shadow-xl bg-slate-900 border border-slate-200/80">
          <img
            src={activeImage}
            alt={destination.name}
            className="w-full h-full object-cover transition-all duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

          {/* Floating Favorite Button */}
          <button
            onClick={handleFavoriteClick}
            disabled={isLiking}
            className={`absolute top-6 right-6 p-3.5 rounded-2xl shadow-xl transition-all ${
              favorited
                ? 'bg-rose-500 text-white hover:bg-rose-600 scale-105'
                : 'bg-white/90 text-slate-700 hover:bg-white hover:text-rose-500'
            }`}
            title={favorited ? 'Remove from favorites' : 'Save to favorites'}
          >
            <Heart className={`w-6 h-6 ${favorited ? 'fill-current' : ''}`} />
          </button>

          {/* Bottom Title on Image */}
          <div className="absolute bottom-6 left-6 right-6 text-white space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-medium">
              <MapPin className="w-4 h-4" />
              <span>{destination.district} District, Tamil Nadu</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              {destination.name}
            </h1>
          </div>
        </div>

        {/* Secondary Gallery Thumbnails */}
        {galleryImages.length > 1 && (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {galleryImages.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImage(img)}
                className={`w-24 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                  activeImage === img ? 'border-brand-500 scale-105 shadow-md' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid: Details + Future AI Preview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Main Info */}
        <div className="lg:col-span-2 space-y-8">
          {/* Description */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-xl font-bold text-slate-900">About This Destination</h2>
            <p className="text-slate-600 leading-relaxed text-base whitespace-pre-line">
              {destination.description}
            </p>
          </div>

          {/* Facilities */}
          {destination.facilities && destination.facilities.length > 0 && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
              <h2 className="text-xl font-bold text-slate-900">Available Visitor Facilities</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {destination.facilities.map((facility, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-700 font-medium"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{facility}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Map Location & Coordinates */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Location & Coordinates</h2>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${destination.latitude},${destination.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 px-3 py-1.5 rounded-lg border border-brand-200"
              >
                <span>Open in Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <p className="text-sm text-slate-600 flex items-start gap-2">
              <Navigation className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>{destination.address}</span>
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 block font-medium">Latitude</span>
                <span className="font-mono font-bold text-slate-800 text-sm">{destination.latitude}° N</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 block font-medium">Longitude</span>
                <span className="font-mono font-bold text-slate-800 text-sm">{destination.longitude}° E</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Key Metadata + Future AI Module Banner */}
        <div className="space-y-6">
          {/* Quick Info Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">Visiting Information</h3>
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                <div>
                  <div className="text-xs text-slate-400 font-medium">Operating Hours</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{destination.openingInfo}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                <div>
                  <div className="text-xs text-slate-400 font-medium">Best Time to Visit</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{destination.bestTimeToVisit}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Ticket className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                <div>
                  <div className="text-xs text-slate-400 font-medium">Entry Ticket / Fee</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{destination.entryFee}</div>
                </div>
              </div>
            </div>
          </div>

          {/* EXPLICIT REVIEW 0 FUTURE MODULE PLACEHOLDER BANNER */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 text-white border border-slate-700 shadow-md space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
              <Cpu className="w-4 h-4" />
              <span>Future AI & Safety Intelligence</span>
            </div>

            <div className="space-y-2">
              <h4 className="text-base font-bold text-slate-100">
                AI Crowd Prediction & Telemetry
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Live IoT headcount streams (ESP32 IR sensors) and Python ML crowd density forecasting for this location are scheduled for development in <strong>Review 1 & Review 2</strong>.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-slate-400">
                <span>AI Forecasting Engine:</span>
                <span className="text-amber-400 font-medium">Scheduled (Review 1)</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>ESP32 Sensor Gateway:</span>
                <span className="text-cyan-400 font-medium">Scheduled (Review 2)</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Emergency SOS Distress:</span>
                <span className="text-rose-400 font-medium">Scheduled (Review 3)</span>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-400" />
              <span>Architecture ready for seamless microservice link.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Nearby Attractions */}
      {nearby.length > 0 && (
        <div className="pt-8 border-t border-slate-200 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-slate-900">Nearby or Similar Attractions</h3>
              <p className="text-sm text-slate-500">More spots in {destination.district} or {destination.category}</p>
            </div>
            <Link to="/destinations" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
              View All
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {nearby.map((place) => (
              <DestinationCard key={place._id} destination={place} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DestinationDetails;
