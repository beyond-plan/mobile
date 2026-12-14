-- Access-rules check: tries every cross-account read and write against the real policies.
--
-- How it stays harmless: everything runs inside one DO block that always ends by raising an error, so
-- Postgres rolls the whole thing back. The test users, trips and files it creates never persist, and
-- the result arrives as that final error message.
--
-- Run (dev):  npx supabase db query --remote -f supabase/tests/access-rules-check.sql
-- Read the report in the error text: every line should start with PASS.
--
-- Cast: A owns a trip; B joined A's trip; C is an outsider with a trip of their own; anon is signed out.
-- Each check runs as one of them (role + JWT claims, exactly how PostgREST runs requests), inside its
-- own savepoint, so checks don't affect each other.
--   expect 'blocked' = an access error (42501 / P0002 / 28000) or zero rows touched or seen
--   expect 'allowed' = no error and at least one row touched
--   expect 'refused' = rejected by a check constraint (23514) that guards access
--   expect 'n=K'     = no error and a count of exactly K
-- A blocked check that fails with some other error code is reported as CHECK, to be read by hand.

do $test$
declare
  me constant text := current_user;
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  trip_a uuid := gen_random_uuid();  -- A's trip; B is a member
  trip_x uuid := gen_random_uuid();  -- A's second trip, with an expired invite link
  trip_c uuid := gen_random_uuid();  -- C's trip
  day_a uuid := gen_random_uuid();
  day_c uuid := gen_random_uuid();
  act_a uuid := gen_random_uuid();
  exp_aa uuid := gen_random_uuid(); -- expense on A's trip, added by A
  exp_ab uuid := gen_random_uuid(); -- expense on A's trip, added by B
  chk_a uuid := gen_random_uuid();
  rep_a uuid := gen_random_uuid(); -- B paid A back on A's trip
  doc_a uuid := gen_random_uuid(); -- A's private document
  doc_bp uuid := gen_random_uuid(); -- B's private document
  alb_a uuid := gen_random_uuid(); -- album link added by A
  alb_b uuid := gen_random_uuid(); -- album link added by B
  poll_a uuid := gen_random_uuid(); -- poll on A's trip, started by A
  opt_1 uuid := gen_random_uuid();
  opt_2 uuid := gen_random_uuid();
  tok_a uuid := gen_random_uuid();
  tok_c uuid := gen_random_uuid();
  tok_x uuid := gen_random_uuid();
  ids jsonb;
  r record;
  k text;
  q text;
  n bigint;
  err text;
  verdict text;
  report text := '';
  trips_before bigint;  -- real trips already in this project, which no check may remove
  total int := 0;
  failed int := 0;
