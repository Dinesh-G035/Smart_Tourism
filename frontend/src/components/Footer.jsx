import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ShieldCheck, Cpu, MapPin, Heart, ArrowUpRight } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-slate-900 text-slate-400 pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
          {/* Col 1: Brand & Project Vision */}
          <div className="md:col-span-1 space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-500 to-emerald-400 flex items-center justify-center text-white shadow-md">
                <Compass className="w-5 h-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                Smart<span className="text-brand-400">Tourism</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed">
              An AI-based smart tourism management system engineered for crowd prediction, visitor flow intelligence, and tourist safety monitoring across Tamil Nadu.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs text-brand-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              Review 0 (30% Foundation)
            </div>
          </div>

          {/* Col 2: Quick Links */}
          <div>
            <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="hover:text-brand-400 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/destinations" className="hover:text-brand-400 transition-colors">
                  All Destinations
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-brand-400 transition-colors">
                  Project Overview & Problem Statement
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-brand-400 transition-colors">
                  Tourist Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Categories */}
          <div>
            <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-4">
              Tamil Nadu Highlights
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/destinations?category=Temples" className="hover:text-brand-400 transition-colors">
                  Ancient Dravidian Temples
                </Link>
              </li>
              <li>
                <Link to="/destinations?category=Hill+Stations" className="hover:text-brand-400 transition-colors">
                  Western Ghats & Hill Stations
                </Link>
              </li>
              <li>
                <Link to="/destinations?category=Historical+Places" className="hover:text-brand-400 transition-colors">
                  UNESCO World Heritage Sites
                </Link>
              </li>
              <li>
                <Link to="/destinations?category=Beaches" className="hover:text-brand-400 transition-colors">
                  Scenic Coastal Stretches
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Project Roadmap Preview */}
          <div className="space-y-3">
            <h4 className="text-white text-sm font-semibold uppercase tracking-wider">
              Future AI Modules
            </h4>
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Cpu className="w-3.5 h-3.5" />
                <span>Next: AI Crowd Forecasting</span>
              </div>
              <p className="text-xs text-slate-400">
                Machine learning model training and ESP32 IR gate counters scheduled for Review 1 & 2.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-brand-400" />
              <span>Safety Intelligence Architecture Ready</span>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} AI-Based Smart Tourism Management System. Final Year Project Review 0.</p>
          <div className="flex items-center gap-4">
            <span>Built with React + Express + Node + MongoDB</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
