# My Movie Ratings - Netflix Style UI

A beautiful Netflix-inspired web application to visualize and explore your movie ratings from IMDb.

## Features

- 🎬 **Netflix-style UI** - Dark theme with modern, sleek design
- 🖼️ **TMDB Movie Posters** - Real movie posters fetched from The Movie Database API
- 🎭 **Actor & Director Leaderboards** - Bayesian rankings for your most-watched filmmakers and stars
- 📊 **Rating Visualization** - Color-coded ratings with intuitive understanding
- 🔍 **Advanced Filtering** - Filter by rating, year, genre, type, and search
- 📈 **Statistics Dashboard** - View total movies, average rating, and rating distribution
- 🎯 **Smart Sorting** - Sort by date, rating, year, IMDb rating, or title
- 🔗 **IMDb Integration** - Direct links to IMDb pages for each movie
- 📱 **Responsive Design** - Works beautifully on desktop, tablet, and mobile

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory and add the following (update the values to match your environment):
   ```
   # Frontend + backend shared settings
   VITE_TMDB_TOKEN=your_tmdb_token_here
   TMDB_TOKEN=your_tmdb_token_here
   VITE_API_URL=http://localhost:4000
   
   # API server + MongoDB
   MONGO_URI=mongodb://localhost:27017/movie_app
   MONGO_DB_NAME=movie_app
   SERVER_PORT=4000
   ```
   - `VITE_TMDB_TOKEN` keeps the legacy fallback alive in the browser.
   - `TMDB_TOKEN` is used on the server to hydrate the Mongo cache.
   - Update `MONGO_URI` if you run MongoDB elsewhere (Atlas, Docker, etc.).

3. Seed MongoDB with your existing CSV data:
   ```bash
   npm run seed:db
   ```
   This script reads `movie_ratings.csv`, normalizes numeric fields, and upserts everything into the `movies` collection.

4. Start the API server (Mongo + TMDB cache):
   ```bash
   npm run server
   ```

5. Start the React frontend:
```bash
npm run dev
```

6. Open your browser and navigate to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Usage

- **Search**: Use the search bar to find movies by title, director, or genre
- **Filter**: Use the dropdown filters to narrow down your collection
- **Hover**: Hover over movie cards to see detailed information
- **Sort**: Change the sort order to organize your movies differently

## Rating System

Ratings are color-coded for quick visual understanding:
- **9-10**: Green (Excellent)
- **7-8**: Yellow-Green (Great/Good)
- **5-6**: Orange (Decent/Average)
- **1-4**: Red (Below Average to Terrible)

## Architecture Overview

```mermaid
graph TD
  CSV[(IMDb CSV)] -->|seedDatabase.js| MongoDB[(MongoDB - movie_app)]
  TMDB((TMDB API)) <-->|cache miss| API[[Express API]]
  MongoDB --> API
  API -->|/api/movies| Frontend[(React + Vite)]
  Frontend -->|/api/tmdb/poster & /api/tmdb/director| API
  API -->|cached posters + headshots| MongoDB
```

- `seedDatabase.js` imports the CSV and keeps MongoDB as the source of truth.
- The Express API exposes REST endpoints (`/api/movies`, `/api/tmdb/poster/:imdbId`, `/api/tmdb/director/:name`).
- TMDB calls only happen on the backend and the results are persisted inside the `tmdb_assets` collection so subsequent requests are instant.
- The frontend fetches movies from `/api/movies` (with CSV fallback) and now uses the cached endpoints for posters/headshots, defaulting to the old direct-to-TMDB logic if the API is down.

## Project Structure

```
movie_app_v1/
├── public/
│   └── movie_ratings.csv         # Source export from IMDb
├── server/                       # New Express API + scripts
│   ├── config/db.js              # Mongo client helper
│   ├── routes/                   # /api/movies + /api/tmdb routes
│   ├── services/tmdbCache.js     # TMDB fetch + persistence logic
│   ├── scripts/seedDatabase.js   # CSV → Mongo migration
│   └── utils/transformMovie.js   # Normalizes CSV rows
├── src/                          # React frontend
│   ├── components/               # UI building blocks
│   ├── services/tmdb.js          # Uses API cache with TMDB fallback
│   ├── App.jsx / App.css         # Main experience
│   └── ...
├── vite.config.js                # Includes /api proxy to localhost:4000
├── package.json                  # Shared dependencies + scripts
└── README.md
```

## Technologies Used

- React 18 + Vite
- Express 4 (API server)
- MongoDB (movie + TMDB asset storage)
- PapaParse (CSV ingestion)
- TMDB API (poster + headshot enrichment)
- CSS3 (Custom Netflix-inspired styling)

## License

MIT
