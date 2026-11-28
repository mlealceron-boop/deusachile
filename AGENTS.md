# Security verification

- Use SearchableSelect for entity-name selectors, retaining the existing Select option declarations and client-side scope so search never changes permissions or fetches additional records.
- Enable custom text in SearchableSelect only for free-text geography fields; custom cities and communes are stored on the client record, not added to a shared geographic catalog.

- Sales Excel exports use the already-filtered visible rows and the shared totals calculator, without additional database reads, to preserve screen/export consistency and access scope.

- Centralize dates in src/lib/dates.ts: sales dates and task deadlines use the existing UTC calendar-date carrier; never timezone-shift them, while real instants use America/Santiago with DST-aware conversion. This preserves historical dates and keeps reports independent of browser timezone.
- Decode Excel calendar serials with src/lib/excel-calendar.ts instead of JS Date, so spreadsheet dates remain independent of the reader's timezone and workbook epoch.

- Keep database access regression tests in `supabase/tests` and evaluate stored policy predicates with assigned and unassigned identities so empty tables cannot hide permission regressions.
- Password recovery uses Cloud Auth email links returning to the public `/reset-password` route; never assign roles or require a current password during recovery because identity and recovery authorization belong to Cloud Auth.