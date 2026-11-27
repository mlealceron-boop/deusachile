# Security verification

- Keep database access regression tests in `supabase/tests` and evaluate stored policy predicates with assigned and unassigned identities so empty tables cannot hide permission regressions.
- Password recovery uses Cloud Auth email links returning to the public `/reset-password` route; never assign roles or require a current password during recovery because identity and recovery authorization belong to Cloud Auth.