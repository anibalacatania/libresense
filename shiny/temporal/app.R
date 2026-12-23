# =====================================================================================
# TDS y TCATA · Análisis completo
# App Shiny que acompaña a la app "LibreSense" (https://anibalacatania.github.io/libresense/).
# Se abre desde la administración de un estudio TDS o TCATA ("Análisis completo en R"),
# o se usa sola subiendo el CSV de intervalos que descarga la app.
#
# Métodos (paquete tempR, Castura): Pineau et al. (2009) para TDS; Castura, Antúnez, Giménez y Ares (2016)
# para TCATA; Galmarini et al. (2017) para los band plots; Meyners y Castura (2018).
# =====================================================================================
# Carpeta de esta app: funciona igual sola o cargada por la app integrada (shiny/app.R)
DIR_APP <- normalizePath(".")
library(shiny)
library(bslib)
library(ggplot2)
library(DT)
library(httr2)
requireNamespace("jsonlite")   # (sin library(): su validate() taparía al de shiny)
library(writexl)
library(ggrepel)
library(rmarkdown)
library(htmltools)
library(tempR)

for (f in list.files("R", pattern = "\\.R$", full.names = TRUE)) source(f, local = TRUE, encoding = "UTF-8")

origenes_extra <- strsplit(Sys.getenv("PF_ORIGENES_EXTRA", ""), ",")[[1]]
# Otros sitios donde está publicada LibreSense (además de anibalacatania.github.io): variable PF_ORIGENES_EXTRA
# (separados por comas) o el archivo origenes.txt al lado de app.R, uno por renglón, p. ej. https://milab.github.io
f_origenes <- get0("PF_ORIGENES_TXT", ifnotfound = "origenes.txt")
if (file.exists(f_origenes)) origenes_extra <- c(origenes_extra, trimws(readLines(f_origenes, warn = FALSE)))
origenes_extra <- unique(sub("/+$", "", origenes_extra[nzchar(origenes_extra) & !startsWith(origenes_extra, "#")]))
tema_app <- bs_theme(version = 5, primary = "#0d9488", secondary = "#7c3aed", base_font = font_collection("Inter", "system-ui", "sans-serif"))
ayuda <- function(...) tags$p(class = "text-muted small mb-2", ...)
tarjeta <- function(titulo, ..., descargar = NULL) card(full_screen = TRUE,
  card_header(class = "d-flex justify-content-between align-items-center", titulo, descargar), card_body(...))
bajar <- function(id) downloadButton(id, "PNG", class = "btn-sm btn-outline-secondary")
tabla <- function(x, n = 25, ...) datatable(tr_tabla(x), rownames = FALSE, options = list(pageLength = n, dom = if (nrow(x) > n) "tp" else "t", scrollX = TRUE), ...)
nombre_modo <- function(m) if (identical(m, "tds")) "TDS" else "TCATA"

