'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function DriverPage() {
  const queryClient = useQueryClient();
  const { data: shipments } = useQuery({ queryKey: ['driver-shipments'], queryFn: () => apiFetch<any[]>('/shipments') });

  const podMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/shipments/${id}/proof`, {
        method: 'POST',
        body: JSON.stringify({ receiverName: 'Authorized Receiver', remarks: 'Delivered via Driver App' }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['driver-shipments'] }),
  });

  return (
    <AppShell title="Driver Task Interface">
      <div className="space-y-4">
        {(shipments || []).map((s: any) => (
          <div key={s.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex justify-between items-center">
            <div>
              <p className="font-semibold text-sm">{s.trackingNumber}</p>
              <p className="text-xs text-slate-500">{s.pickupCity} → {s.deliveryCity} • {s.status}</p>
            </div>
            {s.status !== 'DELIVERED' && (
              <button
                onClick={() => podMutation.mutate(s.id)}
                className="px-3 py-1.5 bg-teal-600 text-white text-xs font-medium rounded-lg"
              >
                Confirm Delivery (POD)
              </button>
            )}
          </div>
        ))}
      </div>
    </AppShell>
  );
}
