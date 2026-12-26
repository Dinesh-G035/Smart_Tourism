# AI-Based Smart Tourism Management System for Crowd Prediction and Tourist Safety

**Final Year Engineering Project — Review 0 (30% Scope Milestone)**

---

## 📌 Project Overview
The **AI-Based Smart Tourism Management System** is an intelligent web and hardware platform designed to tackle tourist overcrowding, bottlenecks, and safety hazards at major heritage and scenic destinations across Tamil Nadu.

For **Review 0 (First Review / 30% Foundation)**, the core **MERN (MongoDB, Express, React, Node.js)** application, authentication engine, destination discovery system, administrator CRUD controls, and database structure are completely implemented, while preparing the architectural foundation for subsequent AI/ML crowd forecasting (Review 1) and ESP32 IoT visitor gate telemetry (Review 2).

---

## 🚀 Review 0 Completed Features (30% Scope)

### 1. Frontend (React.js + Tailwind CSS + Lucide Icons)
- **Landing Page (`/`)**: Hero search, Tamil Nadu category exploration, featured attractions, and interactive project roadmap.
- **About Page (`/about`)**: Detailed breakdown of the overcrowding problem, safety vision, system objectives, and stakeholder roles.
- **Destinations Discovery (`/destinations`)**: Full-text search, district dropdown (Madurai, Nilgiris, Thanjavur, Chennai, etc.), category filter pills, sorting, and active filter reset.
- **Destination Details (`/destinations/:id`)**: High-resolution image gallery, exact GPS coordinates with map launcher, operating hours, ticket info, visitor facilities, nearby attractions, and an explicit **Future AI Module Preview Banner**.
- **Tourist Dashboard (`/dashboard`)**: Welcome banner, search shortcuts, wishlist count, and bookmarked destinations preview.
- **Wishlist & Favorites (`/favorites`)**: Saved destinations with one-click removal and instant synchronization.
- **Profile (`/profile`)**: Personal details viewer, name/phone editor, and password reset form.
- **Admin Dashboard (`/admin/dashboard`)**: Real-time aggregate statistics (Total Destinations, Registered Tourists, Wishlist Saves, Category distributions, and Recent feeds).
- **Destination Management (`/admin/destinations`)**: Complete CRUD operations (Add with image/coordinates, Edit existing, Delete with safety modal).
- **User Directory (`/admin/users`)**: Searchable tourist registry with contact info, registration timestamps, and favorite counters.

### 2. Backend (Node.js + Express.js REST API)
- **Authentication**: JWT token generation, bcryptjs password hashing, and user role validation.
- **REST Endpoints**:
  - `POST /api/auth/register` — Tourist account registration.
  - `POST /api/auth/login` — Account login returning JWT token.
  - `GET /api/auth/me` — Authenticated profile verification.
  - `GET /api/destinations` — Search, category, district, and sort filtering.
  - `GET /api/destinations/:id` — Single destination with nearby suggestions.
  - `POST /api/destinations` — Admin-only destination creation.
  - `PUT /api/destinations/:id` — Admin-only destination update.
  - `DELETE /api/destinations/:id` — Admin-only destination deletion.
  - `GET /api/destinations/admin/stats` — Admin dashboard analytics.
  - `GET /api/users/profile` & `PUT /api/users/profile` — User profile management.
  - `GET /api/users/favorites` — Populated wishlist places.
  - `POST /api/users/favorites/:id` & `DELETE /api/users/favorites/:id` — Bookmark toggling.
  - `GET /api/users` — Admin tourist registry.

### 3. Database (MongoDB + Mongoose)
- **Users Collection**: Schema with role guards (`tourist` vs `admin`) and relational ObjectId references for favorites.
- **Destinations Collection**: Schema storing GPS coordinates, categories, facilities arrays, multi-image galleries, and operational hours.
- **Seeded Dataset**: 14 authentic Tamil Nadu tourist spots pre-loaded.

---

## 🔑 Demonstration Credentials

| Role | Email | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Tourist (Demo)** | `tourist@smarttourism.com` | `tourist123` | Tourist Dashboard, Favorites, Profile, Discovery |
| **Administrator (Demo)** | `admin@smarttourism.com` | `admin123` | Admin Dashboard, Add/Edit/Delete Destinations, User Registry |

*Quick-fill buttons are provided on the Login page for one-click testing during presentations.*

---

## 🛠️ Installation & Setup Instructions

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB (Running locally on `127.0.0.1:27017` or configured via `.env`)

### 1. Clone & Seed Database
```bash
# Seed authentic Tamil Nadu dataset & demo accounts
cd backend
npm install
npm run seed
```

### 2. Start Backend Server
```bash
# In backend directory (Runs on port 5000)
npm start
```

### 3. Start Frontend Application
```bash
# In a new terminal, open frontend directory (Runs on port 5173)
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 📋 Review Demonstration Workflow

1. **Public Exploration**: Open `http://localhost:5173` → search for *"Madurai"* or filter by *"Temples"* → open *Meenakshi Amman Temple* details.
2. **Tourist Registration & Login**: Click *"Sign In"* → use the **Tourist Demo** button → login to view the Tourist Dashboard.
3. **Wishlist Management**: Browse destinations → click the Heart icon on destinations → open `/favorites` to verify saved places.
4. **Profile Management**: Navigate to `/profile` → edit name or phone → save changes.
5. **Admin Capabilities**: Logout → click *"Sign In"* → use the **Admin Demo** button → view `/admin/dashboard` metrics → go to `/admin/destinations` → Add a new destination → Edit it → Delete it → view `/admin/users`.

---

## 🗺️ Future Multi-Review Roadmap

- **Review 0 (Current - 30%)**: MERN Web Core, JWT Auth, Destination CRUD, User Wishlists, Database Design, System Architecture.
- **Review 1 (AI/ML Module)**: Python FastAPI microservice with Scikit-learn crowd forecasting models and temporal festival analysis.
- **Review 2 (IoT Subsystem)**: ESP32 microcontrollers with bidirectional IR sensors for live entry/exit gate visitor count streaming.
- **Review 3 (Safety Module)**: Automated SOS distress triggers, geo-fencing danger alerts, and emergency response dispatcher.
- **Review 4 (AI Recommendation)**: Dynamic alternative itinerary optimizer suggesting less-crowded nearby destinations.
- **Review 5 & 6 (Full System)**: Weather & traffic live feeds, tourism booking, and final evaluation.
