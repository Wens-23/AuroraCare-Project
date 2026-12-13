'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useProviderAuth, useToast } from '../../../providers';

export default function ProviderLoginPage() {
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { provider, providerLoading, refreshProvider } = useProviderAuth();
  const toast = useToast();
  const router = useRouter();

  useEffect(() => {
    if (!providerLoading && provider) {
      router.replace('/provider/dashboard');
    }
  }, [providerLoading, provider, router]);

  async function handleSubmit(e) {
    e.preventDefault();
    setMsg(null);
    const email = e.target.email.value.trim();
    const password = e.target.password.value;

    if (!email || !password) {
      setMsg({ kind: 'bad', text: 'Please enter both your professional email and password.' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/provider/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ kind: 'bad', text: data.error || 'Verification failed. Please check your credentials.' });
        return;
      }
      await refreshProvider();
      toast(`Welcome back, ${data.provider.name}!`, 'ok');
      router.push('/provider/dashboard');
    } catch (err) {
      setMsg({ kind: 'bad', text: err.message || 'Network error occurred while signing in.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid md:grid-cols-2 min-h-[calc(100vh-65px)]">
      {/* Left Brand Panel: Deep Forest Green */}
      <div className="hidden md:flex flex-col justify-between p-14 bg-[#1e5e3a] text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-dot-matrix-dark opacity-30 pointer-events-none"></div>

        <div className="relative z-10">
          <Link href="/" className="flex items-center gap-2.5 font-extrabold text-xl text-white">
            <span className="w-[34px] h-[34px] rounded-lg bg-white/10 flex items-center justify-center font-bold">
              ✚
            </span>
            <span>Aurora Care</span>
          </Link>
        </div>

        <div className="relative z-10 my-auto py-12 max-w-[430px]">
          <div className="inline-block bg-[#16482c] border border-[#2b794f] text-[#9ee86f] text-xs font-mono font-bold px-3 py-1 rounded-full mb-4">
            PROVIDER PORTAL ACCESS
          </div>
          <h2 className="text-[34px] font-extrabold leading-[1.12] tracking-tight mb-4">
            Verified Clinician <br />
            <span className="text-[#9ee86f]">Workspace.</span>
          </h2>
          <p className="text-[#d2ecd9] text-[15px] leading-relaxed mb-6">
            Sign in with your verified credentials to review patients booked with you, launch Google Meet consultations, and customize your available hours.
          </p>
          <div className="space-y-2.5 text-xs text-[#e3f4ea]">
            <div className="flex items-center gap-2">
              <span className="text-[#9ee86f] font-bold">✓</span> Dedicated per-provider patient booking queue
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#9ee86f] font-bold">✓</span> Direct patient contact &amp; clinical notes preview
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#9ee86f] font-bold">✓</span> Live 30-minute consultation slot controls
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-[#a3d8b5]">
          Verified by Aurora Credentialing Board
        </div>
      </div>

      {/* Right Form Panel: Warm Cream Canvas */}
      <div className="bg-[#faf7ee] flex items-center justify-center p-6 sm:p-10">
        <div className="bg-white border border-[#e6e1d4] rounded-2xl shadow-card p-8 w-full max-w-[430px]">
          <div className="inline-block bg-[#ebf5ee] text-[#1e5e3a] text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full mb-3">
            🩺 Doctor &amp; Caretaker Sign In
          </div>
          <h3 className="text-[#121412] text-xl font-extrabold mb-1">Provider Portal</h3>
          <p className="text-[13px] text-[#5f665e] mb-5">
            Enter your verified email and password to view your booked patients and schedule.
          </p>

          {msg && (
            <div className={'text-[13px] px-3.5 py-2.5 rounded-lg mb-4 font-semibold ' + (msg.kind === 'ok' ? 'bg-[#ebf5ee] text-[#1e5e3a] border border-[#d2ecd9]' : 'bg-[#fdf2f1] text-[#c93b32] border border-[#f3b5b1]')}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field mb-4">
              <label>Professional Email</label>
              <input name="email" type="email" placeholder="doctor@clinic.com" required />
            </div>

            <div className="field mb-5">
              <label>Password</label>
              <div className="relative">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  required
                  className="pr-16"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#1e5e3a] hover:underline"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button className="btn btn-primary w-full py-2.5" disabled={loading}>
              {loading ? 'Verifying Credentials…' : 'Sign In to Provider Portal →'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#e6e1d4] space-y-2 text-center text-[12.5px] text-[#5f665e]">
            <div>
              Not in the directory yet?{' '}
              <Link href="/provider-register" className="text-[#1e5e3a] font-bold hover:underline">
                Apply as a Provider →
              </Link>
            </div>
            <div>
              Patient?{' '}
              <Link href="/login" className="text-[#1e5e3a] font-bold hover:underline">
                Sign in to Patient Portal →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
