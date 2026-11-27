# Security verification

- Keep database access regression tests in `supabase/tests` and evaluate stored policy predicates with assigned and unassigned identities so empty tables cannot hide permission regressions.