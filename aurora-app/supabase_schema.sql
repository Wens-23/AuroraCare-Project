-- ========================================================
-- AURORA CARE: COMPLETE SUPABASE / POSTGRES SCHEMA
-- Consolidated from schema.sql + alter*.sql migrations.
-- Safe to run in the Supabase SQL Editor on a fresh project.
-- ========================================================

CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    phone TEXT,
    password TEXT,
    dob TEXT,
    gender TEXT,
    "bloodGroup" TEXT,
    "bloodPressure" TEXT DEFAULT '120/80',
    weight TEXT DEFAULT '145 lbs',
    height TEXT,
    allergies TEXT,
    "medicalHistory" TEXT,
    "currentMedications" TEXT,
    "emergencyContactName" TEXT,
    "emergencyContactRelation" TEXT,
    "emergencyContactPhone" TEXT,
    address TEXT,
    city TEXT,
    state TEXT,
    "zipCode" TEXT
);

CREATE TABLE IF NOT EXISTS public.doctors (
    id TEXT PRIMARY KEY,
    name TEXT,
    specialty TEXT,
    exp TEXT,
    phone TEXT,
    email TEXT,
    "desc" TEXT,
    fee NUMERIC,
    rating NUMERIC,
    image TEXT,
    password TEXT,
    "availableFrom" TEXT DEFAULT '09:00 AM',
    "availableTo" TEXT DEFAULT '05:00 PM',
    "availableDays" TEXT DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday'
);

CREATE TABLE IF NOT EXISTS public.caretakers (
    id TEXT PRIMARY KEY,
    name TEXT,
    role TEXT,
    "careType" TEXT,
    tags JSONB,
    exp TEXT,
    phone TEXT,
    email TEXT,
    "desc" TEXT,
    rate TEXT,
    rating NUMERIC,
    image TEXT,
    password TEXT,
    "availableFrom" TEXT DEFAULT '09:00 AM',
    "availableTo" TEXT DEFAULT '05:00 PM',
    "availableDays" TEXT DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday'
);

CREATE TABLE IF NOT EXISTS public.bookings (
    id TEXT PRIMARY KEY,
    "patientId" TEXT REFERENCES public.users(id) ON DELETE CASCADE,
    "providerId" TEXT,
    kind TEXT,
    "providerName" TEXT,
    sub TEXT,
    date TEXT,
    time TEXT,
    plan TEXT,
    "consultationType" TEXT,
    notes TEXT,
    fee TEXT,
    status TEXT,
    "createdAt" TEXT,
    "patientName" TEXT,
    "patientEmail" TEXT,
    "patientPhone" TEXT,
    "providerPhone" TEXT,
    "providerEmail" TEXT,
    "cancelledBy" TEXT,
    "cancelledAt" TEXT,
    "meetUrl" TEXT,
    "calendarEventId" TEXT,
    "meetingStatus" TEXT DEFAULT 'pending',
    "reminderTime" TEXT,
    "reminderStatus" TEXT DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS public."providerApplications" (
    id TEXT PRIMARY KEY,
    type TEXT,
    name TEXT,
    "fullName" TEXT,
    email TEXT,
    phone TEXT,
    field TEXT,
    specialty TEXT,
    qualifications TEXT,
    quals TEXT,
    availability TEXT,
    status TEXT,
    "submittedAt" TEXT,
    "reviewedAt" TEXT,
    password TEXT
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY,
    date TEXT,
    "to" TEXT,
    subject TEXT,
    body TEXT
);

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;

