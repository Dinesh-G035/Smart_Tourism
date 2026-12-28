// The phone's own random id. It lets a second tap correct the first. It is not linked to an account.
export function device() {
  const key = 'smart_tourism_device';
  let id = localStorage.getItem(key);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(key, id);
  }
  return id;
}

export const here = () => new Promise((yes, no) => {
  if (!navigator.geolocation || !window.isSecureContext) return no(new Error('This browser cannot share a location on this page.'));
  return navigator.geolocation.getCurrentPosition(
    ({ coords: c }) => yes({ latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy }),
    (e) => no(new Error(e.code === 1 ? 'Location is blocked. Allow it in your browser, then tap again.' : 'Your phone could not find your location. Turn on location, then tap again.')),
    { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true },
  );
});

export const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`;
};
export const whoSaid = (t) => {
  if (t.by === 'staff') return 'Staff at this place said this';
  if (t.people === 1) return '1 person here said this';
  return t.agree === t.people ? `${t.people} people here said this` : `${t.agree} of ${t.people} people here said this`;
};
