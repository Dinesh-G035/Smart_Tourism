import React, { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import About from './pages/About';
import Destinations from './pages/Destinations';
import DestinationDetails from './pages/DestinationDetails';
import Login from './pages/Login';
import Register from './pages/Register';
import TouristDashboard from './pages/TouristDashboard';
import Trips from './pages/Trips';
import Safety from './pages/Safety';
import Favorites from './pages/Favorites';
import Profile from './pages/Profile';
import Now from './pages/Now';
import Poster from './pages/Poster';
import AdminDashboard from './pages/AdminDashboard';
import AdminData from './pages/AdminData';
import AdminReports from './pages/AdminReports';
import ManageDestinations from './pages/ManageDestinations';
import ManageUsers from './pages/ManageUsers';

const signedIn = (el) => <ProtectedRoute>{el}</ProtectedRoute>;
const admin = (el) => <ProtectedRoute adminOnly>{el}</ProtectedRoute>;

// a new page starts at the top
const ScrollTop = () => { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; };

const App = () => (
  <div className="min-h-screen flex flex-col pb-[72px] lg:pb-0 print:pb-0">
    <ScrollTop />
    <Navbar />
    <main className="flex-grow">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/destinations" element={<Destinations />} />
        <Route path="/destinations/:id" element={<DestinationDetails />} />
        <Route path="/now/:id" element={<Now />} />
        <Route path="/trips" element={<Trips />} />
        <Route path="/safety" element={<Safety />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={signedIn(<TouristDashboard />)} />
        <Route path="/favorites" element={signedIn(<Favorites />)} />
        <Route path="/profile" element={signedIn(<Profile />)} />
        <Route path="/admin/dashboard" element={admin(<AdminDashboard />)} />
        <Route path="/admin/data" element={admin(<AdminData />)} />
        <Route path="/admin/reports" element={admin(<AdminReports />)} />
        <Route path="/admin/poster/:id" element={admin(<Poster />)} />
        <Route path="/admin/destinations" element={admin(<ManageDestinations />)} />
        <Route path="/admin/users" element={admin(<ManageUsers />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
    <Footer />
  </div>
);
export default App;
