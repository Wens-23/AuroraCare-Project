-- Alter provider applications table to ensure all fields are available
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "fullName" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "quals" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "submittedAt" TEXT;
ALTER TABLE public."providerApplications" ADD COLUMN IF NOT EXISTS "reviewedAt" TEXT;

