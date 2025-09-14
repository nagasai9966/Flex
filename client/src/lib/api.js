export async function fetchHostaway() {
  const res = await fetch('/api/reviews/hostaway');
  if (!res.ok) throw new Error('Failed to fetch reviews');
  return res.json();
}

export async function setApproval(id, approved) {
  const res = await fetch('/api/reviews/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, approved })
  });
  if (!res.ok) throw new Error('Failed to update approval');
  return res.json();
}

export async function fetchApproved() {
  const res = await fetch('/api/reviews/approved');
  if (!res.ok) throw new Error('Failed to fetch approved');
  return res.json();
}

export async function fetchGoogle() {
  const res = await fetch('/api/reviews/google');
  if (!res.ok) throw new Error('Failed to fetch Google reviews');
  return res.json();
}
