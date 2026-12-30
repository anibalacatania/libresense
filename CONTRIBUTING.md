# Cómo colaborar con LibreSense

*English below.*

Gracias por querer sumarte. LibreSense es software libre (GPL-3.0) y cualquier ayuda sirve: reportar un error, proponer
una técnica, mejorar una traducción, corregir el manual o escribir código.

## Reportar un error o proponer algo

Abrí un *issue* en <https://github.com/anibalacatania/libresense/issues> con la plantilla que corresponda. Para un error,
contá qué hiciste, qué esperabas y qué pasó, con qué técnica, en qué dispositivo y navegador, y si podés una captura.
**No subas datos personales de panelistas** ni el contenido de `config.json` de tu instalación.

Si preferís escribir, el correo es anibalacatania@gmail.com.

## Preparar el entorno

Hace falta Node.js 20 o más. Para la app de R, R 4.3 o más.

```bash
git clone https://github.com/anibalacatania/libresense.git
cd libresense
npm install
npx playwright install chromium
npm run build:prueba      # versión con una base de datos falsa en el navegador, para probar sin Firebase
npm run build:demo        # modo demostración en demo/ (abrir demo/index.html con un servidor local)
```

Para ver la app mientras trabajás, serví la carpeta del repositorio con cualquier servidor estático (por ejemplo
`python3 -m http.server 8000`) y abrí <http://localhost:8000/demo/>.
La versión `--prueba` y la demo usan `src/datos-falso.js`, que imita a Firestore y aplica las mismas reglas de acceso,
así que no hace falta un proyecto de Firebase para desarrollar.

## Cómo está organizado el código

Todo el código está en `src/`; `index.html`, `js/` y `demo/` se generan con `src/build.mjs` (no se editan a mano).

| Dónde | Qué hay |
|---|---|
| `src/app.jsx` | Punto de entrada: elige entre la app del panelista y la de administración. |
| `src/ui/comun.jsx` | Piezas comunes: almacenamiento local, íconos, campos, mensajes, formatos, CSV y descargas. |
| `src/ui/panelista.jsx` | App del panelista: estudio, número o nombre, sesiones y evaluación muestra por muestra. |
| `src/ui/admin.jsx` | App del administrador: rutas, lista de estudios, carpetas, uso, editar y duplicar. |
| `src/ui/armado.jsx` | Armado de estudios: elegir técnica y formulario general (QDA, RATA, CATA, JAR, TDS…). |
| `src/ui/estudio.jsx` | Un estudio: pestañas, progreso y planilla de servicio. |
| `src/ui/analisis.jsx` | Análisis en vivo de QDA y RATA y resultados del cuestionario del consumidor. |
| `src/ui/respaldo.jsx` | Pestaña Resultados, respaldo en GitHub y descarga de todos los estudios en un ZIP. |
| `src/ui/configuracion.jsx` | Configuración de un estudio: código de acceso, compartir, QR, cuestionario. |
| `src/ui/<técnica>.jsx` | Una técnica completa (pantalla del panelista, armado y análisis): `cata`, `flash`, `napping`, `sorting`, `ranking`, `triangular`, `diferencia`, `concurso`, `jar`, `temporal`, `ti`, `formulario`, `evaluacion` (QDA y RATA). |
| `src/ui/fichero.jsx`, `consentimiento.jsx`, `informe.jsx`, `marco.jsx` | Fichero e historial de panelistas, consentimiento informado, informe automático y marco común de las pantallas. |
| `src/*.js` | Cálculos sin interfaz, uno por tema: `diseno.js` (Williams y códigos), `analisis.js` (ANOVA, PCA, AFM), `cata.js`, `jar.js`, `temporal.js`, `ti.js`, `ranking.js`, `sorting.js`, `triangular.js`, `diferencia.js`, `concurso.js`, `desempeno.js`, `historial.js`… |
| `src/datos.js` / `src/datos-falso.js` | Acceso a Firestore / imitación en memoria con las mismas reglas. Las dos tienen que exponer las mismas funciones. |
| `src/i18n.js`, `src/en.js` | Idiomas: los textos se escriben en castellano dentro de `tx('…')` y `en.js` tiene su traducción. |
| `firestore.rules` | Reglas de seguridad: toda la seguridad de la app está acá. |
| `shiny/` | App de R/Shiny para el análisis completo (ver `shiny/LEEME.md`). |
| `pruebas/` | Pruebas de punta a punta con Playwright; `pruebas/shiny/` prueba la app de R. |
| `manual/fuente/` | Fuente del manual en PDF (`node manual/fuente/generar_pdf.js`). |
| `validacion/` | Comparación de los cálculos con R. |

