-- Private company artwork remains in the canonical asset registry.
alter table app.assets add column store_id uuid;
alter table app.assets add foreign key(tenant_id,workspace_id,store_id) references app.stores(tenant_id,workspace_id,id);
create unique index assets_scoped_store_identity on app.assets(tenant_id,workspace_id,store_id,id);
alter table app.stores add column logo_asset_id uuid;
alter table app.stores add foreign key(tenant_id,workspace_id,id,logo_asset_id) references app.assets(tenant_id,workspace_id,store_id,id);

create function app.company_asset_scope_immutable() returns trigger language plpgsql set search_path=pg_catalog,app as $$
begin
 if old.web_bytes is not null and new.store_id is distinct from old.store_id then raise exception 'IMMUTABLE_ASSET_BYTES'; end if;
 return new;
end $$;
create trigger company_asset_scope_immutable before update on app.assets for each row execute function app.company_asset_scope_immutable();

-- Only the selected sanitized logo, never the original or unrelated customer artwork.
create policy private_company_logo_read on app.assets for select to ts_runtime using(
 app.scope_ok(tenant_id,workspace_id) and data->>'kind'='CATALOG_DERIVATIVE'
 and data->>'purpose'='COMPANY_STORE_LOGO' and exists(
  select 1 from app.stores s where s.tenant_id=assets.tenant_id and s.workspace_id=assets.workspace_id
  and s.id=assets.store_id and s.logo_asset_id=assets.id and s.status='ACTIVE'
  and exists(select 1 from app.store_memberships m where m.store_id=s.id
   and m.owner_id=current_setting('ts.user',true) and m.status='ACTIVE' and m.data->>'eligible'='true')
 ));
