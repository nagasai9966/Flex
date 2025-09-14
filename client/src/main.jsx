import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import Dashboard from './pages/Dashboard.jsx'
import PropertyPage from './pages/PropertyPage.jsx'
import './index.css'

function Shell({ children }) {
  return (
    <div>
      <nav className="sticky top-0 z-10 bg-white/70 backdrop-blur border-b">
        <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-4">
          <a href="/" className="font-semibold">Flex Living</a>
          <a href="/" className="text-sm text-gray-700 hover:underline">Dashboard</a>
          <a href="/property" className="text-sm text-gray-700 hover:underline">Property Page (Reviews)</a>
        </div>
      </nav>
      {children}
    </div>
  )
}

const router = createBrowserRouter([
  { path: '/', element: <Shell><Dashboard /></Shell> },
  { path: '/property', element: <Shell><PropertyPage /></Shell> },
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
