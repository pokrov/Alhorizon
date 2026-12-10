-- New Supabase projects may disable automatic API grants on new public tables.
-- RLS policies remain in force for all browser-role access below.
grant usage on schema public to service_role;
grant all on public.admin_profiles,public.courses,public.course_modules,
 public.training_sessions,public.leads,public.diagnostic_responses,public.registrations,
 public.corporate_inquiries,public.contact_messages,public.lead_notes,public.lead_activity,
 public.site_settings,public.live_organizations,public.live_memberships,public.live_quizzes,
 public.live_sessions,public.live_participants,public.live_answers,public.live_audit,
 public.live_ai_usage,public.classroom_records to service_role;
grant usage,select on sequence public.live_audit_id_seq to service_role;
grant select on public.courses,public.course_modules,public.training_sessions to anon,authenticated;
grant select on public.admin_profiles to authenticated;
-- Do not grant browser roles access to classroom_records or private Storage objects.
