import { Footprints, Landmark, Leaf, Mountain, Palette, PartyPopper, PawPrint, Waves } from 'lucide-react';

// Every type of place: its icon, a short word, and the tint used when there is no photo.
export const TYPES = {
  Temples: [Landmark, 'Temples', '#7c4a1e'], 'Hill Stations': [Mountain, 'Hills', '#3f6212'], Beaches: [Waves, 'Beaches', '#0e5a78'], Nature: [Leaf, 'Nature', '#166534'],
  'Historical Places': [Footprints, 'History', '#57534e'], Wildlife: [PawPrint, 'Wildlife', '#4d5a1e'], 'Cultural Places': [Palette, 'Culture', '#6b3a5b'], 'Festivals/Events': [PartyPopper, 'Festivals', '#8a3b2a'],
};
// Larger versions for full-width use
const LARGE = { brihadisvara: 2, mahabalipuram: 3, 'nilgiri-railway': 4, hogenakkal: 9, kanyakumari: 10 };
export const large = (image) => { const n = LARGE[image?.match(/^\/places\/([\w-]+)\.jpg$/)?.[1]]; return n ? `/places/hero-${n}.jpg` : image; };
export const HEROES = Object.keys(LARGE).map((k) => `/places/${k}.jpg`);
// Start cities, the same list the planner uses
export { default as CITIES } from '../data/cities.json';
export const kmFrom = ([a, b], p) => {
  const r = Math.PI / 180, h = Math.sin(((p.latitude - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(p.latitude * r) * Math.sin(((p.longitude - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
