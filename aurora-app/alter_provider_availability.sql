-- Add service availability time to doctors and caretakers
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS "availableFrom" TEXT DEFAULT '09:00 AM';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS "availableTo" TEXT DEFAULT '05:00 PM';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS "availableDays" TEXT DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday';

ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS "availableFrom" TEXT DEFAULT '09:00 AM';
ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS "availableTo" TEXT DEFAULT '05:00 PM';
ALTER TABLE public.caretakers ADD COLUMN IF NOT EXISTS "availableDays" TEXT DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday';

