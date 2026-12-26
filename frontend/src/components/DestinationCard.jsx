import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Heart, ArrowRight, Clock, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const getCategoryColor = (category) => {
  switch (category) {
    case 'Temples':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Hill Stations':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Beaches':
      return 'bg-cyan-100 text-cyan-800 border-cyan-200';
    case 'Historical Places':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'Wildlife':
      return 'bg-lime-100 text-lime-800 border-lime-200';
    case 'Cultural Places':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    case 'Nature':
      return 'bg-teal-100 text-teal-800 border-teal-200';
    case 'Festivals/Events':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-200';
  }
};

const DestinationCard = ({ destination, onFavoriteChange }) => {
  const { user, isFavorite, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const [isLiking, setIsLiking] = useState(false);
  const favorited = isFavorite(destination._id);

  const handleFavoriteClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      navigate('/login?redirect=' + encodeURIComponent(window.location.pathname));
      return;
    }

    setIsLiking(true);
    const res = await toggleFavorite(destination._id);
    setIsLiking(false);
    if (onFavoriteChange) {
      onFavoriteChange(destination._id, res.action);
    }
  };

  return (
    <div className="group bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col h-full hover:-translate-y-1">
      {/* Image Container */}
      <div className="relative aspect-16/10 overflow-hidden bg-slate-100">
        <img
          src={destination.image}
          alt={destination.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent opacity-80" />

        {/* Category Pill */}
        <div className="absolute top-3 left-3">
          <span
            className={`px-2.5 py-1 text-xs font-semibold rounded-full border shadow-xs backdrop-blur-md ${getCategoryColor(
              destination.category
            )}`}
          >
            {destination.category}
          </span>
        </div>

        {/* Favorite Button */}
        <button
          onClick={handleFavoriteClick}
          disabled={isLiking}
          aria-label="Save to favorites"
          className={`absolute top-3 right-3 p-2 rounded-full transition-all duration-200 shadow-md backdrop-blur-md ${
            favorited
              ? 'bg-rose-500 text-white hover:bg-rose-600 scale-110'
              : 'bg-white/80 text-slate-700 hover:bg-white hover:text-rose-500 hover:scale-110'
          }`}
        >
          <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
        </button>

        {/* District tag on image */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-white text-xs font-medium bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-lg">
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          <span>{destination.district}, Tamil Nadu</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-grow">
        <h3 className="text-lg font-bold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
          {destination.name}
        </h3>

        <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed flex-grow">
          {destination.description}
        </p>

        {/* Facilities badges snippet */}
        {destination.facilities && destination.facilities.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 pt-3 border-t border-slate-100">
            {destination.facilities.slice(0, 3).map((f, i) => (
              <span
                key={i}
                className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium"
              >
                {f}
              </span>
            ))}
            {destination.facilities.length > 3 && (
              <span className="text-[11px] text-slate-400 font-medium self-center">
                +{destination.facilities.length - 3} more
              </span>
            )}
          </div>
        )}

        {/* Bottom Bar: Action */}
        <div className="mt-4 pt-3 flex items-center justify-between border-t border-slate-100 text-xs">
          <span className="text-slate-500 font-medium flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{destination.bestTimeToVisit || 'All Year'}</span>
          </span>

          <Link
            to={`/destinations/${destination._id}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 group-hover:translate-x-0.5 transition-all"
          >
            Explore
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default DestinationCard;
