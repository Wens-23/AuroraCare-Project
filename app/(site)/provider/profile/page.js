'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth, useToast } from '../../../providers';
import { TIME_OPTIONS } from '../../../../lib/slots';

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'MD';
}

export default function ProviderProfilePage() {
  const { user } = useAuth();
  const toast = useToast();

  const [providers, setProviders] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [form, setForm] = useState({
    name: '',
    kind: 'Doctor',
    specialtyOrRole: '',
    email: '',
    phone: '',
    feeOrRate: '',
    exp: '',
    desc: '',
    availableFrom: '09:00 AM',
    availableTo: '05:00 PM',
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  });

  async function loadProvider(id = '') {
    setLoading(true);
    try {
      const url = id ? `/api/provider/profile?id=${id}` : '/api/provider/profile';
      const res = await fetch(url);
      const data = await res.json();
      if (data.allProviders) setProviders(data.allProviders);
      if (data.provider) {
        setProvider(data.provider);
        setSelectedId(data.provider.id);
        const days = data.provider.availableDays
          ? data.provider.availableDays.split(',').map((d) => d.trim())
          : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

        setForm({
          name: data.provider.name || '',
          kind: data.provider.kind || (data.provider.role ? 'Caretaker' : 'Doctor'),
          specialtyOrRole: data.provider.specialty || data.provider.role || '',
          email: data.provider.email || '',
          phone: data.provider.phone || '',
          feeOrRate: data.provider.fee || data.provider.rate || '100',
          exp: data.provider.exp || 'Experienced Clinician',
          desc: data.provider.desc || '',
          availableFrom: data.provider.availableFrom || '09:00 AM',
          availableTo: data.provider.availableTo || '05:00 PM',
          availableDays: days,
        });
      }
    } catch (err) {
      console.error('Failed to load provider profile:', err);
      toast('Failed to load provider profile', 'bad');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProvider();
  }, []);

  function handleProviderChange(newId) {
    setSelectedId(newId);
    loadProvider(newId);
  }

  function handleInputChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function toggleDay(day) {
    if (!isEditing) return;
    setForm((prev) => {
      const cur = prev.availableDays;
      const next = cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day];
      return { ...prev, availableDays: next };
    });
  }

  function applyPreset(from, to) {
    if (!isEditing) return;
    setForm((prev) => ({
      ...prev,
      availableFrom: from,
      availableTo: to,
    }));
  }

  async function handleSave(e) {
    if (e) e.preventDefault();
    if (!form.name.trim()) {
      toast('Full name is required', 'bad');
      return;
    }
    if (form.availableDays.length === 0) {
      toast('Please select at least one available working day', 'bad');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        id: provider.id,
        kind: provider.kind || (provider.role ? 'Caretaker' : 'Doctor'),
        name: form.name,
        specialty: form.specialtyOrRole,
        role: form.specialtyOrRole,
        email: form.email,
        phone: form.phone,
        fee: form.feeOrRate,
        rate: form.feeOrRate,
        desc: form.desc,
        exp: form.exp,
        availableFrom: form.availableFrom,
        availableTo: form.availableTo,
        availableDays: form.availableDays,
      };

      const res = await fetch('/api/provider/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Failed to update provider profile', 'bad');
        return;
      }

      if (data.warning) {
        toast(data.warning, 'ok');
      } else {
        toast('Provider profile & availability updated successfully!', 'ok');
      }
      setProvider(data.provider);
      setIsEditing(false);
      // Reload provider list to refresh cached hours
      loadProvider(provider.id);
    } catch (err) {
      console.error('Save failed:', err);
      toast('Error saving profile changes', 'bad');
    } finally {
      setSaving(false);
    }
  }

  function handleCancelEdit() {
    if (provider) {
      const days = provider.availableDays
        ? provider.availableDays.split(',').map((d) => d.trim())
        : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

      setForm({
        name: provider.name || '',
        kind: provider.kind || (provider.role ? 'Caretaker' : 'Doctor'),
        specialtyOrRole: provider.specialty || provider.role || '',
        email: provider.email || '',
        phone: provider.phone || '',
        feeOrRate: provider.fee || provider.rate || '100',
        exp: provider.exp || '',
        desc: provider.desc || '',
        availableFrom: provider.availableFrom || '09:00 AM',
        availableTo: provider.availableTo || '05:00 PM',
        availableDays: days,
      });
    }
    setIsEditing(false);
  }

  if (loading) {
    return (
      <div className="bg-[#faf7ee] min-h-[calc(100vh-120px)] py-12 flex items-center justify-center">
        <p className="text-[#5f665e] font-semibold">Loading Provider Profile…</p>
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="bg-[#faf7ee] min-h-[calc(100vh-120px)] py-12">
        <div className="max-w-[800px] mx-auto px-6 text-center">
          <h2 className="text-2xl font-extrabold text-[#121412] mb-2">No Service Provider Found</h2>
          <p className="text-sm text-[#5f665e] mb-4">Please submit an application or add a clinician from the Admin Dashboard.</p>
          <Link href="/provider-register" className="btn btn-primary btn-sm">
            Join as Service Provider &rarr;
          </Link>
        </div>
      </div>
    );
  }

  const isDoctor = form.kind === 'Doctor';

  return (
    <div className="bg-[#faf7ee] min-h-[calc(100vh-120px)] py-8">
      <div className="max-w-[1100px] mx-auto px-6 lg:px-8">
        {/* Navigation Breadcrumb & Provider Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-[#e6e1d4]">
          <div>
            <div className="text-xs text-[#5f665e] font-semibold mb-1">
              <Link href="/" className="text-[#1e5e3a] hover:underline">Home</Link> › Provider Portal › Service Provider Profile
            </div>
            <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#121412] tracking-tight">
              Clinician &amp; Service Provider Profile
            </h1>
            <p className="text-xs text-[#5f665e] mt-0.5">
              Manage your personal practice credentials and customize your available patient booking time slots.
            </p>
          </div>

          {/* Quick Clinician Switcher */}
          {providers.length > 1 && (
            <div className="flex items-center gap-2 bg-white border border-[#e6e1d4] px-3 py-1.5 rounded-xl shadow-card">
              <span className="text-xs font-bold text-[#5f665e]">Switch Profile:</span>
              <select
                value={selectedId}
                onChange={(e) => handleProviderChange(e.target.value)}
                className="text-xs font-bold text-[#1e5e3a] bg-transparent outline-none cursor-pointer"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.kind}: {p.specialty})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Profile Card Header */}
        <div className="bg-white border border-[#e6e1d4] rounded-2xl p-6 sm:p-7 shadow-card mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-6 border-b border-[#e6e1d4]">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#1e5e3a] text-white flex items-center justify-center text-xl font-black shadow-md flex-shrink-0">
                {initials(form.name)}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-extrabold text-[#121412]">{form.name}</h2>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#ebf5ee] text-[#1e5e3a] border border-[#d2ecd9]">
                    {isDoctor ? '🩺 Verified Doctor / Physician' : '🧑‍⚕️ Certified Nurse / Caretaker'}
                  </span>
                </div>
                <div className="text-xs text-[#5f665e] mt-1 flex items-center gap-2 flex-wrap">
                  <span>{form.specialtyOrRole || 'General Practice'}</span>
                  <span>•</span>
                  <span>📱 {form.phone || 'No phone set'}</span>
                  <span>•</span>
                  <span>✉️ {form.email || 'No email set'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="btn btn-outline btn-sm font-bold flex items-center gap-1.5"
                >
                  <span>✏️</span> Edit Profile &amp; Slots
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="btn btn-ghost btn-sm"
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="btn btn-primary btn-sm font-bold flex items-center gap-1.5"
                  >
                    {saving ? 'Saving Changes…' : '✓ Save Changes'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Section 1: Personal & Clinical Information */}
          <div className="pt-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#1e5e3a] mb-4 flex items-center gap-2">
              <span>👤</span> Personal &amp; Practice Details
            </h3>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              <div className="field">
                <label className="text-xs font-bold text-[#5f665e]">Full Legal Name &amp; Title</label>
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className="w-full text-sm font-semibold rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                  placeholder="Dr. Kumar, MD"
                />
              </div>

              <div className="field">
                <label className="text-xs font-bold text-[#5f665e]">
                  {isDoctor ? 'Clinical Specialty' : 'Care Discipline / Role'}
                </label>
                <input
                  name="specialtyOrRole"
                  type="text"
                  value={form.specialtyOrRole}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className="w-full text-sm font-semibold rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                  placeholder="Cardiology / Registered Nurse"
                />
              </div>

              <div className="field">
                <label className="text-xs font-bold text-[#5f665e]">
                  {isDoctor ? 'Consultation Fee ($)' : 'Hourly Rate ($/hr)'}
                </label>
                <input
                  name="feeOrRate"
                  type="text"
                  value={form.feeOrRate}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className="w-full text-sm font-semibold rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                  placeholder={isDoctor ? '120' : '$45/hr'}
                />
              </div>

              <div className="field">
                <label className="text-xs font-bold text-[#5f665e]">Contact Email (for Google Meet / Reminders)</label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className="w-full text-sm font-semibold rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                  placeholder="doctor@auroracare.com"
                />
              </div>

              <div className="field">
                <label className="text-xs font-bold text-[#5f665e]">Direct Contact Phone</label>
                <input
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className="w-full text-sm font-semibold rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                  placeholder="+1 (555) 234-5678"
                />
              </div>

              <div className="field">
                <label className="text-xs font-bold text-[#5f665e]">Experience Level</label>
                <input
                  name="exp"
                  type="text"
                  value={form.exp}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  className="w-full text-sm font-semibold rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                  placeholder="12+ Years Clinical Practice"
                />
              </div>
            </div>

            <div className="field">
              <label className="text-xs font-bold text-[#5f665e]">Professional Biography / Clinical Qualifications</label>
              <textarea
                name="desc"
                rows={2}
                value={form.desc}
                onChange={handleInputChange}
                disabled={!isEditing}
                className="w-full text-sm rounded-lg border border-[#e6e1d4] px-3 py-2 disabled:bg-[#faf7ee]"
                placeholder="Describe your qualifications, hospital affiliations, and approach to patient care..."
              />
            </div>
          </div>
        </div>

        {/* Section 2: Service Availability Time Box (The Core Requested Feature) */}
        <div className="bg-white border-2 border-[#1e5e3a] rounded-2xl p-6 sm:p-7 shadow-card mb-8 relative overflow-hidden">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#e6e1d4] flex-wrap gap-2">
            <div>
              <div className="inline-flex items-center gap-2 bg-[#ebf5ee] text-[#1e5e3a] text-xs font-bold px-3 py-1 rounded-full mb-1">
                <span>⏱️</span> ACTIVE CONSULTATION SCHEDULE
              </div>
              <h3 className="text-lg font-extrabold text-[#121412]">
                Service Availability Time
              </h3>
              <p className="text-xs text-[#5f665e] mt-0.5">
                Configure your daily start and end working hours. When a patient books an appointment, they will <b>only see slots within your preferred time range</b> in 30-minute intervals.
              </p>
            </div>

            {/* Quick Shift Presets */}
            {isEditing && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-[#5f665e] font-bold mr-1">Quick Presets:</span>
                <button
                  type="button"
                  onClick={() => applyPreset('12:00 PM', '04:00 PM')}
                  className="text-xs font-bold bg-[#faf7ee] hover:bg-[#ebf5ee] hover:text-[#1e5e3a] border border-[#e6e1d4] px-2.5 py-1 rounded-lg transition"
                >
                  ⚡ 12:00 PM – 4:00 PM
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('09:00 AM', '01:00 PM')}
                  className="text-xs font-bold bg-[#faf7ee] hover:bg-[#ebf5ee] hover:text-[#1e5e3a] border border-[#e6e1d4] px-2.5 py-1 rounded-lg transition"
                >
                  🌅 Morning (9 AM – 1 PM)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('09:00 AM', '05:00 PM')}
                  className="text-xs font-bold bg-[#faf7ee] hover:bg-[#ebf5ee] hover:text-[#1e5e3a] border border-[#e6e1d4] px-2.5 py-1 rounded-lg transition"
                >
                  📅 Full Day (9 AM – 5 PM)
                </button>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-6 items-start">
            {/* Start and End Time selectors */}
            <div className="bg-[#faf7ee] border border-[#e6e1d4] rounded-xl p-5">
              <h4 className="text-xs font-bold text-[#121412] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <span>🕒</span> Daily Working Hours Range
              </h4>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-extrabold text-[#1e5e3a] mb-1">
                    Start Time
                  </label>
                  <select
                    name="availableFrom"
                    value={form.availableFrom}
                    onChange={handleInputChange}
                    disabled={!isEditing}
                    className="w-full text-sm font-bold bg-white border border-[#e6e1d4] rounded-lg px-3 py-2 text-[#121412] outline-none disabled:bg-[#f0ecdf] focus:border-[#1e5e3a]"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={`start-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#1e5e3a] mb-1">
                    End Time
                  </label>
                  <select
                    name="availableTo"
                    value={form.availableTo}
                    onChange={handleInputChange}
                    disabled={!isEditing}
                    className="w-full text-sm font-bold bg-white border border-[#e6e1d4] rounded-lg px-3 py-2 text-[#121412] outline-none disabled:bg-[#f0ecdf] focus:border-[#1e5e3a]"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={`end-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Working Days Checkboxes */}
              <div>
                <label className="block text-xs font-bold text-[#5f665e] mb-2">
                  Working Days of the Week
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const active = form.availableDays.includes(day);
                    return (
                      <label
                        key={day}
                        onClick={() => toggleDay(day)}
                        className={
                          'flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer transition select-none ' +
                          (active
                            ? 'bg-[#1e5e3a] text-white border-[#1e5e3a]'
                            : 'bg-white text-[#5f665e] border-[#e6e1d4] hover:bg-white/80') +
                          (!isEditing ? ' opacity-90 cursor-default' : '')
                        }
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          readOnly
                          className="accent-[#1e5e3a] hidden"
                        />
                        <span>{active ? '✓' : '+'}</span>
                        <span>{day.slice(0, 3)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Patient Booking Slot Preview Box */}
            <div className="bg-[#ebf5ee] border border-[#d2ecd9] rounded-xl p-5">
              <h4 className="text-xs font-extrabold text-[#1e5e3a] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <span>👁️</span> Patient Booking Preview
              </h4>
              <p className="text-xs text-[#2b794f] mb-3 leading-relaxed">
                When patients select <b>{form.name}</b>, the slot picker will only display appointments between <b>{form.availableFrom}</b> and <b>{form.availableTo}</b> on <b>{form.availableDays.join(', ') || 'selected days'}</b>.
              </p>

              <div className="bg-white border border-[#d2ecd9] rounded-lg p-3">
                <div className="text-[11px] font-bold text-[#5f665e] uppercase tracking-wider mb-2">
                  Generated 30-Minute Slots:
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-[140px] overflow-y-auto">
                  {(() => {
                    const startMin = (() => {
                      const m = form.availableFrom.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
                      if (!m) return 720;
                      let h = parseInt(m[1], 10);
                      const min = parseInt(m[2], 10);
                      if (m[3].toUpperCase() === 'AM' && h === 12) h = 0;
                      if (m[3].toUpperCase() === 'PM' && h !== 12) h += 12;
                      return h * 60 + min;
                    })();

                    const endMin = (() => {
                      const m = form.availableTo.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
                      if (!m) return 960;
                      let h = parseInt(m[1], 10);
                      const min = parseInt(m[2], 10);
                      if (m[3].toUpperCase() === 'AM' && h === 12) h = 0;
                      if (m[3].toUpperCase() === 'PM' && h !== 12) h += 12;
                      return h * 60 + min;
                    })();

                    if (startMin >= endMin) {
                      return (
                        <div className="text-xs text-[#c93b32] font-semibold py-1">
                          ⚠️ Start time must be before End time.
                        </div>
                      );
                    }

                    const sample = [];
                    for (let m = startMin; m < endMin; m += 30) {
                      const hour24 = Math.floor(m / 60);
                      const minute = m % 60;
                      const period = hour24 < 12 ? 'AM' : 'PM';
                      let h = hour24 % 12;
                      if (h === 0) h = 12;
                      sample.push(`${h}:${minute.toString().padStart(2, '0')} ${period}`);
                    }

                    return sample.map((t) => (
                      <span
                        key={`preview-${t}`}
                        className="text-xs font-mono font-bold bg-[#faf7ee] text-[#1e5e3a] border border-[#d2ecd9] px-2 py-1 rounded"
                      >
                        {t}
                      </span>
                    ));
                  })()}
                </div>
              </div>

              {isEditing && (
                <div className="mt-4 pt-3 border-t border-[#d2ecd9] flex justify-end">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="btn btn-primary btn-sm font-bold"
                  >
                    {saving ? 'Saving Changes…' : '✓ Save Availability Window'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Link to Test Patient Booking */}
        <div className="flex items-center justify-between bg-white border border-[#e6e1d4] rounded-xl p-4 shadow-card">
          <div className="text-xs text-[#5f665e]">
            Want to test how patients see your customized consultation slots?
          </div>
          <Link
            href={isDoctor ? '/doctors' : '/caretakers'}
            className="btn btn-outline btn-sm font-bold text-xs"
          >
            Open Patient Booking Directory &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

