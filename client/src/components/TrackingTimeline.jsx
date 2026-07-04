const STATUS_COLORS = {
  Pending: '#9ca3af',
  Assigned: '#3b82f6',
  'Picked Up': '#6366f1',
  'In Transit': '#8b5cf6',
  'Out for Delivery': '#f59e0b',
  Delivered: '#22c55e',
  Failed: '#ef4444',
  Rescheduled: '#f97316',
  Cancelled: '#6b7280'
};

export default function TrackingTimeline({ history = [] }) {
  if (!history.length) {
    return <p className="muted">No tracking events yet.</p>;
  }

  // History is append-only and already stored chronologically; render oldest -> newest.
  return (
    <ol className="timeline">
      {history.map((event, idx) => (
        <li key={idx} className="timeline-item">
          <span
            className="timeline-dot"
            style={{ backgroundColor: STATUS_COLORS[event.status] || '#9ca3af' }}
          />
          <div className="timeline-content">
            <div className="timeline-header">
              <strong>{event.status}</strong>
              <span className="muted">{new Date(event.timestamp).toLocaleString()}</span>
            </div>
            <div className="muted">by {event.actor}</div>
            {event.note && <div>{event.note}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
