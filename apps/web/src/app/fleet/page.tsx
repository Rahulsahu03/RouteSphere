'use client';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function FleetPage() {
  const { data: vehicles } = useQuery({ queryKey: ['vehicles'], queryFn: () => apiFetch<any[]>('/vehicles') });
  const { data: drivers } = useQuery({ queryKey: ['drivers'], queryFn: () => apiFetch<any[]>('/drivers') });

  return (
    <AppShell title="Fleet & Driver Management">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold mb-4">Vehicles ({vehicles?.length ?? 0})</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {(vehicles || []).map((v: any) => (
              <div key={v.id} className="p-3 bg-slate-50 rounded-lg flex justify-between items-center text-sm">
                <div>
                  <p className="font-medium">{v.vehicleNumber} ({v.vehicleType})</p>
                  <p className="text-xs text-slate-500">Capacity: {v.loadCapacityKg} kg • {v.fuelType}</p>
                </div>
                <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-800">{v.status}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold mb-4">Drivers ({drivers?.length ?? 0})</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {(drivers || []).map((d: any) => (
              <div key={d.id} className="p-3 bg-slate-50 rounded-lg flex justify-between items-center text-sm">
                <div>
                  <p className="font-medium">{d.fullName}</p>
                  <p className="text-xs text-slate-500">License: {d.licenseNumber} • Rating: {d.rating}</p>
                </div>
                <span className="px-2 py-0.5 text-xs rounded-full bg-teal-100 text-teal-800">{d.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
