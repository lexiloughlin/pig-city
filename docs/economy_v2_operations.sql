-- STAGING ONLY. Requires economy_v2_schema.sql. Privileged backend/migration
-- testing only. No browser RPC grants; do not enable a production epoch yet.
create function pigcity_economy.lock_epoch(p_town uuid,p_epoch uuid,p_actor uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare v integer; expected integer;
begin
 if p_actor is null then raise exception 'Missing actor'; end if;
 select t.version into v from public.towns t
   where t.id=p_town and t.player_id=p_actor for update;
 if not found then raise exception 'Town access denied'; end if;
 select e.source_version into expected from pigcity_economy.epochs e
   where e.town_id=p_town and e.epoch_id=p_epoch and e.enabled for update;
 if not found or expected is distinct from v then raise exception 'Economy epoch inactive or stale'; end if;
end $$;
create function pigcity_economy.check_time(p_now numeric)
returns void language plpgsql immutable set search_path='' as $$
begin
 if p_now is null or p_now<0 or p_now>='Infinity'::numeric then raise exception 'Invalid simulation time'; end if;
end $$;
create function pigcity_economy.place_order(p_town uuid,p_epoch uuid,p_actor uuid,p_order uuid,p_route uuid,p_quantity bigint,p_now numeric)
returns pigcity_economy.purchase_orders language plpgsql security invoker set search_path='' as $$
declare o pigcity_economy.purchase_orders; r pigcity_economy.suppliers;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 perform pigcity_economy.check_time(p_now);
 if p_order is null or p_route is null or p_quantity is null or p_quantity<=0 then raise exception 'Invalid order'; end if;
 select * into o from pigcity_economy.purchase_orders where town_id=p_town and epoch_id=p_epoch and order_id=p_order;
 if found then
  if o.route_id<>p_route or o.quantity<>p_quantity then raise exception 'Order identity collision'; end if;
  return o;
 end if;
 select * into r from pigcity_economy.suppliers where town_id=p_town and epoch_id=p_epoch and route_id=p_route and active;
 if not found then raise exception 'Unknown or inactive supplier route'; end if;
 if (select count(*) from pigcity_economy.building_instances where town_id=p_town and epoch_id=p_epoch and building_id in (r.supplier_id,r.buyer_id) and active)<>2 then raise exception 'Inactive building'; end if;
 insert into pigcity_economy.purchase_orders(town_id,epoch_id,order_id,route_id,supplier_id,buyer_id,product_id,quantity,unit_price,travel_seconds,ordered_at)
 values(p_town,p_epoch,p_order,p_route,r.supplier_id,r.buyer_id,r.product_id,p_quantity,r.unit_price,r.travel_seconds,p_now) returning * into o;
 return o;
end $$;
create function pigcity_economy.dispatch_order(p_town uuid,p_epoch uuid,p_actor uuid,p_order uuid,p_now numeric)
returns pigcity_economy.purchase_orders language plpgsql security invoker set search_path='' as $$
declare o pigcity_economy.purchase_orders; cost bigint;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 perform pigcity_economy.check_time(p_now);
 select * into o from pigcity_economy.purchase_orders where town_id=p_town and epoch_id=p_epoch and order_id=p_order for update;
 if not found then raise exception 'Order not found'; end if;
 if o.status in ('in_transit','delivered') then return o; end if;
 if o.status<>'ordered' or p_now<o.ordered_at then raise exception 'Cannot dispatch order'; end if;
 if not exists(select 1 from pigcity_economy.suppliers where town_id=p_town and epoch_id=p_epoch and route_id=o.route_id and active) then raise exception 'Supplier route inactive'; end if;
 if (select count(*) from pigcity_economy.building_instances where town_id=p_town and epoch_id=p_epoch and building_id in(o.supplier_id,o.buyer_id) and active)<>2 then raise exception 'Inactive building'; end if;
 cost:=o.quantity*o.unit_price;
 -- All operations serialize by town and epoch. Any exception rolls back all writes.
 update pigcity_economy.business_inventory set quantity=quantity-o.quantity
  where town_id=p_town and epoch_id=p_epoch and building_id=o.supplier_id and product_id=o.product_id and quantity>=o.quantity;
 if not found then raise exception 'Insufficient supplier stock'; end if;
 update pigcity_economy.business_inventory set incoming=incoming+o.quantity
  where town_id=p_town and epoch_id=p_epoch and building_id=o.buyer_id and product_id=o.product_id and capacity-quantity-incoming>=o.quantity;
 if not found then raise exception 'Insufficient destination storage'; end if;
 update pigcity_economy.business_accounts set balance=balance-cost
  where town_id=p_town and epoch_id=p_epoch and building_id=o.buyer_id and balance>=cost;
 if not found then raise exception 'Insufficient buyer funds'; end if;
 update pigcity_economy.business_accounts set balance=balance+cost
  where town_id=p_town and epoch_id=p_epoch and building_id=o.supplier_id;
 if not found then raise exception 'Supplier account missing'; end if;
 insert into pigcity_economy.money_transfers(town_id,epoch_id,order_id,payer_id,payee_id,amount,game_time)
 values(p_town,p_epoch,p_order,o.buyer_id,o.supplier_id,cost,p_now);
 insert into pigcity_economy.inventory_movements(town_id,epoch_id,order_id,stage,building_id,product_id,quantity_delta,game_time)
 values(p_town,p_epoch,p_order,'dispatch',o.supplier_id,o.product_id,-o.quantity,p_now);
 update pigcity_economy.purchase_orders set status='in_transit',dispatched_at=p_now,ready_at=p_now+o.travel_seconds
 where town_id=p_town and epoch_id=p_epoch and order_id=p_order returning * into o;
 return o;
end $$;
create function pigcity_economy.deliver_order(p_town uuid,p_epoch uuid,p_actor uuid,p_order uuid,p_now numeric)
returns pigcity_economy.purchase_orders language plpgsql security invoker set search_path='' as $$
declare o pigcity_economy.purchase_orders;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 perform pigcity_economy.check_time(p_now);
 select * into o from pigcity_economy.purchase_orders where town_id=p_town and epoch_id=p_epoch and order_id=p_order for update;
 if not found then raise exception 'Order not found'; end if;
 if o.status='delivered' then return o; end if;
 if o.status<>'in_transit' or p_now<o.ready_at then raise exception 'Delivery not ready'; end if;
 -- Even an inactive destination remains a record until its inbound orders resolve.
 update pigcity_economy.business_inventory set quantity=quantity+o.quantity,incoming=incoming-o.quantity
 where town_id=p_town and epoch_id=p_epoch and building_id=o.buyer_id and product_id=o.product_id and incoming>=o.quantity;
 if not found then raise exception 'Missing reserved storage'; end if;
 insert into pigcity_economy.inventory_movements(town_id,epoch_id,order_id,stage,building_id,product_id,quantity_delta,game_time)
 values(p_town,p_epoch,p_order,'delivery',o.buyer_id,o.product_id,o.quantity,p_now);
 update pigcity_economy.purchase_orders set status='delivered',delivered_at=p_now
 where town_id=p_town and epoch_id=p_epoch and order_id=p_order returning * into o;
 return o;
end $$;
create function pigcity_economy.cancel_order(p_town uuid,p_epoch uuid,p_actor uuid,p_order uuid)
returns pigcity_economy.purchase_orders language plpgsql security invoker set search_path='' as $$
declare o pigcity_economy.purchase_orders;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 select * into o from pigcity_economy.purchase_orders where town_id=p_town and epoch_id=p_epoch and order_id=p_order for update;
 if not found then raise exception 'Order not found'; end if;
 if o.status='cancelled' then return o; end if;
 if o.status<>'ordered' then raise exception 'Only undispatched orders can be cancelled'; end if;
 update pigcity_economy.purchase_orders set status='cancelled'
 where town_id=p_town and epoch_id=p_epoch and order_id=p_order returning * into o;
 return o;
end $$;
create function pigcity_economy.start_production(p_town uuid,p_epoch uuid,p_actor uuid,p_order uuid,p_building uuid,p_recipe text,p_version integer,p_now numeric)
returns pigcity_economy.production_orders language plpgsql security invoker set search_path='' as $$
declare o pigcity_economy.production_orders; r pigcity_economy.recipes; i record;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 perform pigcity_economy.check_time(p_now);
 if p_order is null or p_building is null or p_recipe is null or p_version is null then raise exception 'Invalid production request'; end if;
 select * into o from pigcity_economy.production_orders where town_id=p_town and epoch_id=p_epoch and order_id=p_order;
 if found then
  if o.building_id<>p_building or o.recipe_id<>p_recipe or o.recipe_version<>p_version then raise exception 'Production identity collision'; end if;
  return o;
 end if;
 -- Only the verified pilot recipe/building pairing is enabled in staging.
 if p_recipe<>'berry_bun' or p_version<>1 or not exists(
  select 1 from pigcity_economy.building_instances where town_id=p_town and epoch_id=p_epoch and building_id=p_building and building_type='mochibakery' and active
 ) then raise exception 'Recipe not available at this building'; end if;
 select * into r from pigcity_economy.recipes where recipe_id=p_recipe and version=p_version;
 if not found then raise exception 'Recipe missing'; end if;
 if exists(select 1 from pigcity_economy.production_orders where town_id=p_town and epoch_id=p_epoch and building_id=p_building and completed_at is null) then raise exception 'Production already active'; end if;
 insert into pigcity_economy.production_orders(town_id,epoch_id,building_id,order_id,recipe_id,recipe_version,started_at,ready_at)
 values(p_town,p_epoch,p_building,p_order,p_recipe,p_version,p_now,p_now+r.duration_seconds) returning * into o;
 for i in select product_id,quantity from pigcity_economy.recipe_ingredients where recipe_id=p_recipe and version=p_version order by product_id loop
  update pigcity_economy.business_inventory set quantity=quantity-i.quantity
    where town_id=p_town and epoch_id=p_epoch and building_id=p_building and product_id=i.product_id and quantity>=i.quantity;
  if not found then raise exception 'Insufficient recipe ingredients'; end if;
  insert into pigcity_economy.production_movements(town_id,epoch_id,order_id,building_id,product_id,stage,quantity_delta,game_time)
    values(p_town,p_epoch,p_order,p_building,i.product_id,'input',-i.quantity,p_now);
 end loop;
 update pigcity_economy.business_inventory set incoming=incoming+r.output_quantity
 where town_id=p_town and epoch_id=p_epoch and building_id=p_building and product_id=r.output_id and capacity-quantity-incoming>=r.output_quantity;
 if not found then raise exception 'Insufficient output storage'; end if;
 return o;
end $$;
create function pigcity_economy.complete_production(p_town uuid,p_epoch uuid,p_actor uuid,p_order uuid,p_now numeric)
returns pigcity_economy.production_orders language plpgsql security invoker set search_path='' as $$
declare o pigcity_economy.production_orders; r pigcity_economy.recipes;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 perform pigcity_economy.check_time(p_now);
 select * into o from pigcity_economy.production_orders where town_id=p_town and epoch_id=p_epoch and order_id=p_order for update;
 if not found then raise exception 'Production order missing'; end if;
 if o.completed_at is not null then return o; end if;
 if p_now<o.ready_at then raise exception 'Production not ready'; end if;
 select * into r from pigcity_economy.recipes where recipe_id=o.recipe_id and version=o.recipe_version;
 if not found then raise exception 'Recipe missing'; end if;
 update pigcity_economy.business_inventory set quantity=quantity+r.output_quantity,incoming=incoming-r.output_quantity
 where town_id=p_town and epoch_id=p_epoch and building_id=o.building_id and product_id=r.output_id and incoming>=r.output_quantity;
 if not found then raise exception 'Missing production reservation'; end if;
 insert into pigcity_economy.production_movements(town_id,epoch_id,order_id,building_id,product_id,stage,quantity_delta,game_time)
 values(p_town,p_epoch,p_order,o.building_id,r.output_id,'output',r.output_quantity,p_now);
 update pigcity_economy.production_orders set completed_at=p_now
 where town_id=p_town and epoch_id=p_epoch and order_id=p_order returning * into o;
 return o;
end $$;
revoke all on all functions in schema pigcity_economy from public,anon,authenticated;
