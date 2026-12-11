-- Servet hesabı yatırımları da sayar: mevduat, taksi plakası, mülk (3. aşama) ve kart borcu.
-- Saymazsa mevduatı vadesinde dönen dürüst oyuncu "servet olağan dışı arttı" diye işaretlenirdi.
-- Yalnız işlev yenilenir; hiçbir kayıt değişmez. Bu alanları olmayan eski kayıtlarda sonuç aynıdır.

create or replace function public.wealth_of(d jsonb) returns numeric
language sql immutable as $$
  select
    coalesce((d ->> 'money')::numeric, 0)
    + coalesce((select sum(coalesce((x ->> 'totalSpent')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'inventory') = 'array' then d -> 'inventory' else '[]' end) x), 0)
    + coalesce((select sum(coalesce((x ->> 'remaining')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'notes') = 'array' then d -> 'notes' else '[]' end) x), 0)
    + coalesce((select sum(
                  case when jsonb_typeof(d -> 'exchange' -> 'prices' -> h.k) = 'number'
                       then coalesce((h.v ->> 'qty')::numeric, 0) * (d -> 'exchange' -> 'prices' ->> h.k)::numeric
                       else coalesce((h.v ->> 'cost')::numeric, 0) end)
                from jsonb_each(case when jsonb_typeof(d -> 'exchange' -> 'holdings') = 'object' then d -> 'exchange' -> 'holdings' else '{}' end) as h(k, v)), 0)
    + coalesce((select sum(coalesce((x ->> 'amount')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'deposits') = 'array' then d -> 'deposits' else '[]' end) x), 0)
    + coalesce((select sum(coalesce((x ->> 'value')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'taxis') = 'array' then d -> 'taxis' else '[]' end) x), 0)
    + coalesce((select sum(coalesce((x ->> 'value')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'properties') = 'array' then d -> 'properties' else '[]' end) x), 0)
    - coalesce((select sum(coalesce((x ->> 'remaining')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'loans') = 'array' then d -> 'loans' else '[]' end) x), 0)
    - coalesce((d -> 'card' ->> 'spent')::numeric, 0)
    - coalesce((d -> 'card' ->> 'carry')::numeric, 0)
    - coalesce((d -> 'card' -> 'statement' ->> 'amount')::numeric, 0)
    + coalesce((d -> 'card' -> 'statement' ->> 'paid')::numeric, 0)
$$;
