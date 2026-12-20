'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Search } from 'lucide-react';

export default function ShipmentsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const queryClient = useQueryClient();

  const { data: shipments, isLoading } = useQuery({
    queryKey: ['shipments', search, status],
    queryFn: () => apiFetch<any[]>(`/shipments?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      apiFetch(`/shipments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, reason: 'Updated from Shipments console' }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shipments'] }),
  });

  return (
    <AppShell title="Shipment Management">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search tracking # or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="">All Statuses</option>
            <option value="CREATED">CREATED</option>
            <option value="READY_FOR_DISPATCH">READY_FOR_DISPATCH</option>
            <option value="ASSIGNED">ASSIGNED</option>
            <option value="IN_TRANSIT">IN_TRANSIT</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="DELAYED">DELAYED</option>
          </select>
        </div>

        {isLoading ? (
          <div className="h-48 bg-slate-100 animate-pulse rounded-lg" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Tracking #</th>
                  <th className="px-4 py-3">Origin → Destination</th>
                  <th className="px-4 py-3">Weight</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(shipments || []).map((s: any) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{s.trackingNumber}</td>
                    <td className="px-4 py-3 text-slate-600">{s.pickupCity} → {s.deliveryCity}</td>
                    <td className="px-4 py-3 text-slate-600">{s.weightKg} kg</td>
                    <td className="px-4 py-3">{s.priority}</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">{s.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      {s.status === 'CREATED' && (
                        <button
                          onClick={() => transitionMutation.mutate({ id: s.id, nextStatus: 'READY_FOR_DISPATCH' })}
                          className="text-xs px-2.5 py-1 bg-teal-600 text-white rounded hover:bg-teal-700"
                        >
                          Mark Ready
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
