ALTER POLICY "Ver inventario todos" ON public.inventario TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (SELECT public.has_role((SELECT auth.uid()), 'ejecutivo')));
ALTER POLICY "marcas_select_autenticados" ON public.marcas TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (SELECT public.has_role((SELECT auth.uid()), 'ejecutivo')));
ALTER POLICY "Ver modulos todos" ON public.modulos_capacitacion TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (SELECT public.has_role((SELECT auth.uid()), 'ejecutivo')));
ALTER POLICY "productos_select_autenticados" ON public.productos TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR (SELECT public.has_role((SELECT auth.uid()), 'ejecutivo')));

-- Regression tests for each selected read policy, evaluated with real roles.
-- Run inside a transaction; request claims are restored before returning.
DO $tests$
DECLARE
  target record;
  actor record;
  predicate text;
  permitted boolean;
  original_subject text := current_setting('request.jwt.claim.sub', true);
  staff_count integer;
BEGIN
  SELECT count(DISTINCT role) INTO staff_count
  FROM public.user_roles WHERE role IN ('admin', 'ejecutivo');
  IF staff_count <> 2 THEN
    RAISE EXCEPTION 'Tests require an administrator and an executive';
  END IF;

  FOR target IN SELECT * FROM (VALUES
    ('inventario', 'Ver inventario todos'),
    ('marcas', 'marcas_select_autenticados'),
    ('modulos_capacitacion', 'Ver modulos todos'),
    ('productos', 'productos_select_autenticados')
  ) AS targets(table_name, policy_name)
  LOOP
    SELECT qual INTO predicate FROM pg_policies
    WHERE schemaname = 'public' AND tablename = target.table_name
      AND policyname = target.policy_name AND roles = ARRAY['authenticated']::name[];
    IF predicate IS NULL THEN
      RAISE EXCEPTION 'Missing authenticated policy for %', target.table_name;
    END IF;

    FOR actor IN
      SELECT DISTINCT user_id::text AS subject, true AS expected
      FROM public.user_roles WHERE role IN ('admin', 'ejecutivo')
      UNION ALL
      SELECT '00000000-0000-0000-0000-000000000000', false
      UNION ALL SELECT '', false
    LOOP
      PERFORM set_config('request.jwt.claim.sub', actor.subject, true);
      EXECUTE 'SELECT (' || predicate || ')' INTO permitted;
      IF permitted IS DISTINCT FROM actor.expected THEN
        RAISE EXCEPTION 'Unexpected read access for %', target.table_name;
      END IF;
    END LOOP;
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub', coalesce(original_subject, ''), true);
END;
$tests$;