'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useProviderAuth, useToast } from '../../../providers';
import Modal from '../../../../components/Modal';
import { normalizeTimeOption } from '../../../../lib/slots';

const STATUS_FILTERS = ['All', 'Upcoming', 'Completed', 'Cancelled'];

const STATUS_BADGE = {
  Upcoming: 'bg-[#ebf5ee] text-[#1e5e3a] border border-[#d2ecd9]',
  Completed: 'bg-[#faf7ee] text-[#121412] border border-[#e6e1d4]',
  Cancelled: 'bg-[#fdf2f1] text-[#c93b32] border border-[#f3b5b1]',
};

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'PT';
}

export default function ProviderDashboardPage() {
  const { provider, providerLoading, logoutProvider } = useProviderAuth();
  const router = useRouter();
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    if (!providerLoading && !provider) {
      router.replace('/provider/login');
    }
  }, [providerLoading, provider, router]);

  async function loadBookings() {
    setLoadingBookings(true);
    try {
      const res = await fetch('/api/provider/bookings', { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/provider/login');
        return;
      }
      const data = await res.json();
      setBookings(data.bookings || []);
    } catch {
      toast('Failed to load booked patients', 'bad');
    } finally {
      setLoadingBookings(false);
    }
  }

  useEffect(() => {
    if (provider) loadBookings();
  }, [provider]); // eslint-disable-line react-hooks/exhaustive-deps

  async function updateBookingStatus(bookingId, status) {
    setUpdatingId(bookingId);
    try {
      const res = await fetch('/api/provider/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not update appointment', 'bad');
        return;
      }
      toast(status === 'Completed' ? 'Appointment marked as completed' : 'Appointment cancelled', 'ok');
      await loadBookings();
    } finally {
      setUpdatingId(null);
      setCancelTarget(null);
    }
  }

  async function handleLogout() {
    await logoutProvider();
    toast('Signed out of Provider Portal', 'ok');
    router.push('/provider/login');
  }

  if (providerLoading || !provider) {
    return (
      <div className="bg-[#faf7ee] min-h-[calc(100vh-120px)] py-12 flex items-center justify-center">
        <p className="text-[#5f665e] font-semibold">Verifying Provider Session…</p>
      </div>
    );
  }

  const upcomingCount = bookings.filter((b) => b.status === 'Upcoming').length;
  const completedCount = bookings.filter((b) => b.status === 'Completed').length;
  const fromTime = normalizeTimeOption(provider.availableFrom) || '9:00 AM';
  const toTime = normalizeTimeOption(provider.availableTo) || '5:00 PM';

  const filtered = bookings.filter((b) => {
    if (statusFilter !== 'All' && b.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${b.patientName || ''} ${b.patientEmail || ''} ${b.patientPhone || ''} ${b.date || ''} ${b.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="bg-[#faf7ee] min-h-[calc(100vh-120px)] py-8">
      <div className="max-w-[1160px] mx-auto px-6 lg:px-8">
        {/* Top Portal Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-6 border-b border-[#e6e1d4]">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#1e5e3a] text-white flex items-center justify-center font-black text-lg shadow-sm flex-shrink-0">
              {initials(provider.name)}
            </div>
            <div>
              <div className="text-xs text-[#5f665e] font-semibold">
                <Link href="/provider/dashboard" className="text-[#1e5e3a] hover:underline">Provider Portal</Link> › Booked Patients
              </div>
              <h1 className="text-[24px] sm:text-[30px] font-extrabold text-[#121412] tracking-tight leading-tight">
                {provider.name}
              </h1>
              <div className="text-xs text-[#5f665e] flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[#1e5e3a]">{provider.specialty || provider.role}</span>
                <span>•</span>
                <span>{provider.email}</span>
              </div>
            </div>
          </div>

          {/* Portal Tab Navigation */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/provider/dashboard"
              className="btn btn-primary btn-sm font-bold"
            >
              👥 Booked Patients ({upcomingCount})
            </Link>
            <Link
              href="/provider/profile"
              className="btn btn-outline btn-sm font-bold"
            >
              🕒 My Profile &amp; Slots
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-ghost btn-sm text-[#c93b32] hover:bg-[#fdf2f1] font-bold"
            >
              🚪 Sign Out
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-[#e6e1d4] rounded-2xl p-4 shadow-card">
            <div className="text-xs font-bold text-[#5f665e] uppercase tracking-wider">Upcoming Patients</div>
            <div className="text-2xl font-extrabold text-[#1e5e3a] mt-1">{upcomingCount}</div>
            <div className="text-[11px] text-[#5f665e] mt-0.5">Scheduled appointments</div>
          </div>
          <div className="bg-white border border-[#e6e1d4] rounded-2xl p-4 shadow-card">
            <div className="text-xs font-bold text-[#5f665e] uppercase tracking-wider">Completed Visits</div>
            <div className="text-2xl font-extrabold text-[#121412] mt-1">{completedCount}</div>
            <div className="text-[11px] text-[#5f665e] mt-0.5">Finished consultations</div>
          </div>
          <div className="bg-white border border-[#e6e1d4] rounded-2xl p-4 shadow-card">
            <div className="text-xs font-bold text-[#5f665e] uppercase tracking-wider">Total Booked</div>
            <div className="text-2xl font-extrabold text-[#121412] mt-1">{bookings.length}</div>
            <div className="text-[11px] text-[#5f665e] mt-0.5">All-time patient bookings</div>
          </div>
          <Link
            href="/provider/profile"
            className="bg-[#ebf5ee] border border-[#d2ecd9] rounded-2xl p-4 shadow-card hover:brightness-95 transition block"
          >
            <div className="text-xs font-bold text-[#1e5e3a] uppercase tracking-wider">Active Daily Slots</div>
            <div className="text-lg font-extrabold text-[#121412] mt-1">{fromTime} – {toTime}</div>
            <div className="text-[11px] font-bold text-[#1e5e3a] mt-0.5">Click to adjust schedule &rarr;</div>
          </Link>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="bg-white border border-[#e6e1d4] rounded-2xl p-4 mb-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-1.5 flex-wrap">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={
                  'text-xs font-bold px-3 py-1.5 rounded-lg transition ' +
                  (statusFilter === s
                    ? 'bg-[#1e5e3a] text-white'
                    : 'bg-[#faf7ee] text-[#5f665e] border border-[#e6e1d4] hover:text-[#121412]')
                }
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-[#faf7ee] border border-[#e6e1d4] rounded-xl px-3 py-1.5 sm:w-[280px]">
            <span className="text-sm">🔍</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient name, email, date..."
              className="bg-transparent border-none outline-none text-xs text-[#121412] w-full"
            />
          </div>
        </div>

        {/* Booked Patients List */}
        {loadingBookings ? (
          <div className="bg-white border border-[#e6e1d4] rounded-2xl p-10 text-center text-sm text-[#5f665e] shadow-card">
            Loading your booked patients…
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#e6e1d4] rounded-2xl p-14 text-center shadow-card">
            <div className="w-14 h-14 rounded-2xl bg-[#faf7ee] border border-[#e6e1d4] text-2xl flex items-center justify-center mx-auto mb-3">
              🩺
            </div>
            <h3 className="font-extrabold text-[#121412] text-base mb-1">
              {bookings.length === 0 ? 'No patients booked yet' : 'No matching appointments'}
            </h3>
            <p className="text-xs text-[#5f665e] max-w-md mx-auto mb-4">
              {bookings.length === 0
                ? 'When patients book a consultation with you, their appointment details, contact info, and clinical notes will appear right here.'
                : 'Try switching the status filter or clearing your search query.'}
            </p>
            {bookings.length === 0 && (
              <Link href="/provider/profile" className="btn btn-outline btn-sm font-bold">
                Review Your Availability Slots &rarr;
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((b) => {
              const pd = b.patientDetails;
              const isUpcoming = b.status === 'Upcoming';
              return (
                <div
                  key={b.id}
                  className={
                    'bg-white border border-[#e6e1d4] border-l-4 rounded-2xl p-5 shadow-card ' +
                    (b.status === 'Cancelled'
                      ? 'border-l-[#d5d0c4] opacity-80'
                      : b.status === 'Completed'
                      ? 'border-l-[#121412]'
                      : 'border-l-[#1e5e3a]')
                  }
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="flex gap-3.5 items-start">
                      <div className="w-11 h-11 rounded-xl bg-[#ebf5ee] border border-[#d2ecd9] text-[#1e5e3a] flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                        {initials(b.patientName || b.patientEmail)}
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-base text-[#121412]">
                            {b.patientName || 'Patient'}
                          </span>
                          <span className={'text-[11px] font-bold px-2.5 py-0.5 rounded-full ' + (STATUS_BADGE[b.status] || 'bg-[#faf7ee] text-[#5f665e]')}>
                            {b.status}
                          </span>
                          <span className="text-[11px] font-mono text-[#5f665e]">#{b.id}</span>
                        </div>

                        <div className="text-xs text-[#5f665e] flex items-center gap-3 flex-wrap">
                          <span className="font-bold text-[#121412]">📅 {b.date} at {b.time}</span>
                          {b.plan && <span>💬 {b.plan}</span>}
                          {b.fee && <span className="font-bold text-[#1e5e3a]">💳 {b.fee}</span>}
                        </div>

                        <div className="flex items-center gap-4 text-xs flex-wrap pt-0.5">
                          {b.patientEmail && (
                            <a href={`mailto:${b.patientEmail}`} className="text-[#1e5e3a] font-bold hover:underline flex items-center gap-1">
                              <span>✉️</span> {b.patientEmail}
                            </a>
                          )}
                          {b.patientPhone && (
                            <a href={`tel:${b.patientPhone}`} className="text-[#1e5e3a] font-bold hover:underline flex items-center gap-1">
                              <span>📱</span> {b.patientPhone}
                            </a>
                          )}
                          {isUpcoming && b.meetUrl && (
                            <a
                              href={b.meetUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#1e5e3a] bg-[#ebf5ee] border border-[#cfe7d6] px-2.5 py-0.5 rounded-full font-bold hover:underline flex items-center gap-1"
                            >
                              <span>🎥</span> Join Google Meet
                            </a>
                          )}
                        </div>

                        {b.notes && (
                          <div className="bg-[#faf7ee] border border-[#e6e1d4] rounded-xl px-3.5 py-2 text-xs text-[#121412] mt-2">
                            <span className="font-bold text-[#5f665e] uppercase tracking-wider text-[10px] block mb-0.5">
                              Patient Clinical Notes
                            </span>
                            {b.notes}
                          </div>
                        )}

                        {pd && (pd.bloodGroup || pd.bloodPressure || pd.allergies || pd.medicalHistory || pd.currentMedications) && (
                          <div className="bg-[#f8fbf9] border border-[#d2ecd9] rounded-xl px-3.5 py-2.5 text-[11.5px] text-[#121412] mt-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {pd.bloodGroup && <div><span className="text-[#5f665e] font-bold">Blood Type:</span> {pd.bloodGroup}</div>}
                            {pd.bloodPressure && <div><span className="text-[#5f665e] font-bold">BP:</span> {pd.bloodPressure}</div>}
                            {pd.gender && <div><span className="text-[#5f665e] font-bold">Gender:</span> {pd.gender}</div>}
                            {pd.allergies && <div className="sm:col-span-2 lg:col-span-3"><span className="text-[#b45309] font-bold">Allergies:</span> {pd.allergies}</div>}
                            {pd.medicalHistory && <div className="sm:col-span-2 lg:col-span-3"><span className="text-[#5f665e] font-bold">History:</span> {pd.medicalHistory}</div>}
                            {pd.currentMedications && <div className="sm:col-span-2 lg:col-span-3"><span className="text-[#5f665e] font-bold">Medications:</span> {pd.currentMedications}</div>}
                          </div>
                        )}
                      </div>
                    </div>

                    {isUpcoming && (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          disabled={updatingId === b.id}
                          onClick={() => updateBookingStatus(b.id, 'Completed')}
                          className="btn btn-primary btn-sm font-bold"
                        >
                          {updatingId === b.id ? 'Updating…' : '✓ Mark Completed'}
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === b.id}
                          onClick={() => setCancelTarget(b)}
                          className="btn btn-danger btn-sm font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)}>
        {cancelTarget && (
          <>
            <h3 className="text-lg text-[#121412] font-extrabold mb-2">Cancel Patient Appointment?</h3>
            <p className="text-sm text-[#5f665e] mb-5 leading-relaxed">
              Are you sure you want to cancel the appointment with <b>{cancelTarget.patientName || cancelTarget.patientEmail}</b> on{' '}
              <b>{cancelTarget.date}</b> at <b>{cancelTarget.time}</b>? The slot will open back up and the patient will be notified.
            </p>
            <div className="flex gap-2.5 justify-end pt-3 border-t border-[#e6e1d4]">
              <button className="btn btn-ghost" onClick={() => setCancelTarget(null)}>
                Keep Appointment
              </button>
              <button
                className="btn btn-danger"
                disabled={updatingId === cancelTarget.id}
                onClick={() => updateBookingStatus(cancelTarget.id, 'Cancelled')}
              >
                {updatingId === cancelTarget.id ? 'Cancelling…' : 'Yes, Cancel Appointment'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
