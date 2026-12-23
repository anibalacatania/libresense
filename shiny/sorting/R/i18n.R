# Idioma de la app (castellano / inglés). Igual en todas las técnicas de la app de R de LibreSense.
#
# - El idioma se elige con la dirección (?lang=en), que pone LibreSense al abrir el análisis, o con el selector ES/EN.
# - tr("texto") traduce con el diccionario EN (R/en.R); si no está, deja el castellano. Acepta {0}, {1}… para insertar valores.
# - Las pantallas se traducen enteras con traducir_tags(); las tablas (nombres de columna y celdas) con tr_tabla();
#   los gráficos (títulos, ejes y leyendas) con trg(). Así casi no hace falta tocar el código de cada análisis.
# - Con la variable de entorno PF_FALTAN=archivo, los textos que no están en el diccionario se anotan ahí (para las pruebas).

if (!exists("EN")) EN <- stats::setNames(character(), character())
.pf_idioma <- new.env()

idioma_de_url <- function(query) {
  l <- tryCatch(shiny::parseQueryString(query %||% "")$lang, error = function(e) NULL)
  if (length(l) == 1 && l %in% c("es", "en")) l else "es"
}
idioma <- function() {
  if (!is.null(.pf_idioma$fijo)) return(.pf_idioma$fijo)
  s <- tryCatch(shiny::getDefaultReactiveDomain(), error = function(e) NULL)
  if (!is.null(s) && !is.null(s$userData$idioma)) return(s$userData$idioma)
  getOption("pf.idioma", "es")
}
con_idioma <- function(l, expr) { viejo <- .pf_idioma$fijo; .pf_idioma$fijo <- l; on.exit(.pf_idioma$fijo <- viejo); force(expr) }

.pf_anotar <- function(x) {
  f <- Sys.getenv("PF_FALTAN", ""); if (!nzchar(f)) return(invisible())
  x <- x[grepl("[a-záéíóúñ]", x, ignore.case = TRUE) & nchar(x) > 1]
  if (length(x)) cat(paste0(gsub("\n", "\\\\n", x), "\n"), file = f, append = TRUE, sep = "")
}

tr <- function(es, ...) {
  if (is.null(es) || !length(es)) return(es)
  x <- as.character(es)
  if (identical(idioma(), "en")) {
    y <- unname(EN[x])
    # con espacios alrededor: se busca sin ellos y se conservan
    k <- is.na(y) & !is.na(x) & x != trimws(x)
    if (any(k)) { z <- unname(EN[trimws(x[k])]); ok <- !is.na(z)
      y[k][ok] <- mapply(function(s, t) sub(trimws(s), t, s, fixed = TRUE), x[k][ok], z[ok], USE.NAMES = FALSE) }
    falta <- is.na(y) & !is.na(x)
    if (any(falta)) { .pf_anotar(x[falta]); y[falta] <- x[falta] }
    x <- y
  }
  a <- list(...)
  for (i in seq_along(a)) x <- gsub(paste0("{", i - 1, "}"), as.character(a[[i]]), x, fixed = TRUE)
  if (is.factor(es)) factor(x, levels = unique(tr(levels(es)))) else x
}
# traduce solo si el texto está en el diccionario (para datos mezclados con textos de la app: no anota faltantes)
tr_si_hay <- function(x) {
  if (!identical(idioma(), "en") || !is.character(x)) return(x)
  y <- unname(EN[x]); ifelse(is.na(y), x, y)
}

