'use client';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function WarehousesPage() {
  const { data: warehouses } = useQuery({ queryKey: ['warehouses'], queryFn: () => apiFetch<any[]>('/warehouses') });
  return (
    <AppShell title="Warehouse Management">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(warehouses || []).map((w: any) => (
          <div key={w.id} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-slate-900">{w.name}</h3>
              <span className="text-xs px-2 py-0.5 bg-slate-100 rounded">{w.code}</span>
            </div>
            <p className="text-sm text-slate-600">{w.address}</p>
            <p className="text-xs text-slate-500">Capacity: {w.usedUnits} / {w.capacityUnits} units</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