Las funciones de cálculo (`src/*.js`) no dependen de React: se pueden probar con Node directamente. Si agregás un
análisis, ponelo ahí y dejá la pantalla en `src/ui/`.

## Convenciones

- **Idioma del código:** nombres de variables y comentarios en castellano, como el resto del proyecto.
- **Textos de la interfaz:** siempre dentro de `tx('…')`, en castellano, y con su traducción en `src/en.js`.
  La prueba `en_admin` falla si queda un texto sin traducir en la interfaz en inglés.
- **Estilos:** clases de Tailwind directamente en el JSX; el CSS se genera solo con las clases que se usan.
- **Datos nuevos en Firestore:** si un campo nuevo lo escribe el panelista o cambia quién puede leer qué, hay que
  actualizar `firestore.rules` y `src/datos-falso.js` (que imita las reglas) y avisarlo en el pedido de cambios,
  porque cada instalación tiene que volver a publicar las reglas.
- **Cálculos:** si es un método publicado, citá la fuente en un comentario y, si existe en R, comparalo (ver `validacion/`).

## Pruebas

```bash
npm test                         # arma la versión de prueba y la demo y corre todas las pruebas (~12 min)
node pruebas/correr.mjs cata jar # solo algunas (con --sin-generar si ya armaste la versión de prueba)
```

Cada prueba maneja la app en un navegador sin ventana como lo haría una persona y falla si hay un error de JavaScript en
la página. Si agregás algo visible, sumá o ampliá una prueba en `pruebas/` (las de `pruebas/permisos.js` o
`pruebas/consentimiento.js` son buenos modelos). Para la app de R: `node pruebas/shiny/probar.js` (y con `IDIOMA=en`).
GitHub Actions corre todo en cada cambio.

## Pedidos de cambios (*pull requests*)

1. Hacé un *fork* y una rama con un nombre descriptivo.
2. Cambios chicos y enfocados: un tema por pedido.
3. Corré las pruebas que tocan lo que cambiaste (o todas).
4. En la descripción contá qué cambia para el usuario, cómo lo probaste y si hay que volver a publicar las reglas.
5. Si agregás una técnica o una función visible, sumá su sección en el manual (`manual/fuente/`).

Al enviar un aporte aceptás que se publique bajo la licencia del proyecto (GPL-3.0 o posterior).

## Trato entre personas

Esperamos un trato respetuoso y amable, en castellano o en inglés. No se toleran el acoso, los insultos ni la
discriminación. Para cualquier problema de convivencia, escribí a anibalacatania@gmail.com.

---

# Contributing to LibreSense

Thank you for your interest. LibreSense is free software (GPL-3.0) and every kind of help is welcome: bug reports,
new techniques, translations, documentation or code.

- **Report a bug or suggest a feature:** open an issue at <https://github.com/anibalacatania/libresense/issues> using the
  templates. For bugs, describe what you did, what you expected, what happened, the technique, device and browser.
  Do not upload panelists' personal data or your `config.json`. You can also write to anibalacatania@gmail.com.
- **Set up:** Node.js 20+, then `npm install`, `npx playwright install chromium` and `npm run build:demo`. The test and demo
  builds use `src/datos-falso.js`, an in-memory imitation of Firestore that applies the same access rules, so no Firebase
  project is needed for development.
- **Code layout:** see the table above. `src/app.jsx` is the entry point; screens live in `src/ui/` (one file per
  technique plus shared pieces); calculations without UI live in `src/*.js` and can be tested with Node directly.
- **Conventions:** identifiers and comments are in Spanish; every UI string goes inside `tx('…')` in Spanish, with its
  English translation in `src/en.js`; styles are Tailwind classes in the JSX. Changes to what panelists write or who
  can read what require updating `firestore.rules` and `src/datos-falso.js`, and must be flagged in the pull request.
- **Tests:** `npm test` runs all end-to-end tests (~12 min); `node pruebas/correr.mjs <names>` runs some. Add or extend a
  test for anything visible. The R app is tested with `node pruebas/shiny/probar.js` (also with `IDIOMA=en`).
- **Pull requests:** small and focused; explain what changes for users, how you tested it and whether the rules must be
  republished; update the manual for visible features. Contributions are published under GPL-3.0-or-later.
- **Conduct:** be respectful and kind. Harassment, insults and discrimination are not tolerated. Report problems to
  anibalacatania@gmail.com.
