import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { ThardLogoMark } from '../../components/Icons.tsx';
import { useAuth } from '../../lib/authContext.tsx';

export function AdminLogin() {
  const { loginWithPassword, setupFirstAdmin, loginWithGoogleAccount } = useAuth();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [name, setName] = useState('Studio Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/bootstrap-status')
      .then((r) => r.json())
      .then((d) => {
        setNeedsSetup(Boolean(d.needsSetup));
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupFirstAdmin(name, email, password);
      } else {
        await loginWithPassword(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogleAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#7c3aed] via-[#c026d3] to-[#f58a4f] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-md bg-white rounded-[28px] shadow-[0_32px_80px_-20px_rgba(20,10,45,0.45)] p-7 sm:p-9">
        <div className="flex items-center justify-between mb-7">
          <div className="flex items-center gap-3">
            <ThardLogoMark brandName="Thard Studio" size="sm" />
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-neutral-950">
                Thard Studio Admin
              </h1>
              <p className="text-xs text-neutral-500">Content & Studio Console</p>
            </div>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-950"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Site</span>
          </Link>
        </div>

        {checking ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#7c3aed]" />
          </div>
        ) : (
          <>
            {needsSetup && (
              <div className="mb-5 rounded-2xl bg-[#fff0ea] border border-[#f58a4f]/30 p-4 text-xs text-neutral-800 space-y-1">
                <div className="font-semibold flex items-center gap-1.5 text-neutral-950">
                  <ShieldCheck className="w-4 h-4 text-[#7c3aed]" />
                  <span>First-run Admin Setup</span>
                </div>
                <p className="text-neutral-600 leading-relaxed">
                  Create your initial administrator email and password to unlock the studio console.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {needsSetup && (
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                    Full name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:border-[#7c3aed] outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@thardstudio.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:border-[#7c3aed] outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                  {needsSetup ? 'Choose password (min 8 chars)' : 'Password'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={needsSetup ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:border-[#7c3aed] outline-none"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display text-sm font-semibold text-white bg-gradient-to-r from-[#7c3aed] via-[#c026d3] to-[#f58a4f] hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>{needsSetup ? 'Claim Admin Account' : 'Sign in'}</span>
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-neutral-400">
              <div className="flex-1 h-px bg-neutral-200" />
              <span>or</span>
              <div className="flex-1 h-px bg-neutral-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleLoading}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-sm font-medium text-neutral-800 transition-colors cursor-pointer"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
