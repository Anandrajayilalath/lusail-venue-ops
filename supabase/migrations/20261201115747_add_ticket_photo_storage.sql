/*
# Add compressed ticket photo storage

1. Database changes
- Add `issue_photo_path` to `public.issues` for the compressed observation photo.
- Add `resolved_photo_path` to `public.issues` for the compressed resolution photo.

2. Storage
- Create the private `ticket-photos` bucket.
- Limit stored files to 5 MB and JPEG image MIME types.
- Store files under `tickets/<ticket-id>/issue.jpg` and `tickets/<ticket-id>/resolved.jpg`.

3. Security
- Add separate SELECT, INSERT, UPDATE, and DELETE storage policies for the ticket photo bucket.
- The current product has no Supabase account sign-in, so policies allow shared anonymous and authenticated venue clients to use this single-venue bucket.
- Photos remain private at the bucket level and the app displays them through short-lived signed URLs.

4. Data safety
- The migration only adds nullable photo path columns and a storage bucket.
- Existing tickets and existing application settings are preserved.
*/

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS issue_photo_path text;

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS resolved_photo_path text;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'ticket-photos',
  'ticket-photos',
  false,
  5242880,
  ARRAY['image/jpeg']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Shared clients can read ticket photos" ON storage.objects;
CREATE POLICY "Shared clients can read ticket photos"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'ticket-photos'
  AND (storage.foldername(name))[1] = 'tickets'
);

DROP POLICY IF EXISTS "Shared clients can upload ticket photos" ON storage.objects;
CREATE POLICY "Shared clients can upload ticket photos"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'ticket-photos'
  AND (storage.foldername(name))[1] = 'tickets'
  AND lower(storage.extension(name)) = 'jpg'
);

DROP POLICY IF EXISTS "Shared clients can replace ticket photos" ON storage.objects;
CREATE POLICY "Shared clients can replace ticket photos"
ON storage.objects FOR UPDATE
TO anon, authenticated
USING (
  bucket_id = 'ticket-photos'
  AND (storage.foldername(name))[1] = 'tickets'
)
WITH CHECK (
  bucket_id = 'ticket-photos'
  AND (storage.foldername(name))[1] = 'tickets'
  AND lower(storage.extension(name)) = 'jpg'
);

DROP POLICY IF EXISTS "Shared clients can delete ticket photos" ON storage.objects;
CREATE POLICY "Shared clients can delete ticket photos"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (
  bucket_id = 'ticket-photos'
  AND (storage.foldername(name))[1] = 'tickets'
);
