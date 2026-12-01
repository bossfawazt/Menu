-- Supabase advisor 0011: pin search_path on the remaining helper functions.
alter function private.raise_error(text) set search_path = '';
alter function private.set_updated_at() set search_path = '';
alter function private.local_now(text) set search_path = '';
alter function private.time_in_window(time, time, time) set search_path = '';
alter function private.monthly_value(public.plans, public.subscriptions) set search_path = '';
alter function private.try_uuid(text) set search_path = '';
alter function private.storage_org(text) set search_path = '';
