-- Fundraiser media and editable copy, in one change:
--   media_type: each campaign uses photos OR a video.
--   Photos per device: featured_image (desktop 1920x1080), featured_image_tablet (1536x1152), featured_image_mobile (1080x1350); website falls back mobile -> tablet -> desktop.
--   Video: one uploaded MP4/WebM file, max 20 MB, stored in the new public `fundraiser-videos` bucket.
--   photo_caption, thanks_title, thanks_text: editable text that was hard-coded; empty = the website's default wording.

alter table public.fundraisers
  add column if not exists media_type text not null default 'image' check (media_type in ('image', 'video')),
  add column if not exists featured_image_tablet text,
  add column if not exists featured_image_mobile text,
  add column if not exists featured_video text check (featured_video is null or featured_video like 'https://%'),
  add column if not exists photo_caption text check (photo_caption is null or char_length(btrim(photo_caption)) between 1 and 60),
  add column if not exists thanks_title text check (thanks_title is null or char_length(btrim(thanks_title)) between 1 and 80),
  add column if not exists thanks_text text check (thanks_text is null or char_length(btrim(thanks_text)) between 1 and 200);

-- A live video campaign must actually have its video.
alter table public.fundraisers drop constraint if exists fundraisers_live_has_video;
alter table public.fundraisers
  add constraint fundraisers_live_has_video check (status <> 'live' or media_type <> 'video' or featured_video is not null);

comment on column public.fundraisers.featured_image is 'Desktop photo, recommended 1920x1080 (16:9).';
comment on column public.fundraisers.featured_image_tablet is 'Tablet photo, recommended 1536x1152 (4:3).';
comment on column public.fundraisers.featured_image_mobile is 'Mobile photo, recommended 1080x1350 (4:5).';
comment on column public.fundraisers.featured_video is 'Uploaded MP4/WebM in the fundraiser-videos bucket, max 20 MB. Used when media_type = video.';

grant select (
  media_type, featured_image_tablet, featured_image_mobile, featured_video,
  photo_caption, thanks_title, thanks_text
) on public.fundraisers to anon;

-- Public read (videos play on a public page). No storage.objects policies: only the admin, via short-lived signed upload links, can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fundraiser-videos', 'fundraiser-videos', true, 20971520, array['video/mp4', 'video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
