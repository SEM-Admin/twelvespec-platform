-- Additive company-store authority. Existing general commerce rows remain unscoped.
create unique index stores_private_slug on app.stores(tenant_id,workspace_id,(data->>'slug'))
 where data->>'slug' is not null and status<>'ARCHIVED';
do $$ declare t text; begin
 for t in select unnest(array['carts','requests','request_lines','quotes','quote_lines','quote_revisions','orders','order_lines']) loop
  execute format('alter table app.%I add column store_id uuid, add foreign key(tenant_id,workspace_id,store_id) references app.stores(tenant_id,workspace_id,id)',t);
  execute format('create index %I on app.%I(tenant_id,workspace_id,store_id)',t||'_store_scope',t);
 end loop;
end $$;

-- Exact scoped parent identity is retained when a request becomes a quote/order.
do $$ declare t text; begin
 for t in select unnest(array['carts','requests','quotes','quote_revisions','orders']) loop
  execute format('create unique index %I on app.%I(tenant_id,workspace_id,id,store_id)',t||'_scoped_store_parent',t);
 end loop;
end $$;
alter table app.requests add foreign key(tenant_id,workspace_id,cart_id,store_id) references app.carts(tenant_id,workspace_id,id,store_id);
alter table app.request_lines add foreign key(tenant_id,workspace_id,request_id,store_id) references app.requests(tenant_id,workspace_id,id,store_id);
alter table app.quotes add foreign key(tenant_id,workspace_id,request_id,store_id) references app.requests(tenant_id,workspace_id,id,store_id);
alter table app.quote_lines add foreign key(tenant_id,workspace_id,quote_id,store_id) references app.quotes(tenant_id,workspace_id,id,store_id);
alter table app.quote_revisions add foreign key(tenant_id,workspace_id,quote_id,store_id) references app.quotes(tenant_id,workspace_id,id,store_id);
alter table app.orders add foreign key(tenant_id,workspace_id,quote_id,store_id) references app.quotes(tenant_id,workspace_id,id,store_id);
alter table app.orders add foreign key(tenant_id,workspace_id,revision_id,store_id) references app.quote_revisions(tenant_id,workspace_id,id,store_id);
alter table app.order_lines add foreign key(tenant_id,workspace_id,order_id,store_id) references app.orders(tenant_id,workspace_id,id,store_id);

-- Customer membership is granted/revoked by an operator, never by its subject.
-- Provider hardening enables RLS on auth identities. Permit only the scoped
-- operator buyer picker; password/session/account columns are never granted here.
alter policy member_read on public.memberships using(app.scope_ok(tenant_id,workspace_id) and (
 user_id=current_setting('ts.user',true) or current_setting('ts.role',true)='owner' or
 (current_setting('ts.role',true)='store_admin' and role='customer')));
create policy company_operator_identity_read on public."user" for select to ts_runtime using(exists(
 select 1 from public.memberships m where m.user_id="user".id and app.scope_ok(m.tenant_id,m.workspace_id) and (
 m.user_id=current_setting('ts.user',true) or current_setting('ts.role',true)='owner' or
 (current_setting('ts.role',true)='store_admin' and m.role='customer'))));
alter policy store_memberships_insert on app.store_memberships with check(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer');
alter policy store_memberships_update on app.store_memberships using(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer') with check(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer');
alter policy spending_budgets_insert on app.spending_budgets with check(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer');
alter policy spending_budgets_update on app.spending_budgets using(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer') with check(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer');
alter policy allowances_insert on app.allowances with check(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer');
alter policy allowances_update on app.allowances using(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer') with check(app.scope_ok(tenant_id,workspace_id) and current_setting('ts.role',true)<>'customer');
alter policy stores_read on app.stores using(app.scope_ok(tenant_id,workspace_id) and (
 current_setting('ts.role',true)<>'customer' or data->>'visibility'='PUBLIC' or exists(
 select 1 from app.store_memberships m where m.store_id=stores.id and m.owner_id=current_setting('ts.user',true)
 and m.status='ACTIVE' and m.data->>'eligible'='true')));
alter policy store_products_read on app.store_products using(app.scope_ok(tenant_id,workspace_id) and (
 current_setting('ts.role',true)<>'customer' or (status='ACTIVE' and exists(
 select 1 from app.stores s where s.id=store_products.store_id and s.status='ACTIVE'))));
alter policy products_read on app.products using(app.scope_ok(tenant_id,workspace_id) and (
 current_setting('ts.role',true)<>'customer' or (status='PUBLISHED' and (
 (coalesce(data->>'visibility','PUBLIC')='PUBLIC' and coalesce(data->'publicSnapshot'->'product'->>'visibility',data->'publicSnapshot'->>'visibility','PUBLIC')='PUBLIC') or exists(
 select 1 from app.store_products sp join app.stores s on s.id=sp.store_id
 join app.store_memberships m on m.store_id=s.id
 where sp.product_id=products.id and sp.status='ACTIVE' and s.status='ACTIVE'
 and m.owner_id=current_setting('ts.user',true) and m.status='ACTIVE' and m.data->>'eligible'='true')))));
-- The anonymous/CMS reader has a separate role and no borrowed demo identity.
alter policy website_reader_product on app.products using(app.web_scope(tenant_id,workspace_id) and status='PUBLISHED' and (
 (coalesce(data->>'visibility','PUBLIC')='PUBLIC' and coalesce(data->'publicSnapshot'->'product'->>'visibility',data->'publicSnapshot'->>'visibility','PUBLIC')='PUBLIC') or exists(
 select 1 from app.store_products sp join app.stores s on s.id=sp.store_id
 where sp.product_id=products.id and sp.status='ACTIVE' and s.status='ACTIVE'
 and app.web_member(products.tenant_id,products.workspace_id,s.id))));
grant select(product_id,variant_id) on app.assets to ts_website_reader;
create policy website_reader_catalog_asset on app.assets for select to ts_website_reader using(
 app.web_scope(tenant_id,workspace_id) and data->>'kind'='CATALOG_DERIVATIVE' and exists(
 select 1 from app.products p where p.id=assets.product_id and p.status='PUBLISHED' and (
 p.data->'publicSnapshot'->'product'->>'image'='/api/catalog/images/'||assets.id::text or
 p.data->'publicSnapshot'->>'image'='/api/catalog/images/'||assets.id::text or exists(
 select 1 from jsonb_array_elements(coalesce(p.data->'publicSnapshot'->'variants','[]'::jsonb)) v
 where v->'data'->>'image'='/api/catalog/images/'||assets.id::text or v->>'image'='/api/catalog/images/'||assets.id::text))));
