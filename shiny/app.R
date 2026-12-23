# =====================================================================================
# LibreSense · análisis completo en R (una sola app para todas las técnicas)
#
# Reúne en una sola app de Shiny las apps de cada técnica (carpetas perfilflash, napping, cata, sorting, rata y temporal).
# La técnica se elige con la dirección: ?t=cata, ?t=rata, ?t=temporal (TDS y TCATA), etc. La administración de LibreSense la abre así
# (direcciones en config.json) y le pasa la sesión del administrador igual que a las apps sueltas.
# Sin ?t= muestra una portada para elegir la técnica y trabajar subiendo el CSV de la app.
#
# Cada técnica se carga una sola vez, la primera vez que se pide, en su propio entorno: así las funciones
# con el mismo nombre en distintas técnicas no se pisan, y la app arranca rápido.
# Cada carpeta sigue funcionando también como app suelta (shiny::runApp("shiny/cata")).
#
# Publicar (desde RStudio): rsconnect::deployApp("shiny", appPrimaryDoc = "app.R", appName = "libresense", account = "...")
# Otros sitios donde está publicada LibreSense: archivo origenes.txt en esta carpeta (ver INSTALACION.md, paso 8).
# =====================================================================================
library(shiny)
library(bslib)

TECNICAS <- c(
  perfilflash = "Perfil flash",
  napping = "Napping (mapeo proyectivo)",
  cata = "CATA con aceptabilidad",
  sorting = "Sorting (agrupamiento libre)",
  rata = "RATA",
  temporal = "TDS y TCATA"
)
TECNICAS_EN <- c(perfilflash = "Flash profile", napping = "Napping (projective mapping)", cata = "CATA with liking",
                 sorting = "Free sorting", rata = "RATA", temporal = "TDS and TCATA")
DESCRIPCION <- c(
  perfilflash = "Análisis factorial múltiple, consenso entre panelistas, elipses de confianza y nube de palabras.",
  napping = "Análisis factorial múltiple de los mapas, palabras de cada grupo, elipses y DISTATIS.",
  cata = "Q de Cochran, McNemar, análisis de correspondencias, penalidades y segmentación de consumidores.",
  sorting = "Matriz de co-ocurrencia, escalamiento multidimensional, conglomerados y palabras.",
  rata = "ANOVA de modelo mixto con Tukey, ACP con elipses, desempeño del panel y mapa de preferencias.",
  temporal = "Curvas con bandas de confianza, band plot, comparaciones entre productos, parámetros y trayectorias (paquete tempR)."
)
DESCRIPCION_EN <- c(
  perfilflash = "Multiple factor analysis, panel consensus, confidence ellipses and word cloud.",
  napping = "Multiple factor analysis of the maps, words of each group, ellipses and DISTATIS.",
  cata = "Cochran's Q, McNemar, correspondence analysis, penalty analysis and consumer segmentation.",
  sorting = "Co-occurrence matrix, multidimensional scaling, clustering and words.",
  rata = "Mixed-model ANOVA with Tukey, PCA with ellipses, panel performance and preference mapping.",
  temporal = "Curves with confidence bands, band plot, product comparisons, parameters and trajectories (tempR package)."
)

BASE <- normalizePath(".")
ORIGENES_TXT <- file.path(BASE, "origenes.txt")
for (t in names(TECNICAS)) addResourcePath(paste0("www-", t), file.path(BASE, t, "www"))

# Carga (una vez) la app de una técnica en su propio entorno y devuelve ese entorno (tiene ui y server)
apps <- new.env()
cargar <- function(t) {
  if (is.null(apps[[t]])) {
    e <- new.env(parent = globalenv())
    e$PF_WWW <- paste0("www-", t, "/")
    e$PF_ORIGENES_TXT <- ORIGENES_TXT
    sys.source(file.path(BASE, t, "app.R"), envir = e, chdir = TRUE, keep.source = FALSE)
    apps[[t]] <- e
  }
  apps[[t]]
}
tecnica_pedida <- function(query) {
  t <- parseQueryString(query)$t
  if (length(t) == 1 && t %in% names(TECNICAS)) t else NULL
}

idioma_url <- function(query) { l <- parseQueryString(query %||% "")$lang; if (length(l) == 1 && l %in% c("es", "en")) l else "es" }
`%||%` <- function(a, b) if (is.null(a)) b else a

portada <- function(l = "es") {
  en <- l == "en"
  tit <- if (en) TECNICAS_EN else TECNICAS; des <- if (en) DESCRIPCION_EN else DESCRIPCION
  otro <- if (en) "es" else "en"
  page_fillable(
    title = if (en) "LibreSense · full analysis in R" else "LibreSense · análisis completo en R",
    theme = bs_theme(version = 5, primary = "#7c3aed", base_font = font_collection("Inter", "system-ui", "sans-serif")),
    padding = "2rem", fillable_mobile = FALSE,
    div(class = "container", style = "max-width: 900px",
      div(class = "d-flex justify-content-between align-items-start",
        h2(if (en) "LibreSense · full analysis in R" else "LibreSense · análisis completo en R"),
        tags$a(class = "btn btn-sm btn-outline-secondary", href = paste0("?lang=", otro), if (en) "Español" else "English")),
      p(class = "text-muted",
        if (en) "The easiest way is to open the analysis from the LibreSense administration, with the "
        else "Lo más cómodo es abrir el análisis desde la administración de LibreSense, con el botón ",
        tags$b(if (en) "Full analysis in R" else "Análisis completo en R"),
        if (en) " button of each study: it reads the data directly. You can also choose the technique here and upload the CSV downloaded from the app (Results tab)."
        else " de cada estudio: toma los datos directamente. También podés elegir la técnica acá y subir el CSV que descarga la app (pestaña Resultados)."),
      layout_column_wrap(width = 1 / 2,
        !!!lapply(names(tit), function(t) card(
          card_header(tags$b(tit[[t]])),
          card_body(p(class = "small mb-2", des[[t]]),
                    tags$a(class = "btn btn-primary btn-sm", href = paste0("?t=", t, if (en) "&lang=en" else ""), if (en) "Open" else "Abrir"))
        ))
      ),
      p(class = "small text-muted mt-3", "LibreSense: ",
        tags$a(href = "https://anibalacatania.github.io/libresense/", target = "_blank", "anibalacatania.github.io/libresense"))
    )
  )
}

ui <- function(req) {
  t <- tecnica_pedida(req$QUERY_STRING)
  if (is.null(t)) return(portada(idioma_url(req$QUERY_STRING)))
  u <- cargar(t)$ui
  if (is.function(u)) u(req) else u
}

server <- function(input, output, session) {
  t <- tecnica_pedida(isolate(session$clientData$url_search))
  if (!is.null(t)) cargar(t)$server(input, output, session)
}

shinyApp(ui, server)
