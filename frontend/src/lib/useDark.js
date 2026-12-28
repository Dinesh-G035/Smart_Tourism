import { useEffect, useState } from 'react';
// Re-render charts when the theme changes, because canvas colours are not live CSS.
export default function useDark() {
  const read = () => document.documentElement.classList.contains('dark');
  const [dark, set] = useState(read);
  useEffect(() => {
    const o = new MutationObserver(() => set(read()));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => o.disconnect();
  }, []);
  return dark;
}
