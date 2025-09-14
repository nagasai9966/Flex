import React, { useEffect, useMemo, useState } from 'react'
import { fetchHostaway, setApproval, fetchApproved, fetchGoogle } from '../lib/api'
import { Check, Filter, Star, Search, Globe, Home, ThumbsUp, Calendar, SortAsc } from 'lucide-react'
import { motion } from 'framer-motion'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import clsx from 'classnames'

function GoogleExploration() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    fetchGoogle().then(setData).catch(err => setError(err.message))
  }, [])
  if (error) return <div className="text-sm text-red-600">{error}</div>
  if (!data) return <div className="text-sm">Loading…</div>
  if ((data.reviews || []).length === 0) return <div className="text-sm text-gray-600">Connect Google Places API in <code>server/.env</code> or use <code>?mock=1</code>.</div>
  return (
    <div className="text-sm">
      <div>Place rating: <span className="font-medium">{data.rating ?? 'N/A'}</span></div>
      <div>Fetched reviews: <span className="font-medium">{data.count ?? (data.reviews || []).length}</span></div>
    </div>
  )
}

function Badge({ children, className }) {
  return <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-gray-200', className)}>{children}</span>
}

function Card({ title, children, actions }) {
  return (
    <div className="bg-white rounded-2xl shadow p-4 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <div>{actions}</div>
      </div>
      {children}
    </div>
  )
}

