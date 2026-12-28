import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Photo from './Photo';
import { PlaceChip, Sample } from './ui';
import { TYPES } from '../lib/types';

// Photo first. The crowd level sits on the photo, and only when it is known.
const DestinationCard = ({ destination: d, onFavoriteChange, date, note, tall }) => {
  const { user, isFavorite, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const saved = isFavorite(d._id);
  const f = date ? d.forecast?.find((x) => x.date === date) : d.forecast?.[0];
  const save = async () => {
    if (!user) return navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
    setBusy(true);
    const r = await toggleFavorite(d._id);
    setBusy(false);
    return r?.success && onFavoriteChange?.(d._id, r.action);
  };
  return (
    <article className={`relative lift ${tall ? 'h-full' : ''}`}>
      <Link to={`/destinations/${d._id}${date ? `?date=${date}` : ''}`} className={`block rounded-3xl ${tall ? 'h-full flex flex-col' : ''}`}>
        <span className={`relative block rounded-3xl overflow-hidden ${tall ? 'flex-1 min-h-[240px]' : 'aspect-[4/3]'}`}>
          <Photo p={d} className={`w-full h-full ${tall ? 'absolute inset-0' : ''}`} icon="w-14 h-14" />
          {(d.now || f?.level) && <span className="absolute left-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5"><PlaceChip p={d} f={f} /><Sample show={!!f?.is_sample} /></span>}
        </span>
        <span className="block pt-3 px-1"><span className="block font-bold text-slate-900 truncate" title={d.name}>{d.name}</span>
          <span className="block text-sm text-slate-500 truncate">{d.district}{note ? ` · ${note}` : ` · ${TYPES[d.category]?.[1] || d.category}`}</span></span>
      </Link>
      <button type="button" onClick={save} disabled={busy} aria-pressed={saved} aria-label={saved ? `Remove ${d.name} from saved` : `Save ${d.name}`} className="absolute top-3 right-3 w-11 h-11 grid place-items-center rounded-full bg-surface/90 text-slate-700 transition-transform hover:scale-110 active:scale-90"><Heart className={`w-5 h-5 ${saved ? 'fill-current text-high' : ''}`} /></button>
    </article>
  );
};
export default DestinationCard;
