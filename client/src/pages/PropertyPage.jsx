import React from 'react'
import PublicReviews from '../components/PublicReviews'

export default function PropertyPage() {
  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
      <section className="rounded-2xl bg-white shadow p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Shoreditch Heights — 2B N1 A</h1>
            <p className="text-sm text-gray-600">London • 2 guests • 1 bedroom • Wi‑Fi</p>
          </div>
          <div className="hidden md:block">
            <div className="h-16 w-28 rounded-xl bg-gray-200" aria-hidden="true"></div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white shadow p-6">
        <header className="mb-4">
          <h2 className="text-xl font-semibold">Guest reviews</h2>
          <p className="text-sm text-gray-600">Only reviews approved by management are displayed here.</p>
        </header>

        <PublicReviews />
      </section>
    </div>
  )
}
