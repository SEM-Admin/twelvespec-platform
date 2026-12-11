-- Executed only inside the disposable network-disabled recovery container.
set timezone='UTC';
do $$ begin
 if (select count(*) from public._migrations)<>19 then raise exception 'RESTORE_MIGRATION_COVERAGE_MISMATCH'; end if;
 if (select count(*) from pg_tables where schemaname='app')<>114 then raise exception 'RESTORE_TABLE_COVERAGE_MISMATCH'; end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app' and c.relkind='r' and not(c.relrowsecurity and c.relforcerowsecurity)) then raise exception 'RESTORE_FORCED_RLS_REQUIRED'; end if;
 if exists(select 1 from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname in('app','public') and c.contype='f' and not c.convalidated) then raise exception 'RESTORE_CONSTRAINT_INVALID'; end if;
 if exists(select 1 from app.assets where data->>'storage'='POSTGRES_BYTEA_V1' and (web_bytes is null or octet_length(web_bytes)::text is distinct from data->>'bytes' or encode(sha256(web_bytes),'hex') is distinct from data->>'contentHash')) then raise exception 'RESTORE_MEDIA_INTEGRITY_FAILED'; end if;
end $$;
