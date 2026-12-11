-- PREPARATION ONLY. Apply after backup activation approval, only in the two
-- new projects. A unique login password is supplied separately via a secret.
-- No application, auth, anonymous or customer role inherits this capability.
begin;
do $$ begin
 if exists(select 1 from pg_roles where rolname='ts_backup_reader') then
  raise exception 'BACKUP_ROLE_ALREADY_EXISTS_REVIEW_REQUIRED';
 end if;
end $$;
create role ts_backup_reader nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication connection limit 2;
alter role ts_backup_reader set default_transaction_read_only=on;
alter role ts_backup_reader set statement_timeout='5min';
alter role ts_backup_reader set lock_timeout='5s';
grant connect on database postgres to ts_backup_reader;
grant usage on schema public,app to ts_backup_reader;
do $$ declare t record; begin
 for t in select schemaname,tablename from pg_tables
  where schemaname='app' or (schemaname='public' and tablename in
   ('tenants','workspaces','user','session','account','verification','memberships','rateLimit','_migrations'))
 loop
  execute format('grant select on table %I.%I to ts_backup_reader',t.schemaname,t.tablename);
  -- FORCE RLS remains enabled. This read-only service has an explicit SELECT
  -- policy so pg_dump cannot silently omit tenants under application scope.
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname=t.schemaname and c.relname=t.tablename and c.relrowsecurity) then
   execute format('create policy backup_read_only on %I.%I for select to ts_backup_reader using(true)',t.schemaname,t.tablename);
  end if;
 end loop;
end $$;
commit;
-- No LOGIN/password is installed by this template. Do not grant this role to
-- ts_runtime, ts_app_server, anon, authenticated or any application user.
