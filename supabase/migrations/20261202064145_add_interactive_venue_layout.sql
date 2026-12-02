/*
# Add interactive Lusail venue layout data

1. Issue changes
- Add `map_x` and `map_y` percentage coordinates to `public.issues` for exact ticket positions on the layout image.
- Add `map_building` to preserve the mapped zone used for a ticket, including building aliases such as Main Grandstand.
- Coordinates are nullable so existing tickets remain valid and can use automatic zone placement until manually positioned.

2. Venue layout configuration
- Add the `venue_layout` app setting containing the uploaded layout path, image dimensions, and normalized building zones.
- Seed practical starter zones for the main Lusail operational areas; authorized staff can adjust them in the map editor.

3. Storage
- Create the private `venue-assets` bucket for the official Lusail key plan PNG or JPEG.
- Limit layout assets to 20 MB and PNG/JPEG MIME types.
- Add separate SELECT, INSERT, UPDATE, and DELETE policies for shared venue clients.

4. Security
- RLS and shared single-venue access remain consistent with the existing no-account application model.
- The layout bucket is private; the application uses short-lived signed URLs.

5. Data safety
- All changes are additive.
- Existing issues, photos, settings, and ticket records are preserved.
*/

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS map_x numeric(6,3)
CHECK (map_x IS NULL OR (map_x >= 0 AND map_x <= 100));

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS map_y numeric(6,3)
CHECK (map_y IS NULL OR (map_y >= 0 AND map_y <= 100));

ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS map_building text;

CREATE INDEX IF NOT EXISTS issues_map_building_idx ON public.issues (map_building);

INSERT INTO public.app_settings (setting_key, setting_value)
VALUES (
  'venue_layout',
  '{"path":null,"zones":[{"id":"paddock","name":"Paddock","x":58,"y":38,"width":18,"height":22},{"id":"pit-building","name":"Pit Building","x":43,"y":33,"width":15,"height":15},{"id":"main-grandstand","name":"Main Grandstand","x":28,"y":28,"width":14,"height":16},{"id":"fanzone","name":"Fanzone","x":28,"y":46,"width":20,"height":9},{"id":"media-center","name":"Media Center","x":45,"y":20,"width":8,"height":10},{"id":"race-control","name":"Race Control Tower","x":73,"y":27,"width":7,"height":12},{"id":"majlis","name":"Majlis Building","x":20,"y":31,"width":8,"height":10},{"id":"admin","name":"Administration Building","x":12,"y":18,"width":9,"height":10},{"id":"commentary","name":"Commentary Booth","x":22,"y":18,"width":7,"height":8},{"id":"vvip","name":"VVIP Building","x":12,"y":31,"width":7,"height":8},{"id":"medical","name":"Medical Center","x":82,"y":29,"width":7,"height":9},{"id":"academy","name":"Academy Building","x":7,"y":15,"width":9,"height":11},{"id":"karting","name":"Karting Area","x":7,"y":42,"width":12,"height":12},{"id":"welcome","name":"Welcome Center","x":80,"y":46,"width":8,"height":8},{"id":"accreditation","name":"Accreditation Center","x":83,"y":17,"width":10,"height":9},{"id":"staff-accommodation","name":"Staff Accommodation","x":5,"y":62,"width":12,"height":10},{"id":"tunnels","name":"Tunnels","x":21,"y":58,"width":9,"height":7},{"id":"substations","name":"Substations","x":75,"y":62,"width":10,"height":8},{"id":"lavatory","name":"Lavatory Buildings","x":52,"y":62,"width":8,"height":7}],"width":1600,"height":900}'::jsonb
)
ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'venue-assets',
  'venue-assets',
  false,
  20971520,
  ARRAY['image/png', 'image/jpeg']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Shared clients can read venue assets" ON storage.objects;
CREATE POLICY "Shared clients can read venue assets"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'venue-assets'
  AND name = 'venue/layout.png'
);

DROP POLICY IF EXISTS "Shared clients can upload venue assets" ON storage.objects;
CREATE POLICY "Shared clients can upload venue assets"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'venue-assets'
  AND name = 'venue/layout.png'
);

DROP POLICY IF EXISTS "Shared clients can replace venue assets" ON storage.objects;
CREATE POLICY "Shared clients can replace venue assets"
ON storage.objects FOR UPDATE
TO anon, authenticated
USING (
  bucket_id = 'venue-assets'
  AND name = 'venue/layout.png'
)
WITH CHECK (
  bucket_id = 'venue-assets'
  AND name = 'venue/layout.png'
);

DROP POLICY IF EXISTS "Shared clients can delete venue assets" ON storage.objects;
CREATE POLICY "Shared clients can delete venue assets"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (
  bucket_id = 'venue-assets'
  AND name = 'venue/layout.png'
);
