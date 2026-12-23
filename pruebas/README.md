# Pruebas automáticas

Pruebas de punta a punta: cada una abre LibreSense en un navegador sin ventana (Chromium, con
[Playwright](https://playwright.dev/)) y hace lo que haría una persona. Por ejemplo, crea un estudio, contesta
como panelista desde un celular y revisa el análisis, los resultados y el informe.

Usan la versión de prueba de la app, que guarda los datos en el propio navegador. No necesitan Firebase ni
conexión a GitHub, porque las llamadas a la API de GitHub se simulan.

## Cómo correrlas

Necesitás [Node.js](https://nodejs.org/) 20 o más nuevo. Desde la carpeta del repositorio:

```sh
npm install
npx playwright install chromium     # solo la primera vez (en Linux: --with-deps)
npm test                            # todas (unos 12 minutos)
node pruebas/correr.mjs triangular ranking   # solo algunas
```

`npm test` primero genera la versión de prueba (`node src/build.mjs --prueba`) y la demo
(`node src/build.mjs --demo`), y después corre las pruebas de a una. Para cada prueba muestra ✔ o ✘ y al final
dice cuántas pasaron. Las capturas de pantalla y lo que mostró cada prueba quedan en `pruebas/salida/`, una
carpeta que no se sube al repositorio.

Una prueba falla en tres casos:

- no puede hacer algún paso (falta un botón, no aparece un resultado);
- no se cumple una verificación (`afirmar(...)`, se ve con ✓ en el registro);
- la página tira un error de JavaScript.

Además, `npm run validar` recalcula los análisis de `validacion/` (ver `validacion/README.md`). Si
`validacion/libresense.json` cambia, el cambio hay que volver a compararlo con R.

En GitHub las dos cosas corren solas en cada cambio del código (Actions → Pruebas).

## La app de R (Shiny)

`node pruebas/shiny/probar.js` prueba la app de R integrada (`shiny/app.R`) con todas sus técnicas, incluidas TDS y TCATA. Necesita R con los
paquetes de las apps (ver `shiny/LEEME.md`) y no usa Firebase:

- levanta un Firestore simulado con un estudio de cada técnica y respuestas generadas;
- abre la app como lo hace LibreSense y le pasa la sesión;
- recorre todas las pestañas buscando errores de R;
- genera el informe en Word y en HTML.

Con `APP=shiny/cata node pruebas/shiny/probar.js cata` prueba una app suelta. Con `SOLO_SIMULADO=1` deja corriendo
solo el Firestore simulado, para probar a mano desde R. En GitHub corre sola cuando cambia algo de `shiny/`
(Actions → Pruebas de la app de R).

## Qué prueba cada una

| Prueba | Qué recorre |
|---|---|
| `demo` | Modo demostración: carga de los estudios de ejemplo, análisis, desempeño, informe Word, panelista y reinicio (verifica que vuelvan los 8 estudios) |
| `triangular` | Calculadora de panelistas, diseño, planilla, panelista en el celular y análisis binomial (verifica aciertos, valor p y conclusión de cada par) |
| `diferencia` | Dúo-trío, tétrada e igual-diferente: diseño, panelista, análisis y CSV |
| `jar` | Escala justo como me gusta: aviso de respuesta faltante, aceptabilidad, ANOVA y penalidades |
| `temporal` | TDS y TCATA: panelista con el cronómetro, curvas y comparaciones |
| `ti` | Tiempo-intensidad: curvas, parámetros con ANOVA y letras, informe y registro de un panelista |
| `ti_crear` | Creación de un estudio de tiempo-intensidad |
| `ranking` | Ranking: Friedman y comparaciones ISO 8587 (verifica χ² y diferencia mínima), informe y orden armado por un panelista |
| `ranking_form` | Formulario de ranking (preferencia o intensidad) |
| `img_sorting` | Sorting con imágenes: subida y reemplazo de imágenes, panelista, mapa con miniaturas |
| `agregar` | Agregar panelistas a un estudio en marcha (verifica que no se toque lo anterior y que el diseño siga balanceado) |
| `concurso` | Concurso con ficha OIV: jurados, revisión y resultados |
| `cuestionario` | Cuestionario de consumidores: editor, respuestas y resultados |
| `formulario` | Formulario de creación de estudios descriptivos |
| `informe` | Informe de cada técnica |
| `fichero` | Fichero de panelistas y "¿Quién es quién?" |
| `repetir` | Repetición de códigos entre sesiones |
| `rata_nombre`, `orden_form`, `sesiones_orden`, `borrar_panelista`, `iconos` | Detalles de la configuración y del progreso |
| `github`, `github_estudio`, `github_carrera` | Respaldo en GitHub (con la API simulada), incluido el caso de dos guardados a la vez |
| `en_demo`, `en_admin`, `en_tecnicas`, `en_resto` | Interfaz en inglés: demo, administración, pantallas de cada técnica y búsqueda de textos que quedaron en castellano |
