import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => (
  <footer className="print:hidden mt-8">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap gap-x-6 gap-y-2 items-center justify-between text-sm text-slate-500">
      <span>Forecasts are estimates, not official advice.</span>
      <span className="flex flex-wrap gap-x-5 gap-y-1 [&>*]:whitespace-nowrap">
        <Link to="/about" className="hover:text-slate-900">How it works</Link>
        <Link to="/safety" className="hover:text-slate-900">Emergency: 112</Link>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:text-slate-900">Map: © OpenStreetMap</a>
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="hover:text-slate-900">Weather: Open-Meteo</a>
      </span>
    </div>
  </footer>
);
export default Footer;
