import { useState } from 'react';
import api from '../api';

const initialState = {
  pickupAddress: '',
  pickupPincode: '',
  pickupLat: '',
  pickupLng: '',
  dropAddress: '',
  dropPincode: '',
  dropLat: '',
  dropLng: '',
  length: '',
  breadth: '',
  height: '',
  actualWeight: '',
  orderType: 'B2C',
  paymentType: 'Prepaid'
};

export default function DynamicOrderForm({ onOrderCreated }) {
  const [form, setForm] = useState(initialState);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setQuote(null);
  }

  function buildQuotePayload() {
    return {
      pickupPincode: form.pickupPincode,
      dropPincode: form.dropPincode,
      dimensions: {
        length: Number(form.length),
        breadth: Number(form.breadth),
        height: Number(form.height)
      },
      actualWeight: Number(form.actualWeight),
      orderType: form.orderType,
      paymentType: form.paymentType
    };
  }

  async function handleGetQuote(e) {
    e.preventDefault();
    setError('');
    setQuoting(true);
    try {
      const { data } = await api.post('/orders/quote', buildQuotePayload());
      setQuote(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to calculate quote.');
    } finally {
      setQuoting(false);
    }
  }

  async function handleCreateOrder() {
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        ...buildQuotePayload(),
        pickupAddress: form.pickupAddress,
        dropAddress: form.dropAddress,
        pickupLocation: { lat: Number(form.pickupLat), lng: Number(form.pickupLng) },
        dropLocation: { lat: Number(form.dropLat), lng: Number(form.dropLng) }
      };
      const { data } = await api.post('/orders', payload);
      onOrderCreated?.(data.order);
      setForm(initialState);
      setQuote(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create order.');
    } finally {
      setSubmitting(false);
    }
  }

  function useBrowserLocation(latField, lngField) {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser. Enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          [latField]: pos.coords.latitude.toFixed(6),
          [lngField]: pos.coords.longitude.toFixed(6)
        }));
      },
      () => setError('Could not fetch device location. Enter coordinates manually.')
    );
  }

  return (
    <form className="card order-form" onSubmit={handleGetQuote}>
      <h3>Create Order</h3>

      <div className="grid-2">
        <fieldset>
          <legend>Pickup</legend>
          <input
            placeholder="Pickup address"
            value={form.pickupAddress}
            onChange={(e) => update('pickupAddress', e.target.value)}
            required
          />
          <input
            placeholder="Pickup pincode"
            value={form.pickupPincode}
            onChange={(e) => update('pickupPincode', e.target.value)}
            required
          />
          <div className="row">
            <input placeholder="Lat" value={form.pickupLat} onChange={(e) => update('pickupLat', e.target.value)} required />
            <input placeholder="Lng" value={form.pickupLng} onChange={(e) => update('pickupLng', e.target.value)} required />
            <button type="button" onClick={() => useBrowserLocation('pickupLat', 'pickupLng')}>
              Use my location
            </button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Drop</legend>
          <input
            placeholder="Drop address"
            value={form.dropAddress}
            onChange={(e) => update('dropAddress', e.target.value)}
            required
          />
          <input
            placeholder="Drop pincode"
            value={form.dropPincode}
            onChange={(e) => update('dropPincode', e.target.value)}
            required
          />
          <div className="row">
            <input placeholder="Lat" value={form.dropLat} onChange={(e) => update('dropLat', e.target.value)} required />
            <input placeholder="Lng" value={form.dropLng} onChange={(e) => update('dropLng', e.target.value)} required />
          </div>
        </fieldset>
      </div>

      <fieldset>
        <legend>Package</legend>
        <div className="row">
          <input placeholder="Length (cm)" type="number" min="0" value={form.length} onChange={(e) => update('length', e.target.value)} required />
          <input placeholder="Breadth (cm)" type="number" min="0" value={form.breadth} onChange={(e) => update('breadth', e.target.value)} required />
          <input placeholder="Height (cm)" type="number" min="0" value={form.height} onChange={(e) => update('height', e.target.value)} required />
          <input placeholder="Actual weight (kg)" type="number" min="0" step="0.1" value={form.actualWeight} onChange={(e) => update('actualWeight', e.target.value)} required />
        </div>
        <div className="row">
          <select value={form.orderType} onChange={(e) => update('orderType', e.target.value)}>
            <option value="B2C">B2C</option>
            <option value="B2B">B2B</option>
          </select>
          <select value={form.paymentType} onChange={(e) => update('paymentType', e.target.value)}>
            <option value="Prepaid">Prepaid</option>
            <option value="COD">COD</option>
          </select>
        </div>
      </fieldset>

      {error && <p className="error">{error}</p>}

      <div className="row">
        <button type="submit" disabled={quoting}>
          {quoting ? 'Calculating...' : 'Get Quote'}
        </button>
        {quote && (
          <button type="button" disabled={submitting} onClick={handleCreateOrder}>
            {submitting ? 'Placing order...' : `Confirm & Pay ₹${quote.totalCharge}`}
          </button>
        )}
      </div>

      {quote && (
        <div className="quote-box">
          <p>Zone: {quote.pickupZone} → {quote.dropZone}</p>
          <p>Volumetric weight: {quote.volumetricWeight} kg</p>
          <p>Billable weight: {quote.billableWeight} kg (higher of actual vs volumetric)</p>
          <p>Freight charge: ₹{quote.freightCharge}</p>
          <p>COD surcharge: ₹{quote.codSurcharge}</p>
          <p className="total">Total: ₹{quote.totalCharge}</p>
        </div>
      )}
    </form>
  );
}
