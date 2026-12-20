'use client';
import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function CustomerTrackingPage() {
  const [trk, setTrk] = useState('RS-2026-10001');
  const [shipment, setShipment] = useState<any>(null);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const data = await apiFetch(`/shipments/${encodeURIComponent(trk)}`);
      setShipment(data);
    } catch (err: any) {
      setShipment(null);
      setError(err.message);
    }
  };

  return (
    <AppShell title="Customer Tracking Portal">
      <div className="max-w-2xl bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <form onSubmit={handleTrack} className="flex gap-2">
          <input
            type="text"
            value={trk}
            onChange={(e) => setTrk(e.target.value)}
            placeholder="Enter Tracking Number (e.g. RS-2026-10001)"
            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button type="submit" className="px-4 py-2 bg-blue-700 text-white rounded-lg text-sm font-medium">Track</button>
        </form>
        {error && <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg">{error}</div>}
        {shipment && (
          <div className="p-4 bg-slate-50 rounded-lg space-y-2 text-sm">
            <p className="font-semibold text-slate-900">{shipment.trackingNumber} — {shipment.status}</p>
            <p className="text-slate-600">{shipment.pickupCity} → {shipment.deliveryCity}</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
