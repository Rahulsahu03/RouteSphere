'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Bot, Send, CheckCircle, XCircle } from 'lucide-react';

export default function AIAssistantPage() {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<any>(null);
  const [error, setError] = useState('');
  const queryClient = useQueryClient();

  const { data: approvals } = useQuery({
    queryKey: ['ai-approvals'],
    queryFn: () => apiFetch<any[]>('/ai/approvals'),
  });

  const askMutation = useMutation({
    mutationFn: (q: string) => apiFetch('/ai/assistant', { method: 'POST', body: JSON.stringify({ query: q }) }),
    onSuccess: (data) => {
      setError('');
      setResponse(data);
    },
    onError: (err: any) => setError(err.message),
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      apiFetch(`/ai/approvals/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-approvals'] }),
  });

  return (
    <AppShell title="AI Logistics Assistant & Human Approvals">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">Grounded Logistics Assistant</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) askMutation.mutate(query);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask about Bhopal-Indore SOP, delays, or fleet..."
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              disabled={askMutation.isPending}
              className="px-4 py-2 bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" /> Ask
            </button>
          </form>

          {error && <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg">{error}</div>}

          {response && (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p className="text-sm text-slate-800">{response.answer}</p>
              {response.sources?.length > 0 && (
                <div className="pt-2 border-t border-slate-200 text-xs text-slate-500">
                  Sources: {response.sources.map((s: any) => s.ref).join(', ')}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Pending Human Approvals</h2>
          {(approvals || []).length === 0 ? (
            <p className="text-sm text-slate-500">No pending agent approval requests.</p>
          ) : (
            <div className="space-y-3">
              {(approvals || []).map((a: any) => (
                <div key={a.id} className="p-4 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900">Action: {JSON.stringify(a.proposedAction)}</p>
                    <p className="text-xs text-slate-500">Status: {a.status}</p>
                  </div>
                  {a.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button onClick={() => decideMutation.mutate({ id: a.id, decision: 'APPROVED' })} className="text-teal-600">
                        <CheckCircle className="w-5 h-5" />
                      </button>
                      <button onClick={() => decideMutation.mutate({ id: a.id, decision: 'REJECTED' })} className="text-red-600">
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