ui_de <- function() page_navbar(
  title = tags$b("TDS · TCATA"), window_title = "TDS y TCATA · análisis completo", id = "nav", theme = tema_app, fillable = FALSE,
  header = tagList(
    tags$script(HTML(sprintf("window.PF_ORIGENES_EXTRA = %s;", jsonlite::toJSON(origenes_extra)))),
    tags$script(src = paste0(get0("PF_WWW", ifnotfound = ""), "conexion.js")),
    tags$style(HTML(".shiny-output-error-validation{color:#6b7280;font-size:1rem;padding:1rem}"))),
  sidebar = sidebar(width = 290,
    uiOutput("estado"),
    uiOutput("selector_sesiones"),
    radioButtons("tiempo", "Tiempo", c("Estandarizado (0 a 1)" = "estd", "En segundos" = "seg"), "estd"),
    checkboxInput("suave", "Suavizar las curvas (spline, como tempR)", TRUE),
    selectInput("alfa", "Nivel de significación", c("0,05" = "0.05", "0,10" = "0.10", "0,01" = "0.01")),
    uiOutput("u_ref"),
    hr(),
    fileInput("archivo", "…o subí el CSV de la app", accept = c(".csv", ".txt"), buttonLabel = "Elegir", placeholder = "Intervalos (CSV)"),
    radioButtons("modo_archivo", "Técnica del archivo", c("Detectar" = "auto", "TDS" = "tds", "TCATA" = "tcata"), inline = TRUE),
    ayuda("En la app: Resultados → Intervalos → “Descargar”.")),

  nav_panel("Datos", icon = icon("table"),
    uiOutput("cajas"),
    layout_columns(col_widths = c(7, 5),
      tarjeta("Evaluaciones por producto", DTOutput("t_prod")),
      tarjeta("Controles", uiOutput("controles")))),

  nav_panel("Curvas", icon = icon("chart-line"),
    layout_columns(col_widths = c(9, 3),
      tarjeta("Curvas por producto", uiOutput("u_curvas"), descargar = bajar("d_curvas")),
      tarjeta("Opciones",
        checkboxGroupInput("prod_curvas", "Productos", NULL),
        checkboxGroupInput("atr_curvas", "Atributos", NULL),
        checkboxInput("bandas", "Bandas de confianza (bootstrap)", FALSE),
        ayuda("Intervalos de confianza del 95% (o del nivel elegido) remuestreando las evaluaciones (tempR::bootstrap.band, 199 réplicas)."),
        uiOutput("u_lectura_curvas")))),

  nav_panel("Bandas", icon = icon("bars-staggered"),
    tarjeta("Secuencia en el tiempo", uiOutput("u_bandas"), descargar = bajar("d_bandas")),
    uiOutput("u_bandas_ayuda")),

  nav_panel("Comparaciones", icon = icon("code-compare"),
    tarjeta("Resumen de todos los pares", ayuda("Para cada par de productos y cada atributo: % del tiempo con diferencia significativa, y en qué dirección (↑: más en el primero; ↓: más en el segundo)."),
      DTOutput("t_pares")),
    layout_columns(col_widths = c(9, 3),
      tarjeta("Diferencia entre dos productos", uiOutput("u_par"), descargar = bajar("d_par")),
      tarjeta("Productos", selectInput("p1", "Producto", NULL), selectInput("p2", "contra", NULL), uiOutput("u_lectura_par")))),

  nav_panel("Parámetros", icon = icon("stopwatch"),
    layout_columns(col_widths = c(6, 6),
      tarjeta("Duración por atributo", plotOutput("p_param", height = "520px"), descargar = bajar("d_param")),
      tarjeta("Cómo leerlo",
        p("Para cada evaluación y atributo: si apareció, cuánto duró (en % del tiempo de la evaluación) y cuándo apareció por primera vez."),
        p(tags$b("ANOVA"), " (producto + panelista) sobre el % del tiempo; con diferencias, letras de Tukey (letras distintas: difieren, p < 0,05)."),
        p("Es el resumen clásico que acompaña a las curvas (Pineau et al., 2009): pierde el orden temporal, pero permite comparar con pruebas habituales."))),
    tarjeta("Tabla por producto", DTOutput("t_param"))),

  nav_panel("Trayectorias", icon = icon("route"),
    layout_columns(col_widths = c(8, 4),
      tarjeta("Mapa de trayectorias", plotOutput("p_tray", height = "620px"), descargar = bajar("d_tray")),
      tarjeta("Cómo leerlo",
        p("Un análisis de componentes principales sobre las curvas de todos los productos: cada punto es un producto en un instante, y la línea une los instantes en orden."),
        p("Muestra cómo evoluciona la percepción de cada producto y cuándo se parecen o se separan. Los atributos (grises) indican hacia dónde lleva cada dirección del mapa."),
        p("Es la idea de ", tags$code("tempR::plot_pca.trajectories"), " (Castura et al., 2016)."),
        sliderInput("paso", "Puntos de la trayectoria (cada cuántos instantes)", 1, 20, 5)))),

  nav_panel("Panelistas", icon = icon("users"),
    tarjeta("Uso del método y acuerdo con el panel", DTOutput("t_pan"),
      ayuda("Acuerdo con el panel: correlación entre las curvas del panelista y las del resto del panel, en los mismos productos (promedio entre productos). Valores bajos señalan a quien percibe distinto o no usó bien el método."))),

  nav_panel("Descargas", icon = icon("download"),
    layout_columns(col_widths = c(6, 6),
      tarjeta("Tablas", p("Excel con las curvas, los límites de significación, las diferencias entre productos, los parámetros y los datos."),
        downloadButton("d_excel", "Descargar Excel", class = "btn-primary"), br(), br(), downloadButton("d_csv", "Intervalos (CSV, para R)")),
      tarjeta("Informe", p("Informe con los gráficos y tablas, con las opciones elegidas en el panel izquierdo."),
        radioButtons("formato", NULL, c("Word (.docx)" = "word", "Página web (.html)" = "html"), inline = TRUE),
        downloadButton("d_informe", "Generar informe", class = "btn-primary"))),
    tarjeta("Código R equivalente (paquete tempR)", verbatimTextOutput("codigo_r"))),

  nav_panel("Ayuda", icon = icon("circle-question"), card(card_body(includeHTML(ayuda_html())))),
  nav_spacer(), nav_item(selector_idioma())
)

