# Selected security fixes

# Ciudades y comunas
- [x] Permitir seleccionar o escribir ciudades y comunas faltantes en Nuevo cliente.
- [x] Verificar que los valores manuales se guarden y aparezcan en la ficha.

# Búsqueda dinámica
- [x] Agregar búsqueda al escribir en todos los selectores de nombres, conservando opciones y permisos.
- [x] Verificar selección, ausencia de resultados y formularios en pantalla grande y móvil.

# Excel de ventas
- [x] Exportar las filas visibles, totales y filtros a Excel y verificar las descargas con y sin filtros.

# Date consistency
- [x] Correct calendar dates in sales, tasks, agent task creation and Excel imports without modifying historical records.
- [x] Align reporting periods and timestamp displays/filters with Chile time.
- [x] Run regression tests and verify authenticated screens.

- [x] Enable known-leaked password protection.
- [x] Restrict the four selected read policies to assigned staff roles.
- [x] Verify the access rules and update only the five selected findings.

# Password recovery

- [x] Add email recovery from sign-in and a secure new-password page.
- [x] Test recovery validation, request submission, and invalid links.
- [ ] Verify the emailed link through password update after publishing; requires the user's email link and chosen password.