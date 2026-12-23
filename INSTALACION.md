# Cómo instalar LibreSense en tu institución

Esta guía explica cómo montar una copia propia de LibreSense para un laboratorio, una cátedra o una empresa. Con
esa copia los datos quedan en una cuenta de ustedes, no en la de otra persona. *(English: [INSTALL.md](INSTALL.md).)*

- **Tiempo:** alrededor de una hora la primera vez.
- **Costo:** ninguno. Se usan los planes gratuitos de GitHub y de Firebase.
- **Conocimientos:** no hace falta programar ni instalar nada en la computadora. Todo se hace desde el navegador.

> Si solo querés probar LibreSense, no hace falta instalar nada: usá la demostración en
> [anibalacatania.github.io/libresense/demo](https://anibalacatania.github.io/libresense/demo/).

## Cómo está armado

LibreSense tiene tres partes, y en esta guía se configuran las dos primeras:

1. **La app** (las pantallas) es un sitio web estático que se publica gratis en **GitHub Pages**. Vas a tener tu
   propia dirección, del tipo `https://TU-USUARIO.github.io/libresense/`.
2. **Los datos** (estudios y respuestas) se guardan en **Firebase**, un servicio de Google, dentro de un proyecto
   tuyo. Ahí también se controla quién puede ver qué, mediante las reglas de seguridad.
3. **Las apps de R (Shiny)** para análisis avanzados son opcionales. Ver el [paso 8](#8-opcional-las-apps-de-r-shiny).

## Antes de empezar: qué cuentas usar

- **Cuenta de Google:** si podés, usá una institucional (por ejemplo, la del laboratorio) en lugar de una personal.
  Así el proyecto no depende de una sola persona. Más adelante conviene sumar a una segunda persona como
  propietaria (paso 9).
- **Cuenta de GitHub:** puede ser personal o, mejor, una **organización** de GitHub del laboratorio (es gratis).
  El nombre de la cuenta forma parte de la dirección de la app.

## 1. Copiar el repositorio a tu cuenta de GitHub (fork)

1. Entrá con tu cuenta de GitHub a [github.com/anibalacatania/libresense](https://github.com/anibalacatania/libresense).
2. Tocá **Fork** (arriba a la derecha) y después **Create fork**. Si vas a usar una organización, elegila como dueña
   (*Owner*). Dejá el nombre `libresense`.

Con eso tenés una copia completa en `github.com/TU-USUARIO/libresense`.

## 2. Crear el proyecto de Firebase

1. Entrá a [console.firebase.google.com](https://console.firebase.google.com/) con la cuenta de Google elegida.
2. Tocá **Crear un proyecto** y ponele un nombre, por ejemplo `libresense-milab`. Google Analytics no hace falta:
   podés desactivarlo.
3. El proyecto arranca en el plan gratuito, **Spark**. No hace falta cambiarlo ni cargar una tarjeta.

### 2a. Activar el inicio de sesión con Google

Los administradores entran con su cuenta de Google. Los panelistas no necesitan cuenta.

1. En el menú de la izquierda: **Compilación → Authentication → Comenzar**.
2. En **Método de acceso**, elegí **Google**, activalo, elegí el correo de asistencia y tocá **Guardar**.
3. En **Configuración → Dominios autorizados**, tocá **Agregar dominio** y escribí `TU-USUARIO.github.io`, sin
   `https://` y sin `/libresense`. Si no hacés esto, el botón "Entrar con Google" va a dar error.

### 2b. Crear la base de datos

1. **Compilación → Firestore Database → Crear base de datos**.
2. **Ubicación:** elegí una cercana, por ejemplo `southamerica-east1` (San Pablo) para Sudamérica. **No se puede
   cambiar después.**
3. Elegí **modo de producción** (todo bloqueado hasta publicar las reglas del paso 3) y tocá **Crear**.

LibreSense no usa Cloud Storage: las imágenes del Sorting también se guardan en Firestore. Por eso no hace falta
activar nada más.

### 2c. Registrar la app web y copiar su configuración

1. Tocá el engranaje (arriba a la izquierda) y entrá a **Configuración del proyecto**.
2. En **Tus apps**, tocá el ícono **`</>`** (Web). Poné un apodo (por ejemplo `libresense`), **no** marques
   Firebase Hosting y tocá **Registrar app**.
3. Aparece un bloque de código con `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`. Dejá esa
   pestaña abierta: esos seis datos se usan en el paso 4.

Esta configuración no es secreta: cualquier app web de Firebase la muestra en su código. La seguridad la dan las
reglas del paso siguiente.

## 3. Publicar las reglas de seguridad

Las reglas deciden quién puede leer y escribir cada cosa: los panelistas solo pueden mandar respuestas a estudios
activos, y cada administrador ve solo sus estudios.

1. Abrí el archivo [`firestore.rules`](firestore.rules) de tu copia en GitHub y tocá el ícono de **copiar** (*Copy
   raw file*).
2. En Firebase: **Firestore Database → pestaña Reglas**. Borrá todo lo que hay, pegá el contenido y tocá **Publicar**.

El archivo también trae reglas para otra app que comparte el proyecto original (la colección `paneles`). En tu
proyecto no molestan, así que dejalas.

> **Hacé el paso 6 apenas esté publicada la app.** La primera persona que entra a la administración puede
> registrarse como administrador total. Conviene que seas vos, antes de compartir la dirección con nadie.

## 4. Conectar la app con tu proyecto: `config.json`

1. En tu copia en GitHub, abrí el archivo **`config.json`** y tocá el lápiz (**Edit this file**).
2. Reemplazá los seis valores de `"firebase"` por los de tu proyecto (paso 2c). Respetá las comillas y las comas:

```json
{
  "firebase": {
    "apiKey": "AIza...",
    "authDomain": "libresense-milab.firebaseapp.com",
    "projectId": "libresense-milab",
    "storageBucket": "libresense-milab.firebasestorage.app",
    "messagingSenderId": "1234567890",
    "appId": "1:1234567890:web:abcdef123456"
  },
  "shiny": "https://acatania.shinyapps.io/libresense/?t=perfilflash",
  "shinyNapping": "https://acatania.shinyapps.io/libresense/?t=napping",
  "shinyCata": "https://acatania.shinyapps.io/libresense/?t=cata",
  "shinySorting": "https://acatania.shinyapps.io/libresense/?t=sorting",
  "shinyRata": "https://acatania.shinyapps.io/libresense/?t=rata",
  "shinyTemporal": "https://acatania.shinyapps.io/libresense/?t=temporal"
}
```

3. Las direcciones `shiny...` dejalas como están por ahora (ver el paso 8).
4. Tocá **Commit changes**.

## 5. Publicar la app en GitHub Pages

1. En tu copia en GitHub: **Settings → Pages**.
2. En **Build and deployment**, elegí **Source: Deploy from a branch**, rama **`main`**, carpeta **`/ (root)`**, y
   tocá **Save**.
3. Esperá uno o dos minutos. La dirección aparece arriba en esa misma página:
   `https://TU-USUARIO.github.io/libresense/`.

La app ya viene compilada en el repositorio (`index.html` y la carpeta `js/`), así que no hay que generar nada.

## 6. Registrarte como primer administrador

1. Entrá a `https://TU-USUARIO.github.io/libresense/#admin`.
2. Tocá **Entrar con Google**. Si el navegador bloquea la ventana emergente, permitila para ese sitio.
3. Aparece **Primer ingreso**. Tocá **Registrarme como administrador**. Quedás como **administrador total**.
4. Para sumar a otras personas, andá a la pestaña **Administradores** y agregá su correo de Google. Elegí el rol:
   *administrador*, que ve solo sus estudios, o *administrador total*, que ve todo y maneja la lista.

## 7. Probar que todo funcione

1. En la administración, creá un estudio corto. Por ejemplo, un QDA con 2 productos, 2 atributos y 2 panelistas.
   Activalo.
2. Desde un celular, abrí `https://TU-USUARIO.github.io/libresense/` (o escaneá el QR que muestra la app), elegí el
   estudio y un número de panelista, y contestá.
3. Volvé a la administración: en **Progreso** tiene que aparecer la respuesta, y en **Análisis en vivo**, los
   resultados.

Si eso anda, la instalación está completa. El manual de uso está en [`manual/`](manual/) y dentro de la app
(enlace **Manual (PDF)**).

## 8. (Opcional) Las apps de R (Shiny)

Para algunas técnicas (perfil flash, napping, CATA, sorting, RATA, TDS y TCATA), la app ofrece un botón de **análisis completo
en R**. Ese botón abre una app de Shiny publicada en shinyapps.io, que solo acepta conexiones de los sitios que tiene
anotados. Hay dos caminos:

- **Usar las apps del autor:** escribile a anibalacatania@gmail.com con la dirección de tu sitio
  (`https://TU-USUARIO.github.io`) para que la agregue. No hay que cambiar nada en `config.json`.
- **Publicar tu propia copia:** necesitás R, RStudio y una cuenta gratuita de
  [shinyapps.io](https://www.shinyapps.io/). Todas las técnicas con análisis en R están en una sola app (`shiny/app.R`).
  1. En la carpeta `shiny/`, creá un archivo **`origenes.txt`** con la dirección de tu sitio en un renglón:
     `https://TU-USUARIO.github.io` (sin `/libresense`).
  2. Publicala desde RStudio como indica [`shiny/LEEME.md`](shiny/LEEME.md), pero con tu cuenta:
     `rsconnect::deployApp("ruta/a/shiny", appPrimaryDoc = "app.R", appName = "libresense", account = "TU-CUENTA")`.
  3. En `config.json`, cambiá las direcciones `shiny...` por las de tu app. Por ejemplo,
     `"shinyCata": "https://TU-CUENTA.shinyapps.io/libresense/?t=cata"`. Los demás valores de `t` son `perfilflash`,
     `napping`, `sorting`, `rata` y `temporal` (TDS y TCATA, clave `shinyTemporal`).

Las apps de R reciben, solo mientras están abiertas, un permiso temporal de la sesión del administrador. Con ese
permiso leen el estudio directamente de tu proyecto de Firebase. Los datos no se guardan en shinyapps.io.

## 9. Recomendaciones para una institución

- **Más de una persona con acceso:** en Firebase, sumá al menos una segunda cuenta como propietaria
  (**Configuración del proyecto → Usuarios y permisos**). En GitHub, si usás una organización, sumá a otra persona
  como *owner*.
- **Copias de respaldo:** en la administración, la pestaña **Uso → Respaldo en GitHub** conecta un repositorio
  privado de ustedes. Desde el menú ⋮ de cada estudio, **Guardar en GitHub** copia ahí el diseño, las respuestas y
  las imágenes. También conviene bajar el CSV de
  **Resultados** al cerrar cada estudio.
- **Límites del plan gratuito:** Firestore permite por día 50.000 lecturas y 20.000 escrituras, y 1 GB guardado
  en total. Un panel de 12 personas que evalúa 6 muestras escribe menos de 100 documentos, así que para un
  laboratorio sobra. Si un día se llegara al límite, las escrituras se frenan hasta el día siguiente: el plan
  Spark nunca cobra. En la administración, la pestaña **Uso** muestra cuánto se usó.
- **Etiqueta de Google:** el archivo `src/plantilla.html` (y por lo tanto `index.html`) trae una etiqueta
  `google-site-verification` del sitio original. No afecta tu copia: podés dejarla o borrarla.

## Actualizar a una versión nueva

Cuando haya mejoras en el repositorio original, en tu copia de GitHub aparece un aviso *This branch is N commits
behind*. Tocá **Sync fork → Update branch**. Pages se vuelve a publicar solo, en uno o dos minutos.

Tu `config.json` se conserva. Si GitHub avisa un conflicto (pasa solo si el original cambió ese mismo archivo),
quedate con tu versión de `config.json`. Si alguna vez cambia `firestore.rules`, la nota de la versión lo va a
decir, y hay que volver a publicar las reglas como en el paso 3.

## Si algo no anda

| Qué pasa | Qué revisar |
|---|---|
| La página se queda en "Cargando…", dice que no se pudo conectar, o muestra "No hay estudios activos" aunque hay uno activo | `config.json`: que los valores sean los de tu proyecto y que no falten comillas ni comas. |
| "Entrar con Google" da error `auth/unauthorized-domain` | Paso 2a: falta `TU-USUARIO.github.io` en **Dominios autorizados**. |
| No pasa nada al tocar "Entrar con Google" | El navegador bloqueó la ventana emergente: permitila para el sitio. |
| Error de permisos (*Missing or insufficient permissions*) | Las reglas no están publicadas o se pegaron incompletas (paso 3). |
| Después de entrar dice que no tenés permiso de administrador | Ya hay un primer administrador. Pedile que te agregue en **Administradores**. Si fue un error y no se sabe quién es: en Firestore, borrá el documento `meta/setup` y la colección `admins`, y repetí el paso 6. |
| La dirección de GitHub Pages da 404 | Esperá unos minutos después del paso 5 y revisá que la carpeta elegida sea `/ (root)` de la rama `main`. |
| El botón de análisis en R abre la app pero no carga el estudio | Paso 8: tu sitio no está en la lista de la app de Shiny. |

## Otras formas de publicar

GitHub Pages es lo más simple, pero sirve cualquier servidor web que entregue archivos estáticos: el servidor de
la institución, Firebase Hosting, Netlify, etc. Hay que subir `index.html`, `config.json` y la carpeta `js/`. Las
carpetas `manual/`, `web/` y `demo/` son opcionales. Después, agregá ese dominio en **Dominios autorizados** (paso
2a) y, si usás las apps de R propias, en `origenes.txt` (paso 8).

Para modificar el código y volver a generar la app hace falta Node.js. Las instrucciones están en la sección
*Building* del [README](README.md#building).

## Contacto

Si se instala LibreSense en una institución nueva, me interesa saberlo, y también si aparece una dificultad: escribime a
anibalacatania@gmail.com. Saber dónde se usa ayuda a seguir mejorándolo.
