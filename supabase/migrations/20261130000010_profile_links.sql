-- Allow PostgREST to embed member profiles (names/emails) in staff listings.
alter table public.organization_members
  add constraint organization_members_profile_fk foreign key (user_id) references public.profiles(id) on delete cascade;
alter table public.support_messages
  add constraint support_messages_author_profile_fk foreign key (author_id) references public.profiles(id) on delete set null;
