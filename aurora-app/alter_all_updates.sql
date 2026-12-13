-- ========================================================
-- AURORA CARE: DATABASE UPDATES SCRIPT
-- Run this in your InsForge / Postgres SQL Editor
-- Safe to run multiple times (idempotent with IF NOT EXISTS)
-- ========================================================

-- 1. Provider Applications Table updates
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "fullName" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "quals" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "submittedAt" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "reviewedAt" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS password TEXT;

-- 2. Doctor Availability Hours & Portal Password
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS "availableFrom" TEXT DEFAULT '09:00 AM';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS "availableTo" TEXT DEFAULT '05:00 PM';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS "availableDays" TEXT DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS password TEXT;

-- 3. Caretaker / Nurse Availability Hours & Portal Password
ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS "availableFrom" TEXT DEFAULT '09:00 AM';
ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS "availableTo" TEXT DEFAULT '05:00 PM';
ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS "availableDays" TEXT DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday';
ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS password TEXT;

-- 4. Google Meet & Reminder Automation columns
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "meetUrl" TEXT;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "calendarEventId" TEXT;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "meetingStatus" TEXT DEFAULT 'pending';
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "reminderTime" TEXT;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS "reminderStatus" TEXT DEFAULT 'pending';

