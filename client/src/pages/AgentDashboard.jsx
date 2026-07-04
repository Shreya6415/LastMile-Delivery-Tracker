import { useEffect, useState } from 'react';
import api from '../api';
import TrackingTimeline from '../components/TrackingTimeline';
import { useAuth } from '../context/AuthContext';

const NEXT_STATUS = {
  Assigned: ['Picked Up', 'Failed'],
  'Picked Up': ['In Transit', 'Failed'],
  'In Transit': ['Out for Delivery', 'Failed'],
  'Out for Delivery': ['Delivered', 'Failed']
};

export default function AgentDashboard() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [available, setAvailable] = useState(true);

  async function loadOrders() {
    setLoading(true);
    try {
      const { data } = await api.get('/orders');
      setOrders(data.orders);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function updateStatus(order, status) {
    setUpdating(true);
    try {
      const { data } = await api.patch(`/orders/${order._id}/status`, { status });
      setOrders((list) => list.map((o) => (o._id === order._id ? data.order : o)));
      setSelected(data.order);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status.');
    } finally {
      setUpdating(false);
    }
  }

  async function toggleAvailability() {
    const next = !available;
    try {
      await api.patch(`/admin/agents/${user._id}/availability`, { isAvailable: next });
      setAvailable(next);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update availability.');
    }
  }

  const activeOrders = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status));

  return (
    <div className="dashboard">
      <div className="dashboard-col">
        <div className="card">
          <div className="row space-between">
            <h3>My Deliveries</h3>
            <label className="row">
              <input type="checkbox" checked={available} onChange={toggleAvailability} /> Available for new assignments
            </label>
          </div>
          {loading && <p className="muted">Loading...</p>}
          {!loading && activeOrders.length === 0 && <p className="muted">No active deliveries assigned.</p>}
          <ul className="order-list">
            {activeOrders.map((o) => (
              <li key={o._id} className={`order-row ${selected?._id === o._id ? 'active' : ''}`} onClick={() => setSelected(o)}>
                <div>
                  <strong>#{o._id.slice(-6)}</strong> — {o.status}
                </div>
                <div className="muted">
                  {o.pickupAddress} → {o.dropAddress}
                </div>
                <div className="muted">Customer: {o.customer?.name} ({o.customer?.phone || 'n/a'})</div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="dashboard-col">
        {selected && (
          <div className="card">
            <h3>Update Status: #{selected._id.slice(-6)}</h3>
            <p>Payment: {selected.paymentType} · {selected.orderType}</p>
            <div className="row">
              {(NEXT_STATUS[selected.status] || []).map((status) => (
                <button key={status} disabled={updating} onClick={() => updateStatus(selected, status)}>
                  Mark as {status}
                </button>
              ))}
              {!NEXT_STATUS[selected.status] && <p className="muted">No further actions available for this status.</p>}
            </div>
            <TrackingTimeline history={selected.trackingHistory} />
          </div>
        )}
      </div>
    </div>
  );
}
