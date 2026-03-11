import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/"             element={<App />} />
        <Route path="/u/:username"  element={<ProfilePage />} />
        <Route path="/dashboard"    element={<DashboardPage />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)