# una interfaz por idioma (?lang=es|en), armada la primera vez que se pide y traducida entera con el diccionario
ayuda_html <- function() { f <- file.path(DIR_APP, if (idioma() == "en") "ayuda_en.html" else "ayuda.html"); if (file.exists(f)) f else file.path(DIR_APP, "ayuda.html") }
.ui_cache <- list()
ui <- function(req) {
  l <- idioma_de_url(req$QUERY_STRING)
  if (is.null(.ui_cache[[l]])) .ui_cache[[l]] <<- con_idioma(l, traducir_tags(ui_de()))
  .ui_cache[[l]]
}

# salidas en el idioma de la sesión: interfaces, gráficos, tablas y mensajes de validación
renderUI <- function(expr, env = parent.frame(), quoted = FALSE, ...) { force(env); if (!quoted) expr <- substitute(expr)
  shiny::renderUI(traducir_tags(eval(expr, env)), ...) }
renderPlot <- function(expr, ..., env = parent.frame(), quoted = FALSE) { force(env); if (!quoted) expr <- substitute(expr)
  shiny::renderPlot({ x <- eval(expr, env); if (inherits(x, "ggplot")) trg(x) else x }, ...) }
renderTable <- function(expr, ..., env = parent.frame(), quoted = FALSE) { force(env); if (!quoted) expr <- substitute(expr)
  shiny::renderTable(tr_tabla(eval(expr, env)), ...) }
need <- function(expr, message = paste(label, "must be provided"), label) shiny::need(expr, if (is.character(message)) tr(message) else message)
datatable <- function(data, ...) DT::datatable(tr_tabla(data), ...)

