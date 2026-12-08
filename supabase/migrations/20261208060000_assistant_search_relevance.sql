-- Rank matching documentation terms by rarity so natural-language questions
-- can retrieve useful passages even when common words do not occur together.
create or replace function public.search_pigcity_knowledge(p_query text, p_limit integer default 5)
returns table (source_path text, heading text, content text, rank real)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_query is null or length(btrim(p_query)) not between 1 and 600 then
    raise exception using errcode = '22023', message = 'invalid_query';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 8 then
    raise exception using errcode = '22023', message = 'invalid_limit';
  end if;

  return query
    with terms as (
      select pg_catalog.quote_literal(word)::pg_catalog.tsquery as term
      from pg_catalog.unnest(
        pg_catalog.tsvector_to_array(pg_catalog.to_tsvector('english'::pg_catalog.regconfig, p_query))
      ) as words(word)
    ),
    frequencies as (
      select terms.term, count(*) as frequency
      from terms
      join public.pigcity_knowledge_chunks as k on k.search_vector @@ terms.term
      group by terms.term
    ),
    corpus as (
      select count(*) as total from public.pigcity_knowledge_chunks
    )
    select k.source_path, k.heading, k.content,
      sum(pg_catalog.ln((corpus.total + 1)::numeric / (frequencies.frequency + 1)) + 1)::real as rank
    from public.pigcity_knowledge_chunks as k
    cross join frequencies
    cross join corpus
    where k.search_vector @@ frequencies.term
    group by k.source_path, k.chunk_index, k.heading, k.content
    order by 4 desc, k.source_path, k.chunk_index
    limit p_limit;
end;
$$;
