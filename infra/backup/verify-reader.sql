-- Fail closed: pg_dump --enable-row-security alone can silently export zero
-- rows when a SELECT policy is missing. Check complete service-only coverage.
do $$ declare reader oid; tbl record; begin
 select oid into reader from pg_roles where rolname=current_user;
 if current_user<>'ts_backup_reader' or exists(select 1 from pg_roles where oid=reader and (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolinherit)) then raise exception 'RESTRICTED_BACKUP_ROLE_REQUIRED'; end if;
 if exists(select 1 from pg_auth_members where member=reader) then raise exception 'BACKUP_ROLE_MEMBERSHIP_DENIED'; end if;
 for tbl in select c.oid,n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('app','public') and c.relkind='r' loop
  if not has_table_privilege(reader,tbl.oid,'SELECT') then raise exception 'BACKUP_SELECT_COVERAGE_REQUIRED'; end if;
  if has_table_privilege(reader,tbl.oid,'INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'BACKUP_WRITE_PRIVILEGE_DENIED'; end if;
  if tbl.nspname='app' and not(tbl.relrowsecurity and tbl.relforcerowsecurity) then raise exception 'FORCED_RLS_REQUIRED'; end if;
  if tbl.relrowsecurity then
   if not exists(select 1 from pg_policy p where p.polrelid=tbl.oid and p.polname='backup_read_only' and p.polcmd='r' and p.polpermissive and reader=any(p.polroles) and pg_get_expr(p.polqual,tbl.oid)='true') then raise exception 'BACKUP_ROW_COVERAGE_POLICY_REQUIRED'; end if;
   if exists(select 1 from pg_policy p where p.polrelid=tbl.oid and not p.polpermissive and p.polcmd in('r','*') and (0::oid=any(p.polroles) or reader=any(p.polroles))) then raise exception 'BACKUP_RESTRICTIVE_POLICY_REVIEW_REQUIRED'; end if;
  end if;
 end loop;
end $$;
