'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { Truck, ShieldCheck } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { label: 'Fleet Admin', email: 'admin@routesphere.io', route: '/dashboard' },
  { label: 'Dispatcher', email: 'dispatcher@routesphere.io', route: '/dispatch' },
  { label: 'Driver', email: 'driver@routesphere.io', route: '/driver' },
  { label: 'Warehouse', email: 'warehouse@routesphere.io', route: '/warehouses' },
  { label: 'Customer', email: 'customer@routesphere.io', route: '/customer-tracking' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@routesphere.io');
  const [password, setPassword] = useState('RouteSphere@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<any>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('rs_access_token', data.accessToken);
      localStorage.setItem('rs_refresh_token', data.refreshToken);
      localStorage.setItem('rs_user', JSON.stringify(data.user));

      const role = data.user.role;
      if (role === 'DRIVER') router.push('/driver');
      else if (role === 'CUSTOMER') router.push('/customer-tracking');
      else if (role === 'WAREHOUSE_OPERATOR') router.push('/warehouses');
      else router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-blue-700 rounded-xl text-white">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">RouteSphere</h1>
            <p className="text-xs text-slate-500">Enterprise Fleet & Logistics Platform</p>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2.5">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>Quick-Fill Demo Roles (Dev Only)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('RouteSphere@123');
                }}
                className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
