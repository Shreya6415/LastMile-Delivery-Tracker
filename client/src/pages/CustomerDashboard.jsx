import { useEffect, useState } from 'react';
import api from '../api';
import DynamicOrderForm from '../components/DynamicOrderForm';
import TrackingTimeline from '../components/TrackingTimeline';

export default function CustomerDashboard() {
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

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

  function handleOrderCreated(order) {
    setOrders((o) => [order, ...o]);
  }

  return (
    <div className="dashboard">
      <div className="dashboard-col">
        <DynamicOrderForm onOrderCreated={handleOrderCreated} />
      </div>

      <div className="dashboard-col">
        <div className="card">
          <h3>My Orders</h3>
          {loading && <p className="muted">Loading orders...</p>}
          {!loading && orders.length === 0 && <p className="muted">No orders yet.</p>}
          <ul className="order-list">
            {orders.map((o) => (
              <li key={o._id} className={`order-row ${selected?._id === o._id ? 'active' : ''}`} onClick={() => setSelected(o)}>
                <div>
                  <strong>#{o._id.slice(-6)}</strong> — {o.status}
                </div>
                <div className="muted">
                  {o.pickupAddress} → {o.dropAddress}
                </div>
                <div className="muted">₹{o.charges?.totalCharge}</div>
              </li>
            ))}
          </ul>
        </div>

        {selected && (
          <div className="card">
            <h3>Tracking: #{selected._id.slice(-6)}</h3>
            <p>
              Agent: {selected.assignedAgent ? `${selected.assignedAgent.name} (${selected.assignedAgent.phone || 'n/a'})` : 'Not yet assigned'}
            </p>
            <TrackingTimeline history={selected.trackingHistory} />
          </div>
        )}
      </div>
    </div>
  );
}