function ListingTable({ reviews, approvals, onToggle }) {
  return (
    <table className="min-w-full text-sm">
      <thead className="text-left text-gray-600">
        <tr>
          <th className="py-2">Listing</th>
          <th className="py-2">Guest</th>
          <th className="py-2">Rating</th>
          <th className="py-2">Submitted</th>
          <th className="py-2">Approved</th>
        </tr>
      </thead>
      <tbody>
        {reviews.map(r => (
          <tr key={r.id} className="border-t">
            <td className="py-2 pr-2">{r.listingName}</td>
            <td className="py-2 pr-2">{r.guestName || '—'}</td>
            <td className="py-2 pr-2">{typeof r.overallRating === 'number' ? r.overallRating.toFixed(1) : '—'}</td>
            <td className="py-2 pr-2">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}</td>
            <td className="py-2">
              <button
                onClick={() => onToggle(r.id, !approvals[r.id])}
                className={clsx('inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium',
                  approvals[r.id] ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                )}
                aria-pressed={approvals[r.id] ? 'true' : 'false'}
              >
                <Check size={14} /> {approvals[r.id] ? 'Approved' : 'Approve'}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function useFilters() {
  const [query, setQuery] = useState('')
  const [minRating, setMinRating] = useState(0)
  const [listing, setListing] = useState('all')
  const [onlyUnapproved, setOnlyUnapproved] = useState(false)

  const [category, setCategory] = useState('all')
  const [channel, setChannel] = useState('all')
  const [sortBy, setSortBy] = useState('none')

  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  return {
    query, setQuery,
    minRating, setMinRating,
    listing, setListing,
    onlyUnapproved, setOnlyUnapproved,
    category, setCategory,
    channel, setChannel,
    sortBy, setSortBy,
    startDate, setStartDate,
    endDate, setEndDate
  }
}

function PublicPreview({ onRefresh }) {
  const [data, setData] = useState([])
  useEffect(() => {
    fetchApproved().then(d => setData(d.reviews)).catch(() => setData([]))
  }, [onRefresh])
  return (
    <div className="space-y-3">
      {data.length === 0 && <p className="text-sm text-gray-600">No approved reviews yet.</p>}
      {data.map(r => (
        <div key={r.id} className="rounded-xl border p-3">
          <div className="flex items-center gap-2 mb-1">
            <Home size={16} /> <span className="font-medium">{r.listingName}</span>
            <Badge className="ml-auto">{typeof r.overallRating === 'number' ? `${r.overallRating}/10` : 'N/A'}</Badge>
          </div>
          <p className="text-sm">{r.text}</p>
          <div className="mt-1 text-xs text-gray-600">— {r.guestName || 'Guest'} on {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}</div>
        </div>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [payload, setPayload] = useState({ reviews: [], listings: [], count: 0 })
  const [approvals, setApprovals] = useState({})

  const filters = useFilters()

  useEffect(() => {
    let mounted = true
    setLoading(true)
    fetchHostaway()
      .then(data => {
        if (!mounted) return
        setPayload(data)
        const initial = {}
        data.reviews.forEach(r => { initial[r.id] = r.approved })
        setApprovals(initial)
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
    return () => { mounted = false }
  }, [])

  const derived = useMemo(() => {
    const all = payload.reviews || []
    const listings = (payload.listings || []).map(l => l.listingName)
    const channels = Array.from(new Set(all.flatMap(r => [r.source, r.type].filter(Boolean))))
    const categories = Array.from(new Set(all.flatMap(r => Object.keys(r.categories || {}))))
    return { listings, channels, categories }
  }, [payload.reviews, payload.listings])

  const filtered = useMemo(() => {
    const sd = filters.startDate ? new Date(filters.startDate) : null
    const ed = filters.endDate ? new Date(filters.endDate) : null

    let arr = (payload.reviews || []).filter(r => {
      const matchesQuery = filters.query.length === 0 || (r.text || '').toLowerCase().includes(filters.query.toLowerCase())
      const meetsRating = (typeof r.overallRating !== 'number') ? true : r.overallRating >= filters.minRating
      const matchesListing = filters.listing === 'all' || r.listingName === filters.listing
      const unapprovedOk = !filters.onlyUnapproved || !approvals[r.id]

      const matchesCategory = filters.category === 'all'
        ? true
        : (r.categories && Object.keys(r.categories).includes(filters.category) && r.categories[filters.category] != null)

      const matchesChannel = (() => {
        if (filters.channel === 'all') return true
        const set = new Set([r.source, r.type].filter(Boolean))
        return set.has(filters.channel)
      })()

      const inDateRange = (() => {
        if (!sd && !ed) return true
        if (!r.submittedAt) return false
        const d = new Date(r.submittedAt)
        if (sd && d < sd) return false
        if (ed) {
          const end = new Date(ed); end.setHours(23,59,59,999)
          if (d > end) return false
        }
        return true
      })()

      return matchesQuery && meetsRating && matchesListing && unapprovedOk && matchesCategory && matchesChannel && inDateRange
    })

    const cmp = (a, b) => {
      switch (filters.sortBy) {
        case 'ratingDesc': return (b.overallRating ?? -Infinity) - (a.overallRating ?? -Infinity)
        case 'ratingAsc':  return (a.overallRating ?? Infinity) - (b.overallRating ?? Infinity)
        case 'dateDesc':   return new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0)
        case 'dateAsc':    return new Date(a.submittedAt || 0) - new Date(b.submittedAt || 0)
        default: return 0
      }
    }
    arr.sort(cmp)
    return arr
  }, [payload.reviews, filters, approvals])

  const timelineData = useMemo(() => {
    const map = new Map()
    filtered.forEach(r => {
      if (!r.submittedAt) return
      const d = new Date(r.submittedAt)
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
      map.set(key, (map.get(key) || 0) + 1)
    })
    return Array.from(map.entries()).sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => ({ month: k, count: v }))
  }, [filtered])

  const toggleApproval = async (id, next) => {
    try {
      await setApproval(id, next)
      setApprovals(prev => ({ ...prev, [id]: next }))
    } catch (e) {
      alert('Failed to update approval')
    }
  }

  if (loading) return <div className="p-6">Loading…</div>
  if (error) return <div className="p-6 text-red-600">Error: {error}</div>

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
      <header className="flex items-center gap-3">
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2">
          <Globe size={24} />
          <h1 className="text-2xl font-bold">Flex Living Reviews Dashboard</h1>
        </motion.div>
        <Badge className="ml-auto">Total Reviews: {payload.count}</Badge>
      </header>

      <div className="grid md:grid-cols-3 gap-4">
        <Card title="Filters" actions={<Filter size={16} />}>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Search size={16} />
              <input
                className="flex-1 rounded-xl border px-3 py-2 text-sm"
                placeholder="Search review text…"
                value={filters.query}
                onChange={e => filters.setQuery(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-600">Min Rating</label>
                <input type="range" min="0" max="10" value={filters.minRating} onChange={e => filters.setMinRating(Number(e.target.value))} className="w-full"/>
                <div className="text-xs text-right">{filters.minRating}</div>
              </div>
              <div>
                <label className="text-xs text-gray-600">Listing</label>
                <select className="w-full rounded-xl border px-3 py-2 text-sm" value={filters.listing} onChange={e => filters.setListing(e.target.value)}>
                  <option value="all">All</option>
                  {derived.listings.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-600">Category</label>
                <select className="w-full rounded-xl border px-3 py-2 text-sm" value={filters.category} onChange={e => filters.setCategory(e.target.value)}>
                  <option value="all">All</option>
                  {derived.categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-600">Channel</label>
                <select className="w-full rounded-xl border px-3 py-2 text-sm" value={filters.channel} onChange={e => filters.setChannel(e.target.value)}>
                  <option value="all">All</option>
                  {derived.channels.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <Calendar size={16} />
                <input type="date" className="flex-1 rounded-xl border px-3 py-2 text-sm" value={filters.startDate} onChange={e => filters.setStartDate(e.target.value)} />
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={16} />
                <input type="date" className="flex-1 rounded-xl border px-3 py-2 text-sm" value={filters.endDate} onChange={e => filters.setEndDate(e.target.value)} />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={filters.onlyUnapproved} onChange={e => filters.setOnlyUnapproved(e.target.checked)} />
              Show only unapproved
            </label>

            <div className="flex items-center gap-2">
              <SortAsc size={16} />
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={filters.sortBy} onChange={e => filters.setSortBy(e.target.value)}>
                <option value="none">No sorting</option>
                <option value="ratingDesc">Rating: High → Low</option>
                <option value="ratingAsc">Rating: Low → High</option>
                <option value="dateDesc">Date: Newest → Oldest</option>
                <option value="dateAsc">Date: Oldest → Newest</option>
              </select>
            </div>
          </div>
        </Card>

        <Card title="Listings Overview" actions={<Home size={16} />}>
          <div className="space-y-2">
            {(payload.listings || []).map(l => (
              <div key={l.listingName} className="flex items-center gap-2">
                <span className="truncate">{l.listingName}</span>
                <Badge className="ml-auto">{l.totalReviews} reviews</Badge>
                <Badge><Star size={12} className="inline mr-1" /> {l.avgRating ?? 'N/A'}</Badge>
                <Badge className="bg-green-100 text-green-700"><ThumbsUp size={12} className="inline mr-1" /> {l.approvedCount}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Google Reviews (exploration)">
          <GoogleExploration />
        </Card>

        <Card title="Review Volume (by month)">
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="count" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Reviews" actions={<Badge>{filtered.length} shown</Badge>}>
        <ListingTable reviews={filtered} approvals={approvals} onToggle={toggleApproval} />
      </Card>

      <Card title="Public Reviews Preview">
        <PublicPreview onRefresh={approvals} />
      </Card>
    </div>
  )
}
