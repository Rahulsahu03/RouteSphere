'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function DispatchPage() {
  const queryClient = useQueryClient();
  const [selectedDriver, setSelectedDriver] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['dispatch'],
    queryFn: () => apiFetch<any>('/dispatch'),
  });

  const assignMutation = useMutation({
    mutationFn: (shipmentId: string) =>
      apiFetch(`/shipments/${shipmentId}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          driverId: selectedDriver,
          vehicleId: selectedVehicle,
          idempotencyKey: `ui-assign-${shipmentId}-${Date.now()}`,
        }),
      }),
    onSuccess: () => {
      setError('');
      queryClient.invalidateQueries({ queryKey: ['dispatch'] });
    },
    onError: (err: any) => setError(err.message),
  });

  return (
    <AppShell title="Dispatch Center">
      {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Unassigned Shipments</h2>
          {isLoading ? (
            <div className="h-40 bg-slate-100 animate-pulse rounded-lg" />
          ) : (
            <div className="space-y-3">
              {(data?.unassignedShipments || []).map((s: any) => (
                <div key={s.id} className="p-4 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm">{s.trackingNumber} ({s.weightKg} kg)</p>
                    <p className="text-xs text-slate-500">{s.pickupCity} → {s.deliveryCity}</p>
                  </div>
                  <button
                    disabled={!selectedDriver || !selectedVehicle || assignMutation.isPending}
                    onClick={() => assignMutation.mutate(s.id)}
                    className="px-3 py-1.5 bg-blue-700 text-white text-xs font-medium rounded-lg disabled:opacity-50"
                  >
                    Assign Selected
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Select Driver & Vehicle</h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Available Driver</label>
            <select
              value={selectedDriver}
              onChange={(e) => setSelectedDriver(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">-- Choose Driver --</option>
              {(data?.availableDrivers || []).map((d: any) => (
                <option key={d.id} value={d.id}>{d.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Available Vehicle</label>
            <select
              value={selectedVehicle}
              onChange={(e) => setSelectedVehicle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">-- Choose Vehicle --</option>
              {(data?.availableVehicles || []).map((v: any) => (
                <option key={v.id} value={v.id}>{v.vehicleNumber} ({v.loadCapacityKg} kg)</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
