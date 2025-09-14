import React, { useEffect, useState } from 'react'
import { fetchApproved } from '../lib/api'
import { Home, Star } from 'lucide-react'

function RatingBadge({ value }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium">
      <Star size={12} /> {typeof value === 'number' ? `${value}/10` : 'N/A'}
    </span>
  )
}

export default function PublicReviews() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    setLoading(true)
    fetchApproved()
      .then(d => setData(d.reviews || []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div>Loading reviews…</div>
  if (error) return <div className="text-red-600">Failed to load: {error}</div>
  if (data.length === 0) return <div className="text-sm text-gray-600">No approved reviews yet.</div>

  return (
    <div className="space-y-4">
      {data.map(r => (
        <article key={r.id} className="rounded-2xl border bg-white p-4 shadow-sm">
          <header className="flex items-center gap-2 mb-1">
            <Home size={16} />
            <h4 className="font-semibold">{r.listingName}</h4>
            <div className="ml-auto"><RatingBadge value={r.overallRating} /></div>
          </header>
          <p className="text-sm leading-6">{r.text}</p>
          <footer className="mt-2 text-xs text-gray-600">— {r.guestName || 'Guest'} on {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}</footer>
        </article>
      ))}
    </div>
  )
}