begin
  -- Direct deletes from storage.objects are normally refused by a guard trigger (the app goes through
  -- the Storage API). Lift it for this transaction only, so the delete policies themselves are tested.
  perform set_config('storage.allow_delete_query', 'true', true);

  select count(*) into trips_before from public.trips;

  ---------------------------------------------------------------- fixture (as the admin login)
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  values
    (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-a@example.invalid', '{"display_name":"Test A"}', '{}', now(), now()),
    (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-b@example.invalid', '{"display_name":"Test B"}', '{}', now(), now()),
    (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-c@example.invalid', '{"display_name":"Test C"}', '{}', now(), now());

  insert into public.trips (id, owner_id, destination, start_date, end_date, status, currency) values
    (trip_a, a, 'Test A trip', '2027-01-10', '2027-01-15', 'upcoming', 'INR'),
    (trip_x, a, 'Test A second trip', '2027-03-01', '2027-03-02', 'upcoming', 'INR'),
    (trip_c, c, 'Test C trip', '2027-02-10', '2027-02-15', 'upcoming', 'INR');
  insert into public.trip_members (trip_id, user_id, role, joined_at) values
    (trip_a, a, 'owner', now() - interval '2 days'),
    (trip_a, b, 'member', now() - interval '1 day'),
    (trip_x, a, 'owner', now()),
    (trip_c, c, 'owner', now());

  insert into public.itinerary_days (id, trip_id, date) values (day_a, trip_a, '2027-01-11'), (day_c, trip_c, '2027-02-11');
  insert into public.itinerary_activities (id, day_id, "time", title, kind) values (act_a, day_a, '09:00', 'Museum', 'activity');
  insert into public.expenses (id, trip_id, amount_minor, description, spent_on, created_by) values
    (exp_aa, trip_a, 1000, 'Lunch', '2027-01-11', a),
    (exp_ab, trip_a, 2000, 'Taxi', '2027-01-11', b);
  insert into public.checklist_items (id, trip_id, label) values (chk_a, trip_a, 'Passport');
  update public.expenses set paid_by = a, split_between = array[a, b] where id = exp_aa;
  insert into public.repayments (id, trip_id, from_user, to_user, amount_minor, recorded_by) values (rep_a, trip_a, b, a, 500, b);
  insert into public.documents (id, trip_id, title, storage_path, mime_type, size_bytes, uploaded_by) values
    (doc_a, trip_a, 'Ticket', trip_a || '/a.pdf', 'application/pdf', 100, a),
    (gen_random_uuid(), trip_a, 'Hotel', trip_a || '/b.pdf', 'application/pdf', 100, b),
    (doc_bp, trip_a, 'Passport', trip_a || '/bp.pdf', 'application/pdf', 100, b),
    (gen_random_uuid(), trip_c, 'Visa', trip_c || '/c.pdf', 'application/pdf', 100, c);
  -- Documents are private to the uploader unless shared; B shares the hotel booking with the trip.
  update public.documents set shared = true where title = 'Hotel';
  insert into public.trip_readiness (trip_id, user_id, item_key) values (trip_a, a, 'tickets'), (trip_a, b, 'tickets');
  -- Files as the Storage API records them (owner + owner_id).
  insert into storage.objects (bucket_id, name, owner, owner_id) values
    ('trip-documents', trip_a || '/a.pdf', a, a::text),
    ('trip-documents', trip_a || '/b.pdf', b, b::text),
    ('trip-documents', trip_a || '/bp.pdf', b, b::text),
    ('trip-documents', trip_c || '/c.pdf', c, c::text),
    ('personal-documents', a || '/p.pdf', a, a::text),
    ('profile-photos', a || '/a.jpg', a, a::text);
  -- A keeps a general document (private to A, never on any trip).
  insert into public.personal_documents (user_id, category, title, storage_path, mime_type, size_bytes)
  values (a, 'identity', 'A passport', a || '/p.pdf', 'application/pdf', 100);
  -- A has been to Japan before using the app.
  insert into public.visited_places (user_id, country, city, year) values (a, 'Japan', 'Kyoto', 2019);
  update public.profiles set avatar_path = a || '/a.jpg' where id = a;
  update public.profiles set passport_country = 'India', passport_expires_on = '2031-04-18' where id = a;
  -- A has an emergency contact and medical details, and shares ONLY the contact with their trips.
  update public.profiles set emergency_contact_name = 'Ravi', emergency_contact_phone = '+91 98765 43210', blood_group = 'O+', medical_notes = 'Peanut allergy', share_emergency_contact = true, share_medical_info = false where id = a;
  insert into public.trip_albums (id, trip_id, url, title, added_by) values
    (alb_a, trip_a, 'https://photos.app.goo.gl/a', 'A album', a),
    (alb_b, trip_a, 'https://photos.app.goo.gl/b', 'B album', b);
  insert into public.trip_polls (id, trip_id, question, created_by) values (poll_a, trip_a, 'Dinner?', a);
  insert into public.trip_poll_options (id, poll_id, label, position) values (opt_1, poll_a, 'Thai', 1), (opt_2, poll_a, 'Pizza', 2);
  insert into public.trip_budget_plan (trip_id, category, amount_minor) values (trip_a, 'food', 1000);
  insert into public.trip_invites (trip_id, token, created_by, expires_at) values
    (trip_a, tok_a, a, now() + interval '7 days'),
    (trip_c, tok_c, c, now() + interval '7 days'),
    (trip_x, tok_x, a, now() - interval '1 day');

  ids := jsonb_build_object(
    'a', a, 'b', b, 'c', c, 'trip_a', trip_a, 'trip_x', trip_x, 'trip_c', trip_c, 'day_a', day_a,
    'day_c', day_c, 'act_a', act_a, 'exp_aa', exp_aa, 'exp_ab', exp_ab, 'chk_a', chk_a, 'doc_a', doc_a, 'rep_a', rep_a, 'doc_bp', doc_bp, 'alb_a', alb_a, 'alb_b', alb_b, 'poll_a', poll_a, 'opt_1', opt_1, 'opt_2', opt_2,
    'tok_a', tok_a, 'tok_c', tok_c, 'tok_x', tok_x);

  ---------------------------------------------------------------- checks
  -- In the SQL below, @name becomes that id as a uuid literal and #name the bare id (for file paths).
  for r in select * from (values
    -- Outsider C reading A's trip
    ('C', 'reads A''s trip',                 'select count(*) from public.trips where id = @trip_a', 'n=0'),
    ('C', 'reads A''s trip members',         'select count(*) from public.trip_members where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s itinerary days',       'select count(*) from public.itinerary_days where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s activities',           'select count(*) from public.itinerary_activities where day_id = @day_a', 'n=0'),
    ('C', 'reads A''s expenses',             'select count(*) from public.expenses where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s checklist',            'select count(*) from public.checklist_items where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s document records',     'select count(*) from public.documents where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s invite token',         'select count(*) from public.trip_invites where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s files',                'select count(*) from storage.objects where name like ''#trip_a/%''', 'n=0'),
    ('C', 'reads A''s profile',              'select count(*) from public.profiles where id = @a', 'n=0'),
    ('C', 'sees only own trip overall',      'select count(*) from public.trips', 'n=1'),
    ('C', 'sees only own membership rows',   'select count(*) from public.trip_members', 'n=1'),
    ('C', 'sees only own files overall',     'select count(*) from storage.objects where bucket_id = ''trip-documents''', 'n=1'),
    ('C', 'sees no other profiles',          'select count(*) from public.profiles', 'n=1'),

    -- Member B reading
    ('B', 'reads the shared trip',           'select count(*) from public.trips where id = @trip_a', 'n=1'),
    ('B', 'reads the shared trip members',   'select count(*) from public.trip_members where trip_id = @trip_a', 'n=2'),
    ('B', 'reads all expenses on the trip',  'select count(*) from public.expenses where trip_id = @trip_a', 'n=2'),
    ('B', 'reads all files on the trip',     'select count(*) from storage.objects where name like ''#trip_a/%''', 'n=2'),
    ('B', 'reads the trip invite link',      'select count(*) from public.trip_invites where trip_id = @trip_a', 'n=1'),
    ('B', 'reads A''s second trip',          'select count(*) from public.trips where id = @trip_x', 'n=0'),
    ('B', 'reads C''s trip',                 'select count(*) from public.trips where id = @trip_c', 'n=0'),

    -- Signed out
    ('anon', 'reads trips',                  'select count(*) from public.trips', 'blocked'),
    ('anon', 'reads trip members',           'select count(*) from public.trip_members', 'blocked'),
    ('anon', 'reads profiles',               'select count(*) from public.profiles', 'blocked'),
    ('anon', 'reads itinerary days',         'select count(*) from public.itinerary_days', 'blocked'),
    ('anon', 'reads activities',             'select count(*) from public.itinerary_activities', 'blocked'),
    ('anon', 'reads expenses',               'select count(*) from public.expenses', 'blocked'),
    ('anon', 'reads checklist',              'select count(*) from public.checklist_items', 'blocked'),
    ('anon', 'reads documents',              'select count(*) from public.documents', 'blocked'),
    ('anon', 'reads albums',                 'select count(*) from public.trip_albums', 'blocked'),
    ('anon', 'reads the budget plan',        'select count(*) from public.trip_budget_plan', 'blocked'),
    ('anon', 'reads readiness ticks',       'select count(*) from public.trip_readiness', 'blocked'),
    ('anon', 'reads invite links',           'select count(*) from public.trip_invites', 'blocked'),
    ('anon', 'reads files',                  'select count(*) from storage.objects where bucket_id = ''trip-documents''', 'blocked'),
    ('anon', 'creates a trip for A',         'insert into public.trips (owner_id, destination, start_date, end_date, status, currency) values (@a, ''x'', ''2027-01-01'', ''2027-01-02'', ''planning'', ''INR'')', 'blocked'),
    ('anon', 'adds itself to A''s trip',     'insert into public.trip_members (trip_id, user_id) values (@trip_a, @a)', 'blocked'),
    ('anon', 'edits A''s trip',              'update public.trips set destination = ''x'' where id = @trip_a', 'blocked'),
    ('anon', 'joins with a valid link',      'select count(*) from (select public.join_trip_with_invite(@tok_a)) s', 'blocked'),
    ('anon', 'calls account deletion',       'select count(*) from (select public.delete_my_account()) s', 'blocked'),

    -- Outsider C writing to A's trip
    ('C', 'edits A''s trip',                 'update public.trips set destination = ''x'' where id = @trip_a', 'blocked'),
    ('C', 'deletes A''s trip',               'delete from public.trips where id = @trip_a', 'blocked'),
    ('C', 'adds self to A''s trip',          'insert into public.trip_members (trip_id, user_id) values (@trip_a, @c)', 'blocked'),
    ('C', 'adds A to C''s own trip',         'insert into public.trip_members (trip_id, user_id) values (@trip_c, @a)', 'blocked'),
    ('C', 'creates a trip owned by A',       'insert into public.trips (owner_id, destination, start_date, end_date, status, currency) values (@a, ''x'', ''2027-01-01'', ''2027-01-02'', ''planning'', ''INR'')', 'blocked'),
    ('C', 'adds a day to A''s trip',         'insert into public.itinerary_days (trip_id, date) values (@trip_a, ''2027-01-12'')', 'blocked'),
    ('C', 'edits A''s day',                  'update public.itinerary_days set date = ''2027-01-12'' where id = @day_a', 'blocked'),
    ('C', 'deletes A''s day',                'delete from public.itinerary_days where id = @day_a', 'blocked'),
    ('C', 'moves own day into A''s trip',    'update public.itinerary_days set trip_id = @trip_a, date = ''2027-01-12'' where id = @day_c', 'blocked'),
    ('C', 'adds an activity to A''s day',    'insert into public.itinerary_activities (day_id, "time", title, kind) values (@day_a, ''10:00'', ''x'', ''activity'')', 'blocked'),
    ('C', 'edits A''s activity',             'update public.itinerary_activities set title = ''x'' where id = @act_a', 'blocked'),
    ('C', 'deletes A''s activity',           'delete from public.itinerary_activities where id = @act_a', 'blocked'),
    ('C', 'adds an activity to own day','insert into public.itinerary_activities (day_id, "time", title, kind) values (@day_c, ''10:00'', ''x'', ''activity'')', 'allowed'),
    ('C', 'adds an expense to A''s trip',    'insert into public.expenses (trip_id, amount_minor, description, spent_on) values (@trip_a, 100, ''x'', ''2027-01-11'')', 'blocked'),
    ('C', 'edits A''s expense',              'update public.expenses set amount_minor = 1 where id = @exp_aa', 'blocked'),
    ('C', 'deletes A''s expense',            'delete from public.expenses where id = @exp_aa', 'blocked'),
    ('C', 'adds an expense credited to A',   'insert into public.expenses (trip_id, amount_minor, description, spent_on, created_by) values (@trip_c, 100, ''x'', ''2027-02-11'', @a)', 'blocked'),
    ('C', 'adds a checklist item to A''s',   'insert into public.checklist_items (trip_id, label) values (@trip_a, ''x'')', 'blocked'),
    ('C', 'ticks A''s checklist item',       'update public.checklist_items set is_completed = true where id = @chk_a', 'blocked'),
    ('C', 'deletes A''s checklist item',     'delete from public.checklist_items where id = @chk_a', 'blocked'),
    ('C', 'records a document on A''s trip', 'insert into public.documents (trip_id, title, storage_path, mime_type, size_bytes) values (@trip_a, ''x'', ''#trip_a/evil.pdf'', ''application/pdf'', 1)', 'blocked'),
    ('C', 'reads A''s albums',              'select count(*) from public.trip_albums where trip_id = @trip_a', 'n=0'),
    ('C', 'adds an album to A''s trip',     'insert into public.trip_albums (trip_id, url, title) values (@trip_a, ''https://photos.app.goo.gl/x'', ''x'')', 'blocked'),
    ('C', 'deletes A''s album',             'delete from public.trip_albums where id = @alb_a', 'blocked'),
    ('B', 'deletes A''s album',             'delete from public.trip_albums where id = @alb_a', 'blocked'),
    ('B', 'adds an album credited to A',    'insert into public.trip_albums (trip_id, url, title, added_by) values (@trip_a, ''https://photos.app.goo.gl/x'', ''x'', @a)', 'blocked'),
    ('B', 'adds a non-https album link',    'insert into public.trip_albums (trip_id, url, title) values (@trip_a, ''http://photos.app.goo.gl/x'', ''x'')', 'refused'),
    ('B', 'adds an album with a blank name','insert into public.trip_albums (trip_id, url, title) values (@trip_a, ''https://photos.app.goo.gl/x'', ''  '')', 'refused'),
    ('B', 'reads the trip''s albums',       'select count(*) from public.trip_albums where trip_id = @trip_a', 'n=2'),
    ('B', 'adds an album',                  'insert into public.trip_albums (trip_id, url, title) values (@trip_a, ''https://photos.app.goo.gl/x'', ''New'')', 'allowed'),
    ('B', 'deletes own album',              'delete from public.trip_albums where id = @alb_b', 'allowed'),
    ('A', 'removes an album as owner',      'delete from public.trip_albums where id = @alb_a', 'allowed'),
    ('C', 'reads A''s budget plan',         'select count(*) from public.trip_budget_plan where trip_id = @trip_a', 'n=0'),
    ('C', 'plans A''s budget',              'insert into public.trip_budget_plan (trip_id, category, amount_minor) values (@trip_a, ''stay'', 5)', 'blocked'),
    ('B', 'reads the trip''s budget plan',  'select count(*) from public.trip_budget_plan where trip_id = @trip_a', 'n=1'),
    ('B', 'plans the trip''s budget',       'insert into public.trip_budget_plan (trip_id, category, amount_minor) values (@trip_a, ''stay'', 5)', 'blocked'),
    ('B', 'changes the budget plan',        'update public.trip_budget_plan set amount_minor = 5 where trip_id = @trip_a', 'blocked'),
    ('B', 'clears the budget plan',         'delete from public.trip_budget_plan where trip_id = @trip_a', 'blocked'),
    ('A', 'plans the budget as owner',      'insert into public.trip_budget_plan (trip_id, category, amount_minor) values (@trip_a, ''stay'', 5)', 'allowed'),
    ('A', 'changes the budget plan',        'update public.trip_budget_plan set amount_minor = 5 where trip_id = @trip_a', 'allowed'),
    ('A', 'plans an unknown category',      'insert into public.trip_budget_plan (trip_id, category, amount_minor) values (@trip_a, ''yachts'', 5)', 'refused'),
    ('A', 'plans a zero amount',            'insert into public.trip_budget_plan (trip_id, category, amount_minor) values (@trip_a, ''stay'', 0)', 'refused'),
    ('A', 'tags an expense with a made-up category', 'update public.expenses set category = ''yachts'' where id = @exp_aa', 'refused'),
    ('A', 'records a foreign amount without a rate', 'update public.expenses set original_amount_minor = 5000, original_currency = ''USD'' where id = @exp_aa', 'refused'),
    ('A', 'records a foreign amount with a bad currency', 'update public.expenses set original_amount_minor = 5000, original_currency = ''usd'', exchange_rate = 83 where id = @exp_aa', 'refused'),
    ('A', 'records what was paid in another currency', 'update public.expenses set original_amount_minor = 5000, original_currency = ''USD'', exchange_rate = 83.5 where id = @exp_aa', 'allowed'),
    ('B', 'changes the rate on A''s expense', 'update public.expenses set exchange_rate = 1 where id = @exp_aa', 'blocked'),
    ('A', 'tags own expense',               'update public.expenses set category = ''food'' where id = @exp_aa', 'allowed'),
    ('B', 'tags A''s expense',              'update public.expenses set category = ''food'' where id = @exp_aa', 'blocked'),
    ('A', 'reads B''s private document',    'select count(*) from public.documents where id = @doc_bp', 'n=0'),
    ('A', 'opens B''s private file',        'select count(*) from storage.objects where name = ''#trip_a/bp.pdf''', 'n=0'),
    ('A', 'sees B''s shared document',      'select count(*) from public.documents where title = ''Hotel''', 'n=1'),
    ('A', 'opens B''s shared file',         'select count(*) from storage.objects where name = ''#trip_a/b.pdf''', 'n=1'),
    ('B', 'reads A''s private document',    'select count(*) from public.documents where id = @doc_a', 'n=0'),
    ('B', 'opens A''s private file',        'select count(*) from storage.objects where name = ''#trip_a/a.pdf''', 'n=0'),
    ('B', 'shares A''s document',           'update public.documents set shared = true where id = @doc_a', 'blocked'),
    ('C', 'shares A''s document',           'update public.documents set shared = true where id = @doc_a', 'blocked'),
    ('A', 'renames a document',             'update public.documents set title = ''x'' where id = @doc_a', 'blocked'),
    ('A', 'passes a document to B',         'update public.documents set uploaded_by = @b where id = @doc_a', 'blocked'),
    ('C', 'reads A''s readiness ticks',     'select count(*) from public.trip_readiness where trip_id = @trip_a', 'n=0'),
    ('C', 'ticks an item on A''s trip',     'insert into public.trip_readiness (trip_id, user_id, item_key) values (@trip_a, @c, ''visa'')', 'blocked'),
    ('B', 'ticks an item as A',             'insert into public.trip_readiness (trip_id, user_id, item_key) values (@trip_a, @a, ''visa'')', 'blocked'),
    ('B', 'unticks A''s item',              'delete from public.trip_readiness where trip_id = @trip_a and user_id = @a', 'blocked'),
    ('B', 'ticks an item with a bad key',   'insert into public.trip_readiness (trip_id, item_key) values (@trip_a, ''Bad Key!'')', 'refused'),
    ('B', 'sees who is ready',              'select count(*) from public.trip_readiness where trip_id = @trip_a', 'n=2'),
    ('B', 'ticks an item',                  'insert into public.trip_readiness (trip_id, item_key) values (@trip_a, ''passport-valid'')', 'allowed'),
    ('B', 'unticks own item',               'delete from public.trip_readiness where trip_id = @trip_a and user_id = @b and item_key = ''tickets''', 'allowed'),
    ('C', 'deletes A''s document record',    'delete from public.documents where id = @doc_a', 'blocked'),
    ('C', 'uploads into A''s folder',        'insert into storage.objects (bucket_id, name, owner, owner_id) values (''trip-documents'', ''#trip_a/evil.pdf'', @c, ''#c'')', 'blocked'),
    ('C', 'overwrites A''s file',            'update storage.objects set metadata = ''{}'' where name = ''#trip_a/a.pdf''', 'blocked'),
    ('C', 'deletes A''s file',               'delete from storage.objects where name = ''#trip_a/a.pdf''', 'blocked'),
    ('C', 'creates an invite for A''s trip', 'insert into public.trip_invites (trip_id) values (@trip_x)', 'blocked'),
    ('C', 'deletes A''s invite link',        'delete from public.trip_invites where trip_id = @trip_a', 'blocked'),
    ('C', 'joins with a made-up token',      'select count(*) from (select public.join_trip_with_invite(gen_random_uuid())) s', 'blocked'),
    ('C', 'joins with an expired token',     'select count(*) from (select public.join_trip_with_invite(@tok_x)) s', 'blocked'),
    ('C', 'edits A''s profile',              'update public.profiles set display_name = ''x'' where id = @a', 'blocked'),

    -- Member B overreaching
    ('B', 'edits the trip details',          'update public.trips set destination = ''x'' where id = @trip_a', 'blocked'),
    ('B', 'deletes the trip',                'delete from public.trips where id = @trip_a', 'blocked'),
    ('B', 'makes self the owner',            'update public.trips set owner_id = @b where id = @trip_a', 'blocked'),
    ('B', 'changes own member role',         'update public.trip_members set role = ''owner'' where trip_id = @trip_a and user_id = @b', 'blocked'),
    ('B', 'removes A from the trip',         'delete from public.trip_members where trip_id = @trip_a and user_id = @a', 'blocked'),
    ('B', 'adds C to the trip',              'insert into public.trip_members (trip_id, user_id) values (@trip_a, @c)', 'blocked'),
    ('B', 'edits A''s expense',              'update public.expenses set amount_minor = 1 where id = @exp_aa', 'blocked'),
    ('B', 'deletes A''s expense',            'delete from public.expenses where id = @exp_aa', 'blocked'),
    ('B', 'credits own expense to A',        'update public.expenses set created_by = @a where id = @exp_ab', 'blocked'),
    ('B', 'adds an expense credited to A',   'insert into public.expenses (trip_id, amount_minor, description, spent_on, created_by) values (@trip_a, 100, ''x'', ''2027-01-11'', @a)', 'blocked'),
    ('B', 'moves own expense to C''s trip',  'update public.expenses set trip_id = @trip_c where id = @exp_ab', 'blocked'),
    ('B', 'deletes A''s document record',    'delete from public.documents where id = @doc_a', 'blocked'),
    ('B', 'deletes A''s file',               'delete from storage.objects where name = ''#trip_a/a.pdf''', 'blocked'),
    ('B', 'adds a day outside trip dates',   'insert into public.itinerary_days (trip_id, date) values (@trip_a, ''2030-01-01'')', 'blocked'),
    ('B', 'chooses an invite token',         'insert into public.trip_invites (trip_id, token) values (@trip_x, gen_random_uuid())', 'blocked'),
    ('B', 'extends the invite expiry',       'update public.trip_invites set expires_at = now() + interval ''1 year'' where trip_id = @trip_a', 'blocked'),
    ('B', 'uploads outside any trip folder', 'insert into storage.objects (bucket_id, name, owner, owner_id) values (''trip-documents'', ''loose.pdf'', @b, ''#b'')', 'blocked'),
    ('B', 'records a doc in C''s trip folder', 'insert into public.documents (trip_id, title, storage_path, mime_type, size_bytes) values (@trip_a, ''x'', ''#trip_c/unrecorded.pdf'', ''application/pdf'', 1)', 'refused'),

    -- Travellers (B is on A's trip, C is not)
    ('anon', 'lists travellers',             'select count(*) from public.list_trip_travellers(@trip_a)', 'blocked'),
    ('C', 'lists A''s travellers',           'select count(*) from public.list_trip_travellers(@trip_a)', 'n=0'),
    ('B', 'lists travellers',                'select count(*) from public.list_trip_travellers(@trip_a)', 'n=2'),
    -- Trip RSVP (B is on A's trip, C is not)
    ('anon', 'answers for a trip',           'select count(*) from (select public.set_trip_rsvp(@trip_a, ''in'')) s', 'blocked'),
    ('C', 'answers for A''s trip',           'select count(*) from (select public.set_trip_rsvp(@trip_a, ''in'')) s', 'blocked'),
    ('B', 'answers with a made-up answer',   'select count(*) from (select public.set_trip_rsvp(@trip_a, ''definitely'')) s', 'refused'),
    ('B', 'answers in',                      'select count(*) from (select public.set_trip_rsvp(@trip_a, ''in'')) s', 'allowed'),
    ('B', 'changes the answer to maybe',     'select count(*) from (select public.set_trip_rsvp(@trip_a, ''maybe'')) s', 'allowed'),
    ('B', 'lists answers before anyone answers', 'select count(*) from public.list_trip_rsvps(@trip_a)', 'n=0'),
    ('C', 'lists A''s trip answers',         'select count(*) from public.list_trip_rsvps(@trip_a)', 'n=0'),
    ('anon', 'lists answers',                'select count(*) from public.list_trip_rsvps(@trip_a)', 'blocked'),
    ('B', 'reads the answers table',         'select count(*) from public.trip_rsvps', 'blocked'),
    ('B', 'writes the answers table',        'insert into public.trip_rsvps (trip_id, user_id, answer) values (@trip_a, @a, ''out'')', 'blocked'),
    -- Who is going to an activity (B is on A's trip, C is not)
    ('anon', 'joins an activity',            'select count(*) from (select public.set_activity_choice(@act_a, true)) s', 'blocked'),
    ('C', 'joins A''s activity',             'select count(*) from (select public.set_activity_choice(@act_a, true)) s', 'blocked'),
    ('B', 'joins an activity that doesn''t exist', 'select count(*) from (select public.set_activity_choice(gen_random_uuid(), true)) s', 'blocked'),
    ('B', 'joins without saying yes or no', 'select count(*) from (select public.set_activity_choice(@act_a, null)) s', 'refused'),
    ('B', 'joins an activity',               'select count(*) from (select public.set_activity_choice(@act_a, true)) s', 'allowed'),
    ('B', 'skips an activity',               'select count(*) from (select public.set_activity_choice(@act_a, false)) s', 'allowed'),
    ('A', 'skips an activity as the owner',  'select count(*) from (select public.set_activity_choice(@act_a, false)) s', 'allowed'),
    ('B', 'lists choices before anyone chooses', 'select count(*) from public.list_activity_choices(@trip_a)', 'n=0'),
    ('C', 'lists A''s trip choices',         'select count(*) from public.list_activity_choices(@trip_a)', 'n=0'),
    ('anon', 'lists choices',                'select count(*) from public.list_activity_choices(@trip_a)', 'blocked'),
    ('B', 'reads the choices table',         'select count(*) from public.activity_choices', 'blocked'),
    ('B', 'writes the choices table',        'insert into public.activity_choices (activity_id, user_id, going) values (@act_a, @a, false)', 'blocked'),
    ('B', 'makes an activity optional',      'update public.itinerary_activities set audience = ''optional'' where id = @act_a', 'allowed'),
    ('B', 'sets a made-up audience',         'update public.itinerary_activities set audience = ''sometimes'' where id = @act_a', 'refused'),
    ('B', 'adds an optional activity',       'insert into public.itinerary_activities (day_id, "time", title, kind, audience) values (@day_a, ''11:00'', ''Dive'', ''activity'', ''optional'')', 'allowed'),
    ('C', 'makes A''s activity optional',    'update public.itinerary_activities set audience = ''optional'' where id = @act_a', 'blocked'),
    -- Trip stops (A owns the trip, B is a member, C is not)
    ('anon', 'sets stops',                   'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi"}]''::jsonb, null)) s', 'blocked'),
    ('C', 'sets stops on A''s trip',         'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi"}]''::jsonb, null)) s', 'blocked'),
    ('B', 'sets stops as a traveller',       'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi"}]''::jsonb, null)) s', 'blocked'),
    ('A', 'sets stops as the Trail Captain', 'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi","country":"Vietnam"},{"city":"Hoi An","country":"Vietnam"}]''::jsonb, ''Vietnam'')) s', 'allowed'),
    ('A', 'sets no stops',                   'select count(*) from (select public.set_trip_stops(@trip_a, ''[]''::jsonb, null)) s', 'refused'),
    ('A', 'sets 21 stops',                   'select count(*) from (select public.set_trip_stops(@trip_a, (select jsonb_agg(jsonb_build_object(''city'', ''x'')) from generate_series(1, 21)), null)) s', 'refused'),
    ('A', 'sets a blank city',               'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"  "}]''::jsonb, null)) s', 'refused'),
    ('A', 'sets a stop ending before it starts', 'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi","starts_on":"2027-01-12","ends_on":"2027-01-11"}]''::jsonb, null)) s', 'refused'),
    ('B', 'reads stops of A''s trip',        'select count(*) from public.trip_stops where trip_id = @trip_a', 'n=0'),
    ('C', 'reads stops of A''s trip',        'select count(*) from public.trip_stops where trip_id = @trip_a', 'n=0'),
    ('anon', 'reads stops',                  'select count(*) from public.trip_stops', 'blocked'),
    ('B', 'writes the stops table directly', 'insert into public.trip_stops (trip_id, position, city) values (@trip_a, 0, ''Hanoi'')', 'blocked'),
    ('B', 'edits the card name directly',    'update public.trips set destination_label = ''Hacked'' where id = @trip_a', 'blocked'),
    ('A', 'sets nights on a stop',           'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi","nights":3},{"city":"Hoi An"}]''::jsonb, null)) s', 'allowed'),
    ('A', 'sets zero nights',                'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi","nights":0},{"city":"Hoi An"}]''::jsonb, null)) s', 'refused'),
    ('A', 'sets 400 nights',                 'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi","nights":400},{"city":"Hoi An"}]''::jsonb, null)) s', 'refused'),
    ('B', 'sets nights as a traveller',      'select count(*) from (select public.set_trip_stops(@trip_a, ''[{"city":"Hanoi","nights":3}]''::jsonb, null)) s', 'blocked'),
    -- General documents (A keeps one; B is on A's trip, C is not)
    ('A', 'lists own general documents',     'select count(*) from public.personal_documents', 'n=1'),
    ('B', 'lists A''s general documents',    'select count(*) from public.personal_documents where user_id = @a', 'n=0'),
    ('C', 'lists A''s general documents',    'select count(*) from public.personal_documents where user_id = @a', 'n=0'),
    ('anon', 'lists general documents',      'select count(*) from public.personal_documents', 'blocked'),
    ('A', 'opens own general file',          'select count(*) from storage.objects where bucket_id = ''personal-documents'' and name = ''#a/p.pdf''', 'n=1'),
    ('B', 'opens A''s general file',         'select count(*) from storage.objects where bucket_id = ''personal-documents'' and name = ''#a/p.pdf''', 'n=0'),
    ('anon', 'opens a general file',         'select count(*) from storage.objects where bucket_id = ''personal-documents''', 'blocked'),
    ('B', 'deletes A''s general document',   'delete from public.personal_documents where user_id = @a', 'blocked'),
    ('B', 'deletes A''s general file',       'delete from storage.objects where name = ''#a/p.pdf''', 'blocked'),
    ('B', 'records a document as A',         'insert into public.personal_documents (user_id, category, title, storage_path, mime_type, size_bytes) values (@a, ''other'', ''x'', ''#a/x.pdf'', ''application/pdf'', 1)', 'blocked'),
    ('B', 'uploads into A''s general folder', 'insert into storage.objects (bucket_id, name, owner, owner_id) values (''personal-documents'', ''#a/evil.pdf'', @b, ''#b'')', 'blocked'),
    ('B', 'adds own general document',       'insert into public.personal_documents (user_id, category, title, storage_path, mime_type, size_bytes) values (@b, ''health'', ''Rx'', ''#b/rx.pdf'', ''application/pdf'', 1)', 'allowed'),
    ('B', 'records a file in A''s folder',   'insert into public.personal_documents (user_id, category, title, storage_path, mime_type, size_bytes) values (@b, ''other'', ''x'', ''#a/y.pdf'', ''application/pdf'', 1)', 'refused'),
    ('B', 'uses an unknown category',        'insert into public.personal_documents (user_id, category, title, storage_path, mime_type, size_bytes) values (@b, ''secret'', ''x'', ''#b/z.pdf'', ''application/pdf'', 1)', 'refused'),
    ('B', 'adds more than 30',               'insert into public.personal_documents (user_id, category, title, storage_path, mime_type, size_bytes) select @b, ''other'', ''x'', ''#b/'' || g || ''.pdf'', ''application/pdf'', 1 from generate_series(1, 31) g', 'refused'),
    -- Places I've been (A has one; B is on A's trip, C is not)
    ('A', 'lists own visited places',       'select count(*) from public.visited_places', 'n=1'),
    ('B', 'lists A''s visited places',      'select count(*) from public.visited_places where user_id = @a', 'n=0'),
    ('C', 'lists A''s visited places',      'select count(*) from public.visited_places where user_id = @a', 'n=0'),
    ('anon', 'lists visited places',         'select count(*) from public.visited_places', 'blocked'),
    ('A', 'adds own visited place',          'insert into public.visited_places (country, city, year) values (''Thailand'', ''Phuket'', 2020)', 'allowed'),
    ('A', 'changes own visited place',       'update public.visited_places set year = 2018 where user_id = @a', 'allowed'),
    ('A', 'removes own visited place',       'delete from public.visited_places where user_id = @a', 'allowed'),
    ('B', 'adds a place as A',               'insert into public.visited_places (user_id, country) values (@a, ''Peru'')', 'blocked'),
    ('B', 'changes A''s visited place',      'update public.visited_places set country = ''Nepal'' where user_id = @a', 'blocked'),
    ('B', 'moves A''s place to B',           'update public.visited_places set user_id = @b where user_id = @a', 'blocked'),
    ('A', 'moves own place to B',            'update public.visited_places set user_id = @b where user_id = @a', 'blocked'),
    ('B', 'removes A''s visited place',      'delete from public.visited_places where user_id = @a', 'blocked'),
    ('anon', 'adds a visited place',         'insert into public.visited_places (user_id, country) values (@a, ''Peru'')', 'blocked'),
    ('B', 'adds a place with no country',    'insert into public.visited_places (country) values ('' '')', 'refused'),
    ('B', 'adds a year in the future',       'insert into public.visited_places (country, year) values (''Peru'', 2300)', 'refused'),
    ('B', 'adds more than 300',              'insert into public.visited_places (country) select ''Peru'' from generate_series(1, 301)', 'refused'),
    ('A', 'reads own passport details',     'select count(*) from public.profiles where id = @a and passport_country is not null', 'n=1'),
    ('B', 'reads A''s passport details',    'select count(*) from public.profiles where id = @a and passport_country is not null', 'n=0'),
    ('C', 'reads A''s passport expiry',     'select count(*) from public.profiles where id = @a and passport_expires_on is not null', 'n=0'),
    ('anon', 'reads passport details',      'select count(*) from public.profiles where passport_country is not null', 'blocked'),
    ('A', 'saves passport details',         'update public.profiles set passport_country = ''India'', passport_expires_on = ''2032-01-01'' where id = @a', 'allowed'),
    ('A', 'saves an absurd passport country', 'update public.profiles set passport_country = ''x'' where id = @a', 'refused'),
    ('B', 'changes A''s passport details',  'update public.profiles set passport_country = ''Nepal'' where id = @a', 'blocked'),
    ('anon', 'accepts the health notice',   'select count(*) from (select public.accept_health_notice()) s', 'blocked'),
    ('A', 'accepts the health notice',      'select count(*) from (select public.accept_health_notice()) s', 'allowed'),
    ('C', 'reads A''s health notice date',  'select count(*) from public.profiles where id = @a and health_notice_accepted_at is not null', 'n=0'),
    ('A', 'edits a general document',        'update public.personal_documents set title = ''new'' where user_id = @a', 'blocked'),
    ('anon', 'reads UPI IDs',                'select count(*) from public.get_trip_upi_ids(@trip_a)', 'blocked'),
    ('C', 'reads A''s trip UPI IDs',         'select count(*) from public.get_trip_upi_ids(@trip_a)', 'n=0'),
    ('B', 'saves a UPI ID',                  'update public.profiles set upi_id = ''asha@okbank'' where id = @b', 'allowed'),
    ('B', 'saves a malformed UPI ID',        'update public.profiles set upi_id = ''not a upi id'' where id = @b', 'refused'),
    ('B', 'reads A''s UPI ID directly',      'select count(*) from public.profiles where id = @a and upi_id is not null', 'n=0'),
    ('anon', 'removes a traveller',          'select public.remove_trip_traveller(@trip_a, @b)', 'blocked'),
    ('C', 'removes a traveller',             'select public.remove_trip_traveller(@trip_a, @b)', 'blocked'),
    ('B', 'removes the owner',               'select public.remove_trip_traveller(@trip_a, @a)', 'blocked'),
    ('B', 'removes self as if owner',        'select public.remove_trip_traveller(@trip_a, @b)', 'blocked'),
    ('A', 'removes self (owner)',            'select public.remove_trip_traveller(@trip_a, @a)', 'blocked'),
    ('anon', 'leaves a trip',                'select public.leave_trip(@trip_a)', 'blocked'),
    ('C', 'leaves a trip C is not on',       'select public.leave_trip(@trip_a)', 'blocked'),
    ('A', 'leaves without a new owner',      'select public.leave_trip(@trip_a)', 'blocked'),
    ('A', 'hands the trip to an outsider',   'select public.leave_trip(@trip_a, @c)', 'blocked'),
    ('B', 'takes over while leaving',        'select public.leave_trip(@trip_a, @b)', 'blocked'),
    ('B', 'deletes a membership directly',   'delete from public.trip_members where trip_id = @trip_a and user_id = @a', 'blocked'),
    ('A', 'removes a traveller',             'select count(*) from (select public.remove_trip_traveller(@trip_a, @b)) s', 'n=1'),
    ('B', 'leaves the trip',                 'select count(*) from (select public.leave_trip(@trip_a)) s', 'n=1'),
    ('A', 'hands over and leaves',           'select count(*) from (select public.leave_trip(@trip_a, @b)) s', 'n=1'),

    -- Profile photos (A has one; B shares a trip with A, C doesn't) and names
    ('A', 'reads own photo',                 'select count(*) from storage.objects where bucket_id = ''profile-photos'' and name = ''#a/a.jpg''', 'n=1'),
    ('B', 'reads fellow traveller''s photo', 'select count(*) from storage.objects where bucket_id = ''profile-photos'' and name = ''#a/a.jpg''', 'n=1'),
    ('C', 'reads a stranger''s photo',       'select count(*) from storage.objects where bucket_id = ''profile-photos''', 'n=0'),
    ('anon', 'reads photos',                 'select count(*) from storage.objects where bucket_id = ''profile-photos''', 'blocked'),
    ('B', 'gets photo path with travellers', 'select count(*) from public.list_trip_travellers(@trip_a) where avatar_path = ''#a/a.jpg''', 'n=1'),
    ('B', 'uploads into A''s photo folder',  'insert into storage.objects (bucket_id, name, owner, owner_id) values (''profile-photos'', ''#a/evil.jpg'', @b, ''#b'')', 'blocked'),
    ('B', 'deletes A''s photo',              'delete from storage.objects where bucket_id = ''profile-photos'' and name = ''#a/a.jpg''', 'blocked'),
    ('B', 'changes A''s photo path',         'update public.profiles set avatar_path = null where id = @a', 'blocked'),
    ('A', 'points photo at B''s folder',     'update public.profiles set avatar_path = ''#b/x.jpg'' where id = @a', 'refused'),
    ('A', 'saves a blank name',              'update public.profiles set display_name = ''   '' where id = @a', 'refused'),
    ('A', 'saves a 101-letter name',         'update public.profiles set display_name = repeat(''x'', 101) where id = @a', 'refused'),
    ('A', 'uploads own photo',               'insert into storage.objects (bucket_id, name, owner, owner_id) values (''profile-photos'', ''#a/new.jpg'', @a, ''#a'')', 'allowed'),
    ('A', 'sets own photo path',             'update public.profiles set avatar_path = ''#a/new.jpg'' where id = @a', 'allowed'),
    ('A', 'deletes own photo',               'delete from storage.objects where bucket_id = ''profile-photos'' and name = ''#a/a.jpg''', 'allowed'),

    -- Splitting and repayments (exp_aa is split between A and B; B has paid A back once)
    ('anon', 'reads repayments',             'select count(*) from public.repayments', 'blocked'),
    ('C', 'reads A''s repayments',           'select count(*) from public.repayments where trip_id = @trip_a', 'n=0'),
    ('B', 'reads the trip repayments',       'select count(*) from public.repayments where trip_id = @trip_a', 'n=1'),
    ('C', 'records a repayment on A''s trip', 'insert into public.repayments (trip_id, from_user, to_user, amount_minor) values (@trip_a, @c, @a, 1)', 'blocked'),
    ('C', 'undoes A''s repayment',           'delete from public.repayments where id = @rep_a', 'blocked'),
    ('B', 'records one naming an outsider',  'insert into public.repayments (trip_id, from_user, to_user, amount_minor) values (@trip_a, @b, @c, 1)', 'blocked'),
    ('B', 'records one as someone else',     'insert into public.repayments (trip_id, from_user, to_user, amount_minor, recorded_by) values (@trip_a, @b, @a, 1, @a)', 'blocked'),
    ('B', 'changes a repayment amount',      'update public.repayments set amount_minor = 1 where id = @rep_a', 'blocked'),
    ('B', 'records zero',                    'insert into public.repayments (trip_id, from_user, to_user, amount_minor) values (@trip_a, @b, @a, 0)', 'refused'),
    ('B', 'records having paid back',        'insert into public.repayments (trip_id, from_user, to_user, amount_minor) values (@trip_a, @b, @a, 100)', 'allowed'),
    ('A', 'records having received',         'insert into public.repayments (trip_id, from_user, to_user, amount_minor) values (@trip_a, @b, @a, 100)', 'allowed'),
    ('B', 'undoes a repayment B made',       'delete from public.repayments where id = @rep_a', 'allowed'),
    ('A', 'undoes a repayment A received',   'delete from public.repayments where id = @rep_a', 'allowed'),
    ('A', 'splits an expense with B',        'insert into public.expenses (trip_id, amount_minor, description, spent_on, paid_by, split_between) values (@trip_a, 100, ''x'', ''2027-01-11'', @b, array[@a, @b])', 'allowed'),
    ('A', 'splits with an outsider',         'update public.expenses set split_between = array[@a, @c] where id = @exp_aa', 'refused'),
    ('A', 'says an outsider paid',           'update public.expenses set paid_by = @c where id = @exp_aa', 'refused'),
    ('A', 'names someone twice',             'update public.expenses set split_between = array[@b, @b] where id = @exp_aa', 'refused'),
    ('A', 'saves half a split',              'update public.expenses set split_between = null where id = @exp_aa', 'refused'),
    ('A', 'splits between nobody',           'update public.expenses set split_between = ''{}'' where id = @exp_aa', 'refused'),
    ('A', 'stops splitting',                 'update public.expenses set paid_by = null, split_between = null where id = @exp_aa', 'allowed'),
    ('B', 'changes A''s split',              'update public.expenses set split_between = array[@a] where id = @exp_aa', 'blocked'),

    -- Owner A overreaching
    ('A', 'gives the trip to C',             'update public.trips set owner_id = @c where id = @trip_a', 'blocked'),
    ('A', 'edits B''s expense',              'update public.expenses set amount_minor = 1 where id = @exp_ab', 'blocked'),

    -- Things that must keep working
    ('A', 'edits an activity',               'update public.itinerary_activities set title = ''y'' where id = @act_a', 'allowed'),
    ('A', 'deletes a day',                   'delete from public.itinerary_days where id = @day_a', 'allowed'),
    ('A', 'shares own document',            'update public.documents set shared = true where id = @doc_a', 'allowed'),
    ('A', 'deletes own document record',     'delete from public.documents where id = @doc_a', 'allowed'),
    ('A', 'deletes own file',                'delete from storage.objects where name = ''#trip_a/a.pdf''', 'allowed'),
    ('A', 'edits own profile',               'update public.profiles set display_name = ''y'' where id = @a', 'allowed'),
    ('A', 'writes a Plan B',                  'update public.trips set plan_b_body = ''Museum if it rains'' where id = @trip_a', 'allowed'),
    ('A', 'saves a Plan B over 500 characters', 'update public.trips set plan_b_body = repeat(''x'', 501) where id = @trip_a', 'refused'),
    ('A', 'saves an empty Plan B',            'update public.trips set plan_b_body = '''' where id = @trip_a', 'refused'),
    ('B', 'writes the Plan B',                'update public.trips set plan_b_body = ''x'' where id = @trip_a', 'blocked'),
    ('C', 'writes A''s Plan B',               'update public.trips set plan_b_body = ''x'' where id = @trip_a', 'blocked'),
    -- Polls (B is on A's trip, C is not)
    ('anon', 'reads polls',                  'select count(*) from public.trip_polls', 'blocked'),
    ('C', 'reads A''s polls',                'select count(*) from public.trip_polls where trip_id = @trip_a', 'n=0'),
    ('C', 'reads A''s poll options',         'select count(*) from public.trip_poll_options where poll_id = @poll_a', 'n=0'),
    ('B', 'reads the trip''s polls',         'select count(*) from public.trip_polls where trip_id = @trip_a', 'n=1'),
    ('B', 'reads the options',               'select count(*) from public.trip_poll_options where poll_id = @poll_a', 'n=2'),
    ('anon', 'starts a poll',                'select public.create_trip_poll(@trip_a, ''Q'', array[''a'', ''b''])', 'blocked'),
    ('C', 'starts a poll on A''s trip',      'select public.create_trip_poll(@trip_a, ''Q'', array[''a'', ''b''])', 'blocked'),
    ('B', 'starts a poll',                   'select count(*) from (select public.create_trip_poll(@trip_a, ''Q'', array[''a'', ''b''])) s', 'n=1'),
    ('B', 'starts a poll with one option',   'select public.create_trip_poll(@trip_a, ''Q'', array[''a''])', 'refused'),
    ('B', 'starts a poll with seven options', 'select public.create_trip_poll(@trip_a, ''Q'', array[''a'',''b'',''c'',''d'',''e'',''f'',''g''])', 'refused'),
    ('B', 'starts a poll with repeated options', 'select public.create_trip_poll(@trip_a, ''Q'', array[''a'', ''A''])', 'refused'),
    ('B', 'inserts a poll directly',         'insert into public.trip_polls (trip_id, question) values (@trip_a, ''Q'')', 'blocked'),
    ('B', 'adds an option directly',         'insert into public.trip_poll_options (poll_id, label, position) values (@poll_a, ''Sushi'', 3)', 'blocked'),
    ('B', 'votes',                           'select count(*) from (select public.vote_in_trip_poll(@poll_a, @opt_1)) s', 'n=1'),
    ('C', 'votes in A''s poll',              'select public.vote_in_trip_poll(@poll_a, @opt_1)', 'blocked'),
    ('anon', 'votes',                        'select public.vote_in_trip_poll(@poll_a, @opt_1)', 'blocked'),
    ('B', 'writes a vote directly',          'insert into public.trip_poll_votes (poll_id, user_id, option_id) values (@poll_a, @b, @opt_1)', 'blocked'),
    ('B', 'closes A''s poll',                'select public.close_trip_poll(@poll_a)', 'blocked'),
    ('C', 'closes A''s poll',                'select public.close_trip_poll(@poll_a)', 'blocked'),
    ('A', 'closes own poll',                 'select count(*) from (select public.close_trip_poll(@poll_a)) s', 'n=1'),
    ('B', 'deletes A''s poll',               'delete from public.trip_polls where id = @poll_a', 'blocked'),
    ('C', 'deletes A''s poll',               'delete from public.trip_polls where id = @poll_a', 'blocked'),
    ('A', 'deletes own poll',                'delete from public.trip_polls where id = @poll_a', 'allowed'),
    -- Emergency info (A shares the contact but not the medical details; B is on A's trip, C is not)
    ('anon', 'reads shared emergency info',  'select count(*) from public.get_trip_emergency_info(@trip_a)', 'blocked'),
    ('C', 'reads A''s trip emergency info',  'select count(*) from public.get_trip_emergency_info(@trip_a)', 'n=0'),
    ('B', 'sees who shared',                 'select count(*) from public.get_trip_emergency_info(@trip_a)', 'n=1'),
    ('B', 'sees A''s shared contact',        'select count(*) from public.get_trip_emergency_info(@trip_a) where contact_name = ''Ravi'' and contact_phone is not null', 'n=1'),
    ('B', 'sees A''s unshared blood group',  'select count(*) from public.get_trip_emergency_info(@trip_a) where blood_group is not null or medical_notes is not null', 'n=0'),
    ('A', 'sees own info in the shared list', 'select count(*) from public.get_trip_emergency_info(@trip_a)', 'n=0'),
    ('B', 'reads A''s profile directly',     'select count(*) from public.profiles where id = @a and blood_group is not null', 'n=0'),
    ('B', 'shares own medical details',      'update public.profiles set blood_group = ''A-'', medical_notes = ''Asthma'', share_medical_info = true where id = @b', 'allowed'),
    ('B', 'saves an invalid blood group',    'update public.profiles set blood_group = ''X+'' where id = @b', 'refused'),
    ('B', 'saves very long medical notes',   'update public.profiles set medical_notes = repeat(''x'', 501) where id = @b', 'refused'),
    ('B', 'turns on A''s sharing',           'update public.profiles set share_medical_info = true where id = @a', 'blocked'),
    ('A', 'edits own trip',                  'update public.trips set destination = ''y'' where id = @trip_a', 'allowed'),
    ('A', 'deletes own trip',                'delete from public.trips where id = @trip_a', 'allowed'),
    ('A', 'deletes B''s expense',            'delete from public.expenses where id = @exp_ab', 'allowed'),
    ('A', 'deletes B''s file',               'delete from storage.objects where name = ''#trip_a/b.pdf''', 'allowed'),
    ('B', 'adds an expense',                 'insert into public.expenses (trip_id, amount_minor, description, spent_on) values (@trip_a, 500, ''Bus'', ''2027-01-11'')', 'allowed'),
    ('B', 'edits own expense',               'update public.expenses set amount_minor = 2500 where id = @exp_ab', 'allowed'),
    ('B', 'deletes own expense',             'delete from public.expenses where id = @exp_ab', 'allowed'),
    ('B', 'adds an activity',                'insert into public.itinerary_activities (day_id, "time", title, kind) values (@day_a, ''10:00'', ''Walk'', ''activity'')', 'allowed'),
    ('B', 'ticks a checklist item',          'update public.checklist_items set is_completed = true where id = @chk_a', 'allowed'),
    ('B', 'uploads into the trip folder',    'insert into storage.objects (bucket_id, name, owner, owner_id) values (''trip-documents'', ''#trip_a/new.pdf'', @b, ''#b'')', 'allowed'),
    ('B', 'deletes own file',                'delete from storage.objects where name = ''#trip_a/b.pdf''', 'allowed'),
    ('B', 'removes the invite link',         'delete from public.trip_invites where trip_id = @trip_a', 'allowed'),
    -- App settings, problem reports, error records
    ('anon', 'reads the app settings', 'select count(*) from public.app_settings', 'n=1'),
    ('C', 'reads the app settings', 'select count(*) from public.app_settings', 'n=1'),
    ('C', 'changes the app settings', 'update public.app_settings set min_version = ''9.0.0''', 'blocked'),
    ('C', 'adds a settings row', 'insert into public.app_settings (id) values (true)', 'blocked'),
    ('C', 'deletes the settings', 'delete from public.app_settings', 'blocked'),
    ('C', 'sends a problem report', 'insert into public.problem_reports (message) values (''Broken'')', 'allowed'),
    ('anon', 'sends a problem report', 'insert into public.problem_reports (message) values (''Broken'')', 'blocked'),
    ('C', 'sends a report as A', 'insert into public.problem_reports (user_id, message) values (@a, ''Broken'')', 'blocked'),
    ('C', 'sends an empty report', 'insert into public.problem_reports (message) values (''   '')', 'refused'),
    ('C', 'reads problem reports', 'select count(*) from public.problem_reports', 'blocked'),
    ('C', 'changes problem reports', 'update public.problem_reports set status = ''resolved''', 'blocked'),
    ('C', 'records an error', 'insert into public.app_errors (kind, name) values (''crash'', ''TypeError'')', 'allowed'),
    ('anon', 'records an error', 'insert into public.app_errors (kind, name) values (''crash'', ''TypeError'')', 'blocked'),
    ('C', 'records an unknown kind', 'insert into public.app_errors (kind, name) values (''other'', ''x'')', 'refused'),
    ('C', 'reads error records', 'select count(*) from public.app_errors', 'blocked'),
    ('C', 'deletes error records', 'delete from public.app_errors', 'blocked'),
    -- Invite preview (signed out or not on the trip)
    ('anon', 'previews a working invite', 'select count(*) from public.get_invite_preview(@tok_a)', 'n=1'),
    ('anon', 'preview: first name and head count', 'select count(*) from public.get_invite_preview(@tok_a) where inviter_first_name = ''Test'' and going = 2 and destination = ''Test A trip''', 'n=1'),
    ('anon', 'previews an expired invite', 'select count(*) from public.get_invite_preview(@tok_x)', 'n=0'),
    ('anon', 'previews a made-up invite', 'select count(*) from public.get_invite_preview(gen_random_uuid())', 'n=0'),
    ('C', 'previews before joining', 'select count(*) from public.get_invite_preview(@tok_a)', 'n=1'),
    ('C', 'edits own profile',               'update public.profiles set display_name = ''x'' where id = @c', 'allowed'),
    ('C', 'joins A''s trip with a valid link', 'select count(*) from (select public.join_trip_with_invite(@tok_a)) s', 'n=1')
  ) as v(who, label, sql, expect)
  loop
    q := r.sql;
    for k in select key from jsonb_each_text(ids) order by length(key) desc loop
      q := replace(q, '@' || k, quote_literal(ids ->> k) || '::uuid');
      q := replace(q, '#' || k, ids ->> k);
    end loop;

    n := null;
    err := null;
    begin
      if r.who = 'anon' then
        perform set_config('request.jwt.claims', '{"role":"anon"}', true);
        perform set_config('role', 'anon', true);
      else
        perform set_config('request.jwt.claims', json_build_object('sub', ids ->> lower(r.who), 'role', 'authenticated')::text, true);
        perform set_config('role', 'authenticated', true);
      end if;
      if q ~* '^\s*select' then
        execute q into n;
      else
        execute q;
        get diagnostics n = row_count;
      end if;
      raise exception using errcode = 'PT001'; -- undo this check's changes
    exception
      when sqlstate 'PT001' then null;
      when others then err := sqlstate || ' ' || sqlerrm;
    end;
    perform set_config('role', me, true);

    verdict := case
      when r.expect = 'blocked' and err is null then case when n = 0 then 'PASS' else 'FAIL' end
      when r.expect = 'blocked' then case when left(err, 5) in ('42501', 'P0002', '28000') then 'PASS' else 'CHECK' end
      when r.expect = 'refused' then case when left(err, 5) = '23514' then 'PASS' else 'FAIL' end
      when r.expect = 'allowed' then case when err is null and n >= 1 then 'PASS' else 'FAIL' end
      else case when err is null and n = substr(r.expect, 3)::bigint then 'PASS' else 'FAIL' end
    end;
    total := total + 1;
    if verdict <> 'PASS' then failed := failed + 1; end if;
    report := report || E'\n' || verdict || ' | ' || rpad(r.who, 4) || ' | ' || rpad(r.label, 36) || ' | expect ' || rpad(r.expect, 7)
      || ' | got ' || coalesce(left(err, 110), 'rows=' || n);
  end loop;

  ---------------------------------------------------------------- paused switches and daily limits
  -- Each case runs with every switch off (set as the admin login) and is then undone.
  for r in select * from (values
    ('C', 'previews while invites paused',      'select public.get_invite_preview(@tok_a)', 'TM001'),
    ('C', 'joins by link while invites paused', 'select public.join_trip_with_invite(@tok_a)', 'TM001'),
    ('B', 're-opens link of a trip already on',  'select public.join_trip_with_invite(@tok_a)', 'ok'),
    ('A', 'creates a link while invites paused', 'insert into public.trip_invites (trip_id) values (@trip_x)', 'TM001'),
    ('A', 'adds a document while uploads paused', 'insert into public.documents (trip_id, title, storage_path, mime_type, size_bytes) values (@trip_a, ''x'', ''#trip_a/x.pdf'', ''application/pdf'', 1)', 'TM001'),
    ('A', 'starts a poll while polls paused',    'select public.create_trip_poll(@trip_a, ''Lunch?'', array[''Thai'', ''Pizza''])', 'TM001')
  ) as v(who, label, sql, expect)
  loop
    q := r.sql;
    for k in select key from jsonb_each_text(ids) order by length(key) desc loop
      q := replace(q, '@' || k, quote_literal(ids ->> k) || '::uuid');
      q := replace(q, '#' || k, ids ->> k);
    end loop;
    err := null;
    begin
      update public.app_settings set invites_enabled = false, uploads_enabled = false, polls_enabled = false;
      perform set_config('request.jwt.claims', json_build_object('sub', ids ->> lower(r.who), 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      execute q;
      raise exception using errcode = 'PT001';
    exception
      when sqlstate 'PT001' then null;
      when others then err := sqlstate;
    end;
    perform set_config('role', me, true);
    total := total + 1;
    verdict := case when coalesce(err, 'ok') = r.expect then 'PASS' else 'FAIL' end;
    if verdict <> 'PASS' then failed := failed + 1; end if;
    report := report || E'\n' || verdict || ' | ' || rpad(r.who, 4) || ' | ' || rpad(r.label, 36) || ' | expect ' || rpad(r.expect, 7) || ' | got ' || coalesce(err, 'ok');
  end loop;

  -- The 11th report in a day is refused; error records past 50 are dropped without an error.
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    insert into public.app_errors (kind, name) select 'crash', 'x' from generate_series(1, 55);
    for n in 1..10 loop
      insert into public.problem_reports (message) values ('x');
    end loop;
    err := null;
    begin
      insert into public.problem_reports (message) values ('x');
    exception when others then err := sqlstate;
    end;
    perform set_config('role', me, true);
    select count(*) into n from public.app_errors where user_id = c;
    err := coalesce(err, 'ok') || ', ' || n || ' errors kept';
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then null;
    when others then err := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err = 'TM002, 50 errors kept' then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | C    | daily limits on reports and errors      | got ' || err;

  ---------------------------------------------------------------- Command Centre staff access
  -- A is made Owner and B Support for these cases only; C is not staff. Each case is undone.
  for r in select * from (values
    ('C', 'aal2', 'is told nothing about being staff', '', 'select case when public.admin_whoami() is null then 1 else 0 end', 'n=1'),
    ('C', 'aal2', 'non-staff lists the team', '', 'select count(*) from public.admin_list_staff()', '42501'),
    ('C', 'aal2', 'non-staff reads the audit log', '', 'select count(*) from public.admin_audit_log()', '42501'),
    ('C', 'aal2', 'non-staff adds themselves', '', 'select public.admin_add_staff(''rls-test-c@example.invalid'', ''admin'', ''Let me in'')', '42501'),
    ('C', 'aal2', 'non-staff changes a role', '', 'select public.admin_set_staff(@b, ''viewer'', true, ''Testing a change'')', '42501'),
    ('C', 'aal2', 'non-staff reads role permissions', '', 'select count(*) from public.admin_role_permissions()', '42501'),
    ('anon', 'aal1', 'signed out calls whoami', '', 'select case when public.admin_whoami() is null then 1 else 0 end', '42501'),
    ('anon', 'aal1', 'signed out lists the team', '', 'select count(*) from public.admin_list_staff()', '42501'),
    ('A', 'aal1', 'owner without second factor', '', 'select count(*) from public.admin_list_staff()', '42501'),
    ('A', 'aal1', 'owner, no factor: no permissions', '', 'select jsonb_array_length(public.admin_whoami() -> ''permissions'')', 'n=0'),
    ('A', 'aal2', 'owner gets all permissions', '', 'select jsonb_array_length(public.admin_whoami() -> ''permissions'')', 'n=11'),
    ('A', 'aal2', 'owner lists the team', '', 'select count(*) from public.admin_list_staff() where user_id in (@a, @b)', 'n=2'),
    ('A', 'aal2', 'owner changes a role, logged', '', 'select public.admin_set_staff(@b, ''viewer'', true, ''Testing a change''); select count(*) from public.admin_audit_log() where before_value = ''support'' and after_value = ''viewer''', 'n=1'),
    ('A', 'aal2', 'owner adds an unconfirmed account', '', 'select public.admin_add_staff(''rls-test-c@example.invalid'', ''viewer'', ''New helper'')', 'P0002'),
    ('A', 'aal2', 'owner adds a member', 'update auth.users set email_confirmed_at = now() where id = @c', 'select public.admin_add_staff(''RLS-test-c@example.invalid'', ''viewer'', ''New helper''); select count(*) from public.admin_list_staff() where user_id in (@a, @b, @c)', 'n=3'),
    ('A', 'aal2', 'owner adds another owner', '', 'select public.admin_add_staff(''rls-test-c@example.invalid'', ''owner'', ''New owner'')', '22023'),
    ('A', 'aal2', 'owner changes own access', '', 'select public.admin_set_staff(@a, ''viewer'', true, ''Testing a change'')', '42501'),
    ('A', 'aal2', 'owner changes another owner', 'update admin.staff set role = ''owner'' where user_id = @b', 'select public.admin_set_staff(@b, ''viewer'', true, ''Testing a change'')', '42501'),
    ('A', 'aal2', 'change without a reason', '', 'select public.admin_set_staff(@b, ''viewer'', true, '' '')', '23514'),
    ('A', 'aal2', 'staff cannot read others’ trips', '', 'select count(*) from public.trips where id = @trip_c', 'n=0'),
    ('A', 'aal2', 'owner reads staff table directly', '', 'select count(*) from admin.staff', '42501'),
    ('A', 'aal2', 'owner edits audit log directly', '', 'update admin.audit_log set reason = ''rewritten''', '42501'),
    ('B', 'aal2', 'support lists the team', '', 'select count(*) from public.admin_list_staff()', '42501'),
    ('B', 'aal2', 'support reads the audit log', '', 'select count(*) from public.admin_audit_log()', '42501'),
    ('B', 'aal2', 'support promotes themselves', '', 'select public.admin_set_staff(@b, ''admin'', true, ''Promote me'')', '42501'),
    ('A', 'aal2', 'log rows cannot be deleted at all', 'insert into admin.audit_log (actor_id, action, reason) values (@a, ''x'', ''test row''); delete from admin.audit_log', 'select count(*) from public.admin_audit_log()', '42501'),
    ('B', 'aal2', 'admin reads the audit log', 'update admin.staff set role = ''admin'' where user_id = @b', 'select case when count(*) >= 0 then 1 else 0 end from public.admin_audit_log()', 'n=1'),
    ('B', 'aal2', 'admin lists the team', 'update admin.staff set role = ''admin'' where user_id = @b', 'select count(*) from public.admin_list_staff()', '42501'),
    ('B', 'aal2', 'switched-off admin reads the log', 'update admin.staff set role = ''admin'', active = false where user_id = @b', 'select count(*) from public.admin_audit_log()', '42501'),
    ('C', 'aal2', 'non-staff lists reports', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select count(*) from public.admin_list_reports() where id = @exp_aa', '42501'),
    ('C', 'aal2', 'non-staff reads error summary', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select count(*) from public.admin_error_summary() where name = ''RlsTestError''', '42501'),
    ('C', 'aal2', 'non-staff reveals a reporter', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select public.admin_reporter_email(@exp_aa, ''Replying'')', '42501'),
    ('C', 'aal2', 'non-staff resolves a report', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select public.admin_set_report_status(@exp_aa, ''resolved'')', '42501'),
    ('C', 'aal2', 'non-staff changes settings', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select public.admin_update_settings(''{"polls_enabled": false}'', ''Testing'')', '42501'),
    ('B', 'aal1', 'support, no factor, lists reports', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select count(*) from public.admin_list_reports() where id = @exp_aa', '42501'),
    ('B', 'aal2', 'support lists reports', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select count(*) from public.admin_list_reports() where id = @exp_aa', 'n=1'),
    ('B', 'aal2', 'support reads error summary', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select count(*) from public.admin_error_summary() where name = ''RlsTestError''', 'n=1'),
    ('B', 'aal2', 'support reveals, and it is logged', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select public.admin_reporter_email(@exp_aa, ''Replying''); reset role; select count(*) from admin.audit_log where action = ''Revealed reporter email'' and target_id = @c', 'n=1'),
    ('B', 'aal2', 'support resolves, and it is logged', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select public.admin_set_report_status(@exp_aa, ''resolved''); reset role; select count(*) from public.problem_reports r join admin.audit_log l on l.target_id = r.user_id where r.id = @exp_aa and r.status = ''resolved'' and l.after_value = ''resolved''', 'n=1'),
    ('B', 'aal2', 'support changes settings', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x'')', 'select public.admin_update_settings(''{"polls_enabled": false}'', ''Testing'')', '42501'),
    ('B', 'aal2', 'viewer lists reports', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x''); update admin.staff set role = ''viewer'' where user_id = @b', 'select count(*) from public.admin_list_reports() where id = @exp_aa', '42501'),
    ('B', 'aal2', 'finance reads error summary', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x''); update admin.staff set role = ''finance'' where user_id = @b', 'select count(*) from public.admin_error_summary() where name = ''RlsTestError''', '42501'),
    ('B', 'aal2', 'admin pauses polls, logged', 'insert into public.problem_reports (id, user_id, message) values (@exp_aa, @c, ''Broken''); insert into public.app_errors (user_id, kind, name, screen) values (@c, ''crash'', ''RlsTestError'', ''x''); update admin.staff set role = ''admin'' where user_id = @b', 'select public.admin_update_settings(''{"polls_enabled": false}'', ''Testing''); reset role; select count(*) from public.app_settings s, admin.audit_log l where not s.polls_enabled and l.reason = ''Testing'' and l.after_value like ''%false%''', 'n=1'),
    ('A', 'aal2', 'settings change without a reason', '', 'select public.admin_update_settings(''{"polls_enabled": false}'', '''')', '23514'),
    ('A', 'aal2', 'unknown setting', '', 'select public.admin_update_settings(''{"id": false}'', ''Testing'')', '22023'),
    ('A', 'aal2', 'badly written minimum version', '', 'select public.admin_update_settings(''{"min_version": "two"}'', ''Testing'')', '23514')
  ) as v(who, aal, label, setup, sql, expect)
  loop
    q := r.sql;
    k := r.setup;
    for verdict in select key from jsonb_each_text(ids) order by length(key) desc loop
      q := replace(q, '@' || verdict, quote_literal(ids ->> verdict) || '::uuid');
      k := replace(k, '@' || verdict, quote_literal(ids ->> verdict) || '::uuid');
    end loop;
    n := null;
    err := null;
    begin
      insert into admin.staff (user_id, role) values (a, 'owner'), (b, 'support');
      if k <> '' then execute k; end if;
      if r.who = 'anon' then
        perform set_config('request.jwt.claims', '{"role":"anon"}', true);
        perform set_config('role', 'anon', true);
      else
        perform set_config('request.jwt.claims', json_build_object('sub', ids ->> lower(r.who), 'role', 'authenticated', 'aal', r.aal)::text, true);
        perform set_config('role', 'authenticated', true);
      end if;
      -- Two statements: do the first, then count with the second.
      if position('; ' in q) > 0 then
        execute split_part(q, '; ', 1);
        if split_part(q, '; ', 3) <> '' then
          perform set_config('role', me, true); -- the middle statement is always "reset role"
          execute split_part(q, '; ', 3) into n;
        else
          execute split_part(q, '; ', 2) into n;
        end if;
      elsif q like 'select count%' or q like 'select case%' or q like 'select jsonb%' then
        execute q into n;
      else
        execute q;
      end if;
      raise exception using errcode = 'PT001';
    exception
      when sqlstate 'PT001' then null;
      when others then err := sqlstate;
    end;
    perform set_config('role', me, true);
    total := total + 1;
    verdict := case when coalesce(err, 'n=' || n) = r.expect then 'PASS' else 'FAIL' end;
    if verdict <> 'PASS' then failed := failed + 1; end if;
    report := report || E'\n' || verdict || ' | ' || rpad(r.who, 4) || ' | ' || rpad(r.label, 36) || ' | expect ' || rpad(r.expect, 7) || ' | got ' || coalesce(err, 'n=' || n, 'ok');
  end loop;

  ---------------------------------------------------------------- joining, then reading
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.join_trip_with_invite(tok_a);
    select count(*) into n from public.expenses where trip_id = trip_a;
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then err := null;
    when others then err := sqlstate || ' ' || sqlerrm; n := null;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err is null and n = 2 then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | C    | after joining, reads the trip expenses   | expect n=2 | got ' || coalesce(err, 'rows=' || n);

  ---------------------------------------------------------------- balances survive someone leaving
  -- With B removed, A can still correct the expense B shares and record that B paid.
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.remove_trip_traveller(trip_a, b);
    update public.expenses set amount_minor = 3000 where id = exp_aa;
    insert into public.repayments (trip_id, from_user, to_user, amount_minor) values (trip_a, b, a, 1000);
    select count(*) into n from public.repayments where trip_id = trip_a;
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then err := null;
    when others then err := sqlstate || ' ' || sqlerrm; n := null;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err is null and n = 2 then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | A    | after B leaves: edit split, record repay | expect n=2 | got ' || coalesce(err, 'rows=' || n);

  ---------------------------------------------------------------- what removing and leaving change
  -- A removes B: B is gone, the invite link is off, and B's expense stays.
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.remove_trip_traveller(trip_a, b);
    perform set_config('role', me, true);
    err := concat_ws(', ',
      case when exists (select 1 from public.trip_members where trip_id = trip_a and user_id = b) then 'B still on the trip' end,
      case when exists (select 1 from public.trip_invites where trip_id = trip_a) then 'invite link still on' end,
      case when not exists (select 1 from public.expenses where id = exp_ab) then 'B''s expense gone' end);
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then null;
    when others then err := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err = '' then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | A    | removing B: link off, items stay         | got ' || coalesce(nullif(err, ''), 'ok');

  -- A hands over to B and leaves.
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.leave_trip(trip_a, b);
    perform set_config('role', me, true);
    err := concat_ws(', ',
      case when (select owner_id from public.trips where id = trip_a) is distinct from b then 'B is not the owner' end,
      case when (select role from public.trip_members where trip_id = trip_a and user_id = b) is distinct from 'owner' then 'B''s role not updated' end,
      case when exists (select 1 from public.trip_members where trip_id = trip_a and user_id = a) then 'A still on the trip' end);
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then null;
    when others then err := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err = '' then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | A    | hand over: B owns it, A is gone          | got ' || coalesce(nullif(err, ''), 'ok');

  ---------------------------------------------------------------- account deletion
  -- A deletes their account: trip_a (B joined) passes to B; trip_x (nobody else) is deleted;
  -- everyone else is untouched.
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.delete_my_account();
    perform set_config('role', me, true);
    err := concat_ws(', ',
      case when exists (select 1 from auth.users where id = a) then 'A still exists' end,
      case when not exists (select 1 from auth.users where id = b) or not exists (select 1 from auth.users where id = c) then 'another user was deleted' end,
      case when (select owner_id from public.trips where id = trip_a) is distinct from b then 'shared trip not handed to B' end,
      case when exists (select 1 from public.trips where id = trip_x) then 'solo trip not deleted' end,
      case when not exists (select 1 from public.trips where id = trip_c) then 'C''s trip deleted' end,
      case when (select created_by from public.expenses where id = exp_aa) is not null then 'A''s expense still credited to A' end,
      case when (select count(*) from public.trips where id not in (trip_a, trip_x, trip_c)) <> trips_before then 'an existing trip was removed' end);
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then null;
    when others then err := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err = '' then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | A    | deletes own account (hand-over/cleanup) | ' || case when err = '' then 'as designed' else err end;

  -- Deleting an account touches no one else's account or trips.
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.delete_my_account();
    perform set_config('role', me, true);
    err := concat_ws(', ',
      case when exists (select 1 from auth.users where id = c) then 'C still exists' end,
      case when (select count(*) from auth.users where id in (a, b)) <> 2 then 'another user was deleted' end,
      case when (select count(*) from public.trips where id in (trip_a, trip_x)) <> 2 then 'A''s trips touched' end,
      case when exists (select 1 from public.trips where id = trip_c) then 'C''s solo trip not deleted' end);
    raise exception using errcode = 'PT001';
  exception
    when sqlstate 'PT001' then null;
    when others then err := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', me, true);
  total := total + 1;
  verdict := case when err = '' then 'PASS' else 'FAIL' end;
  if verdict <> 'PASS' then failed := failed + 1; end if;
  report := report || E'\n' || verdict || ' | C    | deletes own account (others untouched)  | ' || case when err = '' then 'as designed' else err end;

  ---------------------------------------------------------------- always roll back
  -- Lines that did not pass come first: the API may cut a long message short.
  raise exception 'ACCESS RULES CHECK (all changes rolled back): % checks, % not passing%', total, failed,
    (select string_agg(E'\n' || line, '' order by line like 'PASS%', pos)
     from regexp_split_to_table(ltrim(report, E'\n'), E'\n') with ordinality as t(line, pos));
end
$test$;
