import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Compass, Database, Flag, Heart, LayoutDashboard, LogOut, Map, MapPin, Moon, Route, ShieldAlert, Sun, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, isAdmin, logout } = useAuth();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const navigate = useNavigate();
  const flip = () => {
    document.documentElement.classList.toggle('dark', !dark);
    localStorage.setItem('theme', dark ? 'light' : 'dark');
    setDark(!dark);
  };
  const links = isAdmin
    ? [['/admin/dashboard', 'Overview', LayoutDashboard], ['/admin/data', 'Data', Database], ['/admin/reports', 'Reports', Flag], ['/admin/destinations', 'Places', MapPin], ['/admin/users', 'People', Users]]
    : [['/trips', 'Plan', Route], ...(user ? [['/dashboard', 'Crowd map', Map]] : []), ['/destinations', 'Places', Compass], ['/safety', 'Safety', ShieldAlert], ...(user ? [['/favorites', 'Saved', Heart]] : [])];
  const round = 'w-11 h-11 grid place-items-center rounded-full text-slate-600 hover:bg-slate-100 transition-colors';
  return (
    <>
      <header className="print:hidden sticky top-0 z-40 bg-surface/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 font-extrabold text-lg text-slate-900"><span className="w-10 h-10 rounded-2xl bg-action text-white grid place-items-center"><Compass className="w-5 h-5" /></span>Smart Tourism</Link>
          <nav className="hidden lg:flex gap-1 p-1 rounded-full bg-slate-100" aria-label="Main">{links.map(([to, text]) => <NavLink key={to} to={to} className={({ isActive }) => `flex items-center min-h-[40px] px-4 rounded-full text-sm font-semibold transition-colors ${isActive ? 'bg-raised text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{text}</NavLink>)}</nav>
          <div className="flex items-center justify-end gap-1">
            <button type="button" onClick={flip} aria-label={dark ? 'Use light theme' : 'Use dark theme'} className={round}>{dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}</button>
            {user ? <>
              <Link to="/profile" aria-label="Your profile" title={user.name} className={round}><span className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 grid place-items-center text-sm font-bold">{user.name[0]}</span></Link>
              <button type="button" onClick={() => { logout(); navigate('/'); }} aria-label="Sign out" title="Sign out" className={`${round} !hidden lg:!grid`}><LogOut className="w-5 h-5" /></button>
            </> : <Link to="/login" className="btn !rounded-full">Sign in</Link>}
          </div>
        </div>
      </header>
      {/* phones: the same links within reach of the thumb */}
      <nav aria-label="Main" className="print:hidden lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/90 backdrop-blur-xl flex justify-around px-2 pt-1.5 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-16px_rgb(15_23_42/.35)]">
        {links.map(([to, text, Icon]) => <NavLink key={to} to={to} className={({ isActive }) => `flex-1 max-w-[96px] min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold ${isActive ? 'text-brand-600' : 'text-slate-500'}`}>{({ isActive }) => <><Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.4 : 1.8} />{text}</>}</NavLink>)}
      </nav>
    </>
  );
};
export default Navbar;
