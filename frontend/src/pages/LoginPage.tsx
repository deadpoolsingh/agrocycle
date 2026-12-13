import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Factory, LogIn, Tractor } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { User } from '../types';

export function LoginPage() {
  const { loginWithCredentials, loginAsDemoUser } = useAuth();
  const navigate = useNavigate();

  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [email, setEmail] = useState('farmer@agrocycle.in');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .getDemoUsers()
      .then((res) => setDemoUsers(res.users))
      .catch(() => {});
  }, []);

  const redirectForRole = (role: User['role']) => {
    navigate(role === 'farmer' ? '/farmer' : '/buyer');
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await loginWithCredentials(email, password);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOneClick = async (userId: number) => {
    setError('');
    setLoading(true);
    try {
      const user = await loginAsDemoUser(userId);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-900">Sign in to AgroCycle</h1>
        <p className="mt-2 text-slate-600">
          Use one-click demo accounts to explore the Farmer Hub or Buyer Hub immediately.
        </p>
      </div>

      {error && (
        <div className="mx-auto mt-6 max-w-xl rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        {/* One-Click Demo Accounts */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="text-lg font-bold text-slate-900">One-Click Demo Accounts</h2>
          <div className="grid gap-3">
            {demoUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={loading}
                onClick={() => handleOneClick(u.id)}
                className="flex items-center justify-between rounded-2xl border border-emerald-900/10 bg-white p-4 text-left shadow-sm transition hover:border-[#166534] hover:bg-[#DCFCE7]/40 disabled:opacity-50"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                      u.role === 'farmer'
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {u.role === 'farmer' ? (
                      <Tractor className="h-5 w-5" />
                    ) : (
                      <Factory className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{u.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          u.role === 'farmer'
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#EAB308]/20 text-amber-900'
                        }`}
                      >
                        {u.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {u.organization ? `${u.organization} • ` : ''}
                      {u.district}, {u.state}
                    </p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-semibold text-white">
                  Login
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Manual Form */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Credential Login</h2>
            <p className="mt-1 text-xs text-slate-500">
              All demo accounts use password <code className="rounded bg-slate-100 px-1.5 py-0.5">demo123</code>.
            </p>

            <form onSubmit={handleManualSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                <LogIn className="h-4 w-4 text-[#EAB308]" />
                Sign In
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