server <- function(input, output, session) {
  session$userData$idioma <- idioma_de_url(isolate(session$clientData$url_search))
  datos <- reactiveVal(NULL); fb <- reactiveVal(NULL); mensaje <- reactiveVal(NULL)

  al_cargar <- function(r, nombre, fuente) {
    datos(list(D = r$datos, modo = r$modo, atributos = r$atributos, duracion = r$duracion, nombre = nombre, fuente = fuente))
    updateRadioButtons(session, "tiempo", selected = if (r$modo == "tds") "estd" else "seg")
    mensaje(NULL)
  }
  cargar_firebase <- function(x) {
    mensaje("Leyendo los datos del estudio…")
    r <- tryCatch(fs_leer_estudio(x$proyecto, x$eid, x$token), error = function(e) e)
    if (inherits(r, "error")) { mensaje(paste(tr("No se pudieron leer los datos:"), tr(conditionMessage(r)))); return() }
    al_cargar(r, r$estudio$nombre %||% "Estudio", paste(nombre_modo(r$modo), "·", tr("Firebase (en vivo)")))
  }
  observeEvent(input$fb, { x <- input$fb; viejo <- fb(); fb(x); if (is.null(viejo) || !identical(viejo$eid, x$eid) || is.null(datos())) cargar_firebase(x) })
  observeEvent(input$actualizar, { req(fb()); cargar_firebase(fb()) })
  leer_csv <- function() {
    req(input$archivo)
    r <- tryCatch(leer_archivo(input$archivo$datapath, input$modo_archivo), error = function(e) e)
    if (inherits(r, "error")) { mensaje(paste(tr("No se pudo leer el archivo:"), tr(conditionMessage(r)))); return() }
    fb(NULL); al_cargar(r, tools::file_path_sans_ext(input$archivo$name), paste(nombre_modo(r$modo), "·", tr("Archivo")))
  }
  observeEvent(input$archivo, leer_csv())
  observeEvent(input$modo_archivo, if (!is.null(input$archivo) && is.null(fb())) leer_csv(), ignoreInit = TRUE)

  output$estado <- renderUI({
    d <- datos(); m <- mensaje()
    tagList(if (!is.null(m)) div(class = "alert alert-info small", m),
      if (is.null(d)) div(class = "small text-muted", if (isTRUE(input$hay_abridor)) "Esperando la sesión de la app…"
        else "Abrí este análisis desde la app (estudio TDS o TCATA → “Análisis completo en R”) o subí el CSV abajo.")
      else div(h5(class = "mb-0", d$nombre), div(class = "small text-muted mb-2", d$fuente),
        if (!is.null(fb())) actionButton("actualizar", "Actualizar datos", icon = icon("rotate"), class = "btn-sm btn-outline-primary mb-2")))
  })
  output$selector_sesiones <- renderUI({ d <- datos(); req(d); s <- orden_nat(d$D$ev$Sesion); if (length(s) < 2) return(NULL)
    checkboxGroupInput("sesiones", "Sesiones", s, selected = s, inline = TRUE) })
  output$u_ref <- renderUI({ d <- datos(); req(d, d$modo == "tcata")
    radioButtons("ref", "Referencia de cada producto (TCATA)", c("Promedio de los demás productos" = "otros", "Promedio de todos (Castura et al., 2016)" = "todos"), "otros") })

  alfa <- reactive(as.numeric(input$alfa))
  A <- reactive({
    d <- datos(); validate(need(d, "Todavía no hay datos: abrí el análisis desde la app o subí el CSV."))
    r <- tryCatch(armar(d$D, d$modo, d$atributos, input$sesiones, input$tiempo == "estd", 101, d$duracion), error = function(e) e)
    validate(need(!inherits(r, "error"), if (inherits(r, "error")) conditionMessage(r) else "")); r
  })
  P <- reactive(proporciones(A(), isTRUE(input$suave)))
  niv <- reactive({ req(A()$modo == "tds"); n <- niveles_tds(A(), alfa()); attr(n, "alfa") <- num_txt(alfa()); n })
  vs <- reactive({ req(A()$modo == "tcata"); validate(need(length(A()$productos) >= 2, "Hacen falta al menos 2 productos para comparar.")); tcata_vs_ref(A(), input$ref %||% "otros", alfa()) })
  observe({ a <- A()
    updateCheckboxGroupInput(session, "prod_curvas", choices = a$productos, selected = a$productos)
    updateCheckboxGroupInput(session, "atr_curvas", choices = a$atributos, selected = a$atributos)
    updateSelectInput(session, "p1", choices = a$productos, selected = a$productos[1])
    updateSelectInput(session, "p2", choices = a$productos, selected = a$productos[min(2, length(a$productos))]) })

  # ---------------- Datos
  output$cajas <- renderUI({ a <- A()
    layout_columns(fill = FALSE,
      value_box("Panelistas", length(a$panelistas), p(tr("{0} evaluaciones", nrow(a$ev))), showcase = icon("users"), theme = "primary"),
      value_box("Productos", length(a$productos), showcase = icon("wine-glass"), theme = "secondary"),
      value_box("Atributos", length(a$atributos), p(tr("{0} usados", length(unique(a$iv$Atributo)))), showcase = icon("list-check"), theme = "info"),
      value_box(nombre_modo(a$modo), sprintf("%.0f s", mean(a$ev$Dur)), p("duración media de una evaluación"), showcase = icon("stopwatch"), theme = "light")) })
  output$t_prod <- renderDT({ a <- A()
    tabla(do.call(rbind, lapply(a$productos, function(p) { f <- filas_de(a, p); ids <- a$ev$Id[f]
      data.frame(Producto = p, Evaluaciones = length(f), Panelistas = length(unique(a$ev$Valuador[f])),
        `Duración media (s)` = round(mean(a$ev$Dur[f]), 1), `Primer toque medio (s)` = round(mean(a$ev$T0[f], na.rm = TRUE), 1),
        `Períodos por evaluación` = round(sum(a$iv$Id %in% ids) / length(f), 1), check.names = FALSE) }))) })
  output$controles <- renderUI({ a <- A(); ids <- unique(a$iv$Id)
    sin <- sum(!a$ev$Id %in% ids); nmin <- min(a$n)
    tagList(
      if (nmin < 20) div(class = "alert alert-warning small", sprintf(tr("Hay productos con %d evaluaciones. Con pocas evaluaciones el límite de significación es alto y las curvas son poco estables: se suelen usar al menos 20–30 por producto (panelistas × repeticiones)."), nmin)),
      if (sin) div(class = "alert alert-warning small", sin, " evaluaciones sin ningún toque (no aportan a las curvas)."),
      if (length(setdiff(a$atributos, unique(a$iv$Atributo)))) div(class = "small text-muted mb-2", "Nunca usados: ", paste(setdiff(a$atributos, unique(a$iv$Atributo)), collapse = ", ")),
      if (a$modo == "tds") div(class = "small mb-2", sprintf(tr("Nivel de azar: 1/%d = %.2f. Límite de significación (α = %s): entre %.2f y %.2f según el producto."),
        length(a$atributos), niv()$azar, num_txt(alfa()), min(niv()$signif), max(niv()$signif))),
      div(class = "small text-muted", if (a$estd) tr("Tiempo estandarizado: cada evaluación va de su primer toque (0) a su final (1).") else sprintf(tr("Tiempo en segundos, de 0 a %.0f s."), a$fin))) })

  # ---------------- Curvas
  bandas_ok <- reactive(isTRUE(input$bandas))
  Cl <- reactive(withProgress(message = tr(if (bandas_ok()) "Calculando bandas de confianza…" else "Calculando curvas…"),
    curvas_largo(A(), P(), bandas_ok(), 199, alfa(), isTRUE(input$suave))))
  g_cu <- reactive({ a <- A(); pr <- intersect(a$productos, input$prod_curvas %||% a$productos); at <- intersect(a$atributos, input$atr_curvas %||% a$atributos)
    validate(need(length(pr) && length(at), "Elegí al menos un producto y un atributo."))
    g_curvas(a, Cl(), if (a$modo == "tds") niv() else NULL, if (a$modo == "tcata" && length(a$productos) > 1) vs() else NULL, pr, at, suave = isTRUE(input$suave)) })
  alto_curvas <- reactive({ k <- length(intersect(A()$productos, input$prod_curvas %||% A()$productos)); 160 + 300 * ceiling(max(1, k) / 2) })
  output$u_curvas <- renderUI(plotOutput("p_curvas", height = paste0(alto_curvas(), "px")))
  output$p_curvas <- renderPlot(g_cu(), res = 100)
  output$u_lectura_curvas <- renderUI(if (A()$modo == "tds")
    ayuda("TDS: proporción de evaluaciones en que cada atributo es la sensación dominante. Por encima de la línea rayada, la dominancia es significativamente mayor que el azar (Pineau et al., 2009).")
    else ayuda("TCATA: proporción de evaluaciones en que cada atributo está marcado. El trazo grueso marca dónde el producto difiere de la referencia elegida a la izquierda (Castura et al., 2016)."))

  # ---------------- Bandas
  B <- reactive({ req(A()$modo == "tds"); bandas_tds(A(), P(), niv()) })
  g_ba <- reactive(if (A()$modo == "tds") g_bandas(A(), B()) else g_bandas(A(), vs = vs()))
  output$u_bandas <- renderUI({ a <- A(); h <- if (a$modo == "tds") 120 + 70 * length(a$productos) else 160 + (60 + 22 * length(a$atributos)) * ceiling(length(a$productos) / 2)
    plotOutput("p_bandas", height = paste0(h, "px")) })
  output$p_bandas <- renderPlot(g_ba(), res = 100)
  output$u_bandas_ayuda <- renderUI(if (A()$modo == "tds")
    tarjeta("Cómo leerlo", p("El ", tags$b("band plot"), " (Galmarini et al., 2017) resume las curvas en una banda por producto: en cada instante se pinta el atributo cuya dominancia supera el límite de significación. Muestra de un vistazo la secuencia de sensaciones de cada producto y cuándo cambia."),
      p("Si en un instante ningún atributo es significativamente dominante, queda en blanco. Usa las curvas suavizadas si está marcada la opción a la izquierda."))
    else tarjeta("Cómo leerlo", p("Para cada producto, los momentos en que cada atributo se marca significativamente más (verde) o menos (rojo) que en la referencia elegida a la izquierda (Fisher exacto en cada instante, como ", tags$code("tempR::get.decluttered"), ")."),
      p("Resume dónde está lo característico de cada producto a lo largo del tiempo.")))

  # ---------------- Comparaciones
  rp <- reactive({ validate(need(length(A()$productos) >= 2, "Hacen falta al menos 2 productos.")); resumen_pares(A(), alfa()) })
  output$t_pares <- renderDT(tabla(rp(), 30))
  cp <- reactive({ validate(need(input$p1 %in% A()$productos && input$p2 %in% A()$productos && input$p1 != input$p2, "Elegí dos productos distintos."))
    comparar_par(A(), input$p1, input$p2, alfa()) })
  g_pa <- reactive(g_par(A(), cp(), input$p1, input$p2))
  output$u_par <- renderUI(plotOutput("p_par", height = paste0(140 + 230 * ceiling(length(A()$atributos) / 2), "px")))
  output$p_par <- renderPlot(g_pa(), res = 100)
  output$u_lectura_par <- renderUI(if (A()$modo == "tds")
    ayuda("TDS: diferencia de tasas de dominancia; es significativa cuando supera la diferencia mínima (banda gris; prueba de dos proporciones, Pineau et al., 2009, ec. 2, bilateral; tempR::get.significance.diff).")
    else ayuda("TCATA: diferencia de proporciones de citación, con Fisher exacto en cada instante (tempR::get.mat.diff.sign), como en tempR::tcata.diff.plot."))

  # ---------------- Parámetros
  PM <- reactive(parametros(A()))
  g_pm <- reactive(g_parametros(A(), PM())); output$p_param <- renderPlot(g_pm(), res = 100)
  tp <- reactive(tabla_parametros(A(), PM()))
  output$t_param <- renderDT(tabla(tp(), 60))

  # ---------------- Trayectorias
  tray <- reactive({ r <- tryCatch(trayectorias(A(), P(), input$paso), error = function(e) e); validate(need(!inherits(r, "error"), if (inherits(r, "error")) conditionMessage(r) else "")); r })
  g_tr <- reactive(g_trayectorias(A(), tray())); output$p_tray <- renderPlot(g_tr(), res = 100)

  # ---------------- Panelistas
  output$t_pan <- renderDT(tabla(panelistas(A()), 40))

  # ---------------- Descargas
  png_de <- function(g, w = 11, h = 8) downloadHandler(filename = function() paste0(tolower(nombre_modo(A()$modo)), "_", format(Sys.time(), "%Y%m%d_%H%M"), ".png"),
    content = function(file) ggsave(file, trg(g()), width = w, height = h, dpi = 200, bg = "white"))
  output$d_curvas <- png_de(g_cu, 12, 4 + 3 * ceiling(length(A()$productos) / 2)); output$d_bandas <- png_de(g_ba, 12, 3 + length(A()$productos))
  output$d_par <- png_de(g_pa, 12, 3 + 2.5 * ceiling(length(A()$atributos) / 2)); output$d_param <- png_de(g_pm, 10, 8); output$d_tray <- png_de(g_tr, 10, 9)

  nombre_archivo <- reactive(gsub("[^A-Za-z0-9_-]+", "_", datos()$nombre))
  intervalos_csv <- reactive({ d <- datos()$D; x <- merge(d$ev, d$iv, by = "Id", all.x = TRUE)
    x <- x[order(x$Sesion, x$Valuador, x$Orden, x$Inicio), ]
    data.frame(Sesion = x$Sesion, Valuador = x$Valuador, Orden = x$Orden, NombreProducto = x$NombreProducto, Rep = x$Rep, CodigoProducto = x$CodigoProducto,
               DuracionTotal = x$Dur, Atributo = ifelse(is.na(x$Atributo), "", x$Atributo), Inicio = x$Inicio, Fin = x$Fin) })
  output$d_csv <- downloadHandler(function() paste0(nombre_archivo(), "_", tolower(nombre_modo(datos()$modo)), "_intervalos.csv"),
    function(file) utils::write.csv(intervalos_csv(), file, row.names = FALSE, fileEncoding = "UTF-8", na = ""))
  output$d_excel <- downloadHandler(function() paste0(nombre_archivo(), "_", tolower(nombre_modo(datos()$modo)), ".xlsx"), function(file) {
    a <- A(); cl <- curvas_largo(a, P(), FALSE)
    hojas <- list(Curvas = data.frame(Producto = cl$Producto, Tiempo = cl$x, Atributo = cl$Atributo, Proporcion = round(cl$y, 4)))
    if (a$modo == "tds") { n <- niv(); hojas$Limites <- data.frame(Producto = a$productos, Evaluaciones = a$n, Azar = round(n$azar, 4), Significacion = round(n$signif, 4))
      b <- B(); hojas$Band_plot <- b[!is.na(b$Atributo), ] }
    else if (length(a$productos) > 1) { v <- vs(); hojas$Vs_referencia <- do.call(rbind, lapply(a$productos, function(p) do.call(rbind, lapply(a$atributos, function(z)
      data.frame(Producto = p, Atributo = z, Tiempo = a$x, Referencia = round(v[[p]]$ref[z, ], 4), p = signif(v[[p]]$p[z, ], 4), Signo = v[[p]]$signo[z, ]))))) }
    if (length(a$productos) > 1) { hojas$Resumen_pares <- rp()
      hojas$Pares <- do.call(rbind, lapply(utils::combn(a$productos, 2, simplify = FALSE), function(q) cbind(Par = paste(q[1], "vs", q[2]), comparar_par(a, q[1], q[2], alfa())))) }
    hojas$Parametros <- tp(); hojas$Parametros_por_evaluacion <- PM()
    hojas$Panelistas <- panelistas(a); hojas$Intervalos <- intervalos_csv()
    write_xlsx_tr(hojas, file) })
  output$d_informe <- downloadHandler(
    filename = function() paste0(nombre_archivo(), "_informe_", tolower(nombre_modo(datos()$modo)), ".", if (input$formato == "word") "docx" else "html"),
    content = function(file) withProgress(message = "Armando el informe…", {
      dir <- tempfile(); dir.create(dir); file.copy(file.path(DIR_APP, "informe.Rmd"), dir); file.copy(file.path(DIR_APP, "R"), dir, recursive = TRUE)
      d <- datos()
      out <- rmarkdown::render(file.path(dir, "informe.Rmd"),
        output_format = if (input$formato == "word") rmarkdown::word_document() else rmarkdown::html_document(self_contained = TRUE, toc = TRUE),
        params = list(idioma = idioma(), D = d$D, modo = d$modo, atributos = d$atributos, duracion = d$duracion, nombre = d$nombre, sesiones = input$sesiones,
                      estd = input$tiempo == "estd", suave = isTRUE(input$suave), alfa = alfa(), ref = input$ref %||% "otros"),
        envir = new.env(parent = globalenv()), quiet = TRUE)
      file.copy(out, file) }))
  output$codigo_r <- renderText({ a <- A(); tds <- a$modo == "tds"
    paste0('library(tempR)\n',
      '# Intervalos que baja la app (o este análisis: Descargas → Intervalos)\n',
      'd <- read.csv("', nombre_archivo(), '_', tolower(nombre_modo(a$modo)), '_intervalos.csv", check.names = FALSE)\n',
      'atributos <- c(', paste0('"', a$atributos, '"', collapse = ", "), ')\n',
      'tiempos <- ', if (a$estd) 'seq(0, 1, length.out = 101)            # tiempo estandarizado: del primer toque al final\n' else sprintf('seq(0, %.0f, length.out = 101)\n', a$fin),
      '# matriz 0/1 (evaluaciones × instantes) de un atributo, a partir de los intervalos\n',
      'indicadores <- function(d, atributo) {\n',
      '  ev <- unique(d[c("Valuador", "Sesion", "Orden", "NombreProducto", "DuracionTotal")])\n',
      '  t(apply(ev, 1, function(e) { x <- d[d$Valuador == e[["Valuador"]] & d$Sesion == e[["Sesion"]] & d$Orden == as.numeric(e[["Orden"]]) & d$Atributo == atributo, ]\n',
      if (a$estd) '    y <- d[d$Valuador == e[["Valuador"]] & d$Sesion == e[["Sesion"]] & d$Orden == as.numeric(e[["Orden"]]), ]\n    t0 <- min(y$Inicio, na.rm = TRUE); dur <- as.numeric(e[["DuracionTotal"]]); s <- t0 + tiempos * (dur - t0)\n' else '    s <- tiempos\n',
      '    if (!nrow(x)) return(rep(0, length(s))); 1 * Reduce(`|`, lapply(seq_len(nrow(x)), function(i) s >= x$Inicio[i] & s < x$Fin[i]))\n',
      '  }))\n}\n',
      'producto <- "', a$productos[1], '"\n',
      'X <- lapply(atributos, function(a) indicadores(d[d$NombreProducto == producto, ], a))\n',
      'prop <- t(sapply(X, colMeans)); rownames(prop) <- atributos\n',
      if (tds) paste0(
      '# TDS (Pineau et al., 2009): azar y significación\n',
      'azar <- get.chance(atributos); signif <- get.significance(azar, n = nrow(X[[1]]), alpha = ', alfa(), ')\n',
      'tds.plot(get.smooth(prop), attributes = atributos, times = tiempos, chance = azar, signif = signif)\n',
      '# diferencia entre dos productos en un atributo, con la diferencia mínima significativa (bilateral)\n',
      'Y <- indicadores(d[d$NombreProducto == "', a$productos[min(2, length(a$productos))], '", ], atributos[1])\n',
      'dif <- get.differences(X[[1]], Y); dms <- get.significance.diff(X[[1]], Y, alpha = ', alfa() / 2, '); abs(dif) > dms\n')
      else paste0(
      '# TCATA (Castura et al., 2016): el producto contra el resto, con Fisher exacto en cada instante\n',
      'otros <- lapply(atributos, function(a) indicadores(d[d$NombreProducto != producto, ], a))\n',
      'x <- t(sapply(X, colSums)); y <- t(sapply(otros, colSums)); nx <- nrow(X[[1]]); ny <- nrow(otros[[1]])\n',
      'declutter <- matrix(get.decluttered(c(x), nx, c(y), ny, alpha = ', alfa(), '), nrow(x))\n',
      'tcata.line.plot(get.smooth(prop), n = 1, attributes = atributos, times = tiempos,\n',
      '                reference = y / ny, declutter = declutter, highlight = TRUE)\n',
      'p <- get.mat.diff.sign(x, y, nx, ny)                     # valores p de Fisher (atributo × instante)\n'),
      '# bandas de confianza por bootstrap de una curva\n',
      'bootstrap.band(X[[1]], boot = 199, alpha = ', alfa(), ')\n') })
}

shinyApp(ui, server)
