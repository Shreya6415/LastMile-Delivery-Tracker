import { useEffect, useState } from 'react';
import api from '../api';
import TrackingTimeline from '../components/TrackingTimeline';

const TABS = ['Orders', 'Zones', 'Rate Cards', 'Agents'];

export default function AdminDashboard() {
  const [tab, setTab] = useState('Orders');
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [zones, setZones] = useState([]);
  const [rateCards, setRateCards] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    try {
      const [ordersRes, zonesRes, rateCardsRes, agentsRes] = await Promise.all([
        api.get('/orders'),
        api.get('/admin/zones'),
        api.get('/admin/rate-cards'),
        api.get('/admin/agents')
      ]);
      setOrders(ordersRes.data.orders);
      setZones(zonesRes.data.zones);
      setRateCards(rateCardsRes.data.rateCards);
      setAgents(agentsRes.data.agents);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  if (loading) return <div className="page-center">Loading admin dashboard...</div>;

  return (
    <div className="admin-dashboard">
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'tab active' : 'tab'} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Orders' && (
        <div className="dashboard">
          <div className="dashboard-col">
            <div className="card">
              <h3>All Orders ({orders.length})</h3>
              <ul className="order-list">
                {orders.map((o) => (
                  <li key={o._id} className={`order-row ${selected?._id === o._id ? 'active' : ''}`} onClick={() => setSelected(o)}>
                    <div>
                      <strong>#{o._id.slice(-6)}</strong> — {o.status}
                    </div>
                    <div className="muted">Customer: {o.customer?.name}</div>
                    <div className="muted">Agent: {o.assignedAgent?.name || 'Unassigned'}</div>
                    <div className="muted">₹{o.charges?.totalCharge} · {o.paymentType}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="dashboard-col">
            {selected && (
              <div className="card">
                <h3>Order #{selected._id.slice(-6)}</h3>
                <p>{selected.pickupAddress} → {selected.dropAddress}</p>
                <p>Failures so far: {selected.failureCount}</p>
                <TrackingTimeline history={selected.trackingHistory} />
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'Zones' && (
        <div className="card">
          <h3>Zones</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Pincodes</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z._id}>
                  <td>{z.name}</td>
                  <td>{z.pincodes.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Rate Cards' && (
        <div className="card">
          <h3>Rate Cards</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Pickup Zone</th>
                <th>Drop Zone</th>
                <th>Type</th>
                <th>Rate/kg</th>
                <th>Min Charge</th>
                <th>COD Flat</th>
                <th>COD %</th>
              </tr>
            </thead>
            <tbody>
              {rateCards.map((r) => (
                <tr key={r._id}>
                  <td>{r.pickupZone?.name}</td>
                  <td>{r.dropZone?.name}</td>
                  <td>{r.customerType}</td>
                  <td>₹{r.ratePerKg}</td>
                  <td>₹{r.minCharge}</td>
                  <td>₹{r.codSurchargeFlat}</td>
                  <td>{r.codSurchargePercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Agents' && (
        <div className="card">
          <h3>Delivery Agents</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Available</th>
                <th>Current Location (lng, lat)</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a._id}>
                  <td>{a.name}</td>
                  <td>{a.email}</td>
                  <td>{a.isAvailable ? 'Yes' : 'No'}</td>
                  <td>{a.currentLocation?.coordinates?.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