# Recorre una interfaz (tags de htmltools) y traduce los textos y algunos atributos visibles
traducir_tags <- function(x) {
  if (!identical(idioma(), "en")) return(x)
  tt <- function(s) { k <- trimws(s)
    if (grepl("^[0-9]+,[0-9]+$", k)) return(sub(",", ".", s, fixed = TRUE))  # números de las opciones (0,05 → 0.05)
    if (!nzchar(k) || !grepl("[a-záéíóúñ]", k, ignore.case = TRUE)) return(s)
    y <- EN[k]; if (is.na(y)) { .pf_anotar(k); return(s) }
    sub(k, y, s, fixed = TRUE) }
  rec <- function(x) {
    if (is.character(x) && !inherits(x, "html")) return(vapply(x, tt, "", USE.NAMES = FALSE))
    # HTML ya armado (por ejemplo, las opciones de una lista desplegable): se traducen los textos entre etiquetas
    if (is.character(x) && inherits(x, "html")) return(if (grepl("<option", x, fixed = TRUE)) HTML(gsub_textos(x, tt))
      else if (!grepl("<", x, fixed = TRUE)) HTML(tt(x)) else x)  # el texto de las opciones de radio y casillas viene marcado como HTML
    if (inherits(x, "shiny.tag")) {
      if (identical(x$name, "script") || identical(x$name, "style")) return(x)
      for (a in c("placeholder", "title", "aria-label", "data-placeholder")) if (!is.null(x$attribs[[a]]) && is.character(x$attribs[[a]])) x$attribs[[a]] <- tt(x$attribs[[a]])
      x$children <- lapply(x$children, rec); return(x)
    }
    if (inherits(x, "shiny.tag.list") || (is.list(x) && !is.data.frame(x) && is.null(attr(x, "class")))) {
      at <- attributes(x); y <- lapply(x, rec); attributes(y) <- at; return(y) }
    x
  }
  rec(x)
}

gsub_textos <- function(h, f) {
  m <- gregexpr(">([^<>]+)<", h, perl = TRUE); p <- regmatches(h, m)[[1]]
  if (length(p)) regmatches(h, m) <- list(vapply(p, function(z) paste0(">", f(substr(z, 2, nchar(z) - 1)), "<"), "", USE.NAMES = FALSE))
  h
}

# Tablas: nombres de columna y celdas de texto que estén en el diccionario
tr_tabla <- function(x) {
  if (!identical(idioma(), "en") || !is.data.frame(x)) return(x)
  .pf_anotar(names(x)[is.na(EN[names(x)])]); names(x) <- tr_si_hay(names(x))
  for (j in seq_along(x)) if (is.character(x[[j]])) x[[j]] <- tr_si_hay(x[[j]]) else if (is.factor(x[[j]])) levels(x[[j]]) <- tr_si_hay(levels(x[[j]]))
  x
}

# Gráficos de ggplot2: título, subtítulo, ejes, nombres y valores de las leyendas
trg <- function(g) {
  if (!identical(idioma(), "en") || !inherits(g, "ggplot")) return(g)
  lb <- tryCatch(g$labels, error = function(e) tryCatch(methods::slot(g, "labels"), error = function(e) list()))
  nuevos <- lapply(Filter(function(v) is.character(v) && length(v) == 1, lb), tr)
  if (length(nuevos)) g <- g + do.call(ggplot2::labs, nuevos)
  for (s in tryCatch(g$scales$scales, error = function(e) list())) {
    if (is.character(s$name) && length(s$name) == 1) s$name <- tr(s$name)
    if (inherits(s, "ScaleDiscrete") && inherits(s$labels, "waiver")) s$labels <- function(v) tr_si_hay(v)
  }
  fa <- tryCatch(g$facet, error = function(e) NULL)
  if (!is.null(fa) && !is.null(fa$params$labeller)) fa$params$labeller <- ggplot2::as_labeller(function(v) tr_si_hay(v))
  g
}
# Excel: nombres de hoja (máximo 31 caracteres) y tablas
tr_hojas <- function(h) { h <- lapply(h, tr_tabla); names(h) <- substr(tr_si_hay(names(h)), 1, 31); h }

# Selector de idioma (vuelve a cargar la página con ?lang=; si se abrió desde LibreSense, la app le vuelve a pasar los datos)
selector_idioma <- function() {
  l <- idioma()
  boton <- function(cod) tags$a(href = "#", class = paste("px-2 py-1 rounded text-decoration-none", if (l == cod) "bg-primary text-white" else "text-secondary"),
    onclick = sprintf("pfIdioma('%s'); return false;", cod), cod |> toupper())
  tags$span(class = "d-inline-flex align-items-center small border rounded", style = "gap:2px;padding:2px", boton("es"), boton("en"),
    tags$script(HTML("function pfIdioma(l){var u=new URL(location.href);u.searchParams.set('lang',l);location.href=u.toString();}")))
}
write_xlsx_tr <- function(x, path, ...) writexl::write_xlsx(tr_hojas(if (is.data.frame(x)) list(Hoja1 = x) else x), path, ...)
# Para textos largos de los informes: las dos versiones juntas
t2 <- function(es, en) if (identical(idioma(), "en")) en else es

# número con la coma decimal del idioma
num_txt <- function(x) format(x, decimal.mark = if (identical(idioma(), "en")) "." else ",")
