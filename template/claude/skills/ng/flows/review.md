# Flujo review

1. Determina el alcance: número de PR, rama contra su base o cambios locales. Sin indicación, cambios locales; si no hay, la rama contra la principal.
2. Lanza en paralelo `ng-reviewer` y `ng-security` con el mismo alcance.
3. Une resultados: elimina duplicados, comprueba tú mismo en el código cada hallazgo bloqueante o crítico y descarta los que no se sostengan.
4. Presenta por gravedad, con archivo y línea, y un único veredicto.
5. Ofrece corregirlos con `ng-developer`. No publiques comentarios en el PR sin permiso.
