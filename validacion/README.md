# Validación de los cálculos de LibreSense contra R

LibreSense hace todos sus análisis en el navegador, en JavaScript. Esta carpeta comprueba que esos números son los mismos que se
obtienen en R con las funciones de referencia: se generan datos de ejemplo para cada técnica, se analizan con **los mismos
módulos que usa la app** (`src/*.js`) y con R, y se comparan valor por valor.

**Resultado actual: 1060 de 1060 valores coinciden**, con diferencias del orden de 10⁻¹² o menores (redondeo de punto flotante); en el GPA, que es iterativo, del orden de 10⁻⁶.
El resumen está en [`RESULTADOS.md`](RESULTADOS.md) y el detalle número por número en [`resultados.csv`](resultados.csv).

## Qué se compara

| Técnica | Cálculo de LibreSense | Referencia en R |
|---|---|---|
| QDA y RATA | ANOVA de dos factores (producto + panelista) por atributo; medias | `car::Anova(lm(y ~ producto + panelista), type = 2)`; `aggregate` |
| QDA y RATA | ACP de las medias por producto (estandarizado): % de inercia, coordenadas, correlaciones | `FactoMineR::PCA(medias, scale.unit = TRUE)` |
| QDA con datos faltantes | el mismo ANOVA, con ~12 % de evaluaciones faltantes | ídem |
| Desempeño del panel | acuerdo (r con el resto del panel), discriminación (p) y error (MSE) por panelista y atributo | `cor`; `anova(lm(y ~ producto))` por panelista |
| CATA | Q de Cochran por término; análisis de correspondencias (% inercia, coordenadas de productos y términos, χ²); ANOVA de la aceptabilidad; impacto de cada término (t de Welch) | fórmula de Cochran (1950) con `pchisq`; `FactoMineR::CA`; `chisq.test`; `car::Anova`; `t.test` |
| JAR | ANOVA de la aceptabilidad; caída media y su p en cada grupo (le falta / le sobra) | `car::Anova`; `t.test(var.equal = FALSE)` |
| Triangular, dúo-trío, tétrada | valor p binomial exacto y mínimo de aciertos para α = 0,05 (24 combinaciones de n y aciertos por prueba) | `binom.test(..., alternative = "greater")`; `pbinom` |
| Igual-diferente | Fisher exacta unilateral | `fisher.test(..., alternative = "greater")` |
| TCATA | Fisher exacta bilateral en cada instante | `fisher.test` |
| TDS | prueba z de dos proporciones en cada instante | `prop.test(..., correct = FALSE)` |
| Sorting | MDS clásico de 1 − proporción de co-ocurrencias | `cmdscale(..., eig = TRUE)` |
| Perfil de libre elección | Análisis Procrustes Generalizado: % de consenso, % de cada dimensión, factores de escala, residuos por panelista y por producto, coordenadas del consenso | `FactoMineR::GPA` (`$scaling`, `$PANOVA`, `$consensus`) |
| Perfil ideal | desviación del ideal por producto y atributo (t pareada); ACP normado de las medias con los ideales corregidos de cada consumidor como suplementarios; correlación agrado–distancia al ideal por consumidor | `t.test(paired = TRUE)`; `FactoMineR::PCA(ind.sup = …)`; `cor` |
| Preguntas abiertas | χ² global de la tabla términos × productos y χ² por celda (tabla 2 × 2 de cada celda contra el resto) | `chisq.test(..., correct = FALSE)` |
| Napping y Perfil Flash | Análisis Factorial Múltiple: % inercia, coordenadas, RV de cada panelista con el consenso | `FactoMineR::MFA(type = "c")` y `type = "s"`; `$group$RV` |
| Tiempo-intensidad | Imax, Timax, inicio, tiempo total y área de cada curva; ANOVA de los parámetros | recalculados en R desde los puntos de las curvas; `car::Anova` |
| Ranking | Friedman (χ² y p) y sumas de rangos | `friedman.test` |
| Distribuciones | P(F > x), P(χ² > x), t de Welch | `pf`, `pchisq`, `t.test` |

Las coordenadas de los mapas se comparan en valor absoluto: el signo de cada eje es arbitrario y puede salir espejado
(la app tiene “Invertir Dim 1 / Dim 2” para eso).

## Cómo correrla

Hace falta Node 18 o más nuevo y R con los paquetes `jsonlite`, `car` y `FactoMineR`. Desde la carpeta del repositorio:

```sh
node validacion/calcular.mjs     # datos en validacion/datos/ y resultados de LibreSense en validacion/libresense.json
Rscript validacion/comparar.R    # calcula lo mismo en R, compara y escribe RESULTADOS.md y resultados.csv
```

Los datos se generan con una semilla fija, así que cada corrida da exactamente los mismos números. Conviene correrla después de
cualquier cambio en un cálculo.

## Qué se corrigió gracias a esta validación

- **ANOVA con evaluaciones faltantes.** Antes, LibreSense centraba los puntajes por panelista y hacía un ANOVA de un factor:
  es exacto con datos balanceados, pero si faltaba alguna evaluación se apartaba un poco del ANOVA de dos factores (por ejemplo,
  F = 71,97 en vez de 73,55). Ahora resuelve el modelo producto + panelista por mínimos cuadrados (suma de cuadrados tipo II),
  igual que R, en QDA, RATA, CATA, JAR y tiempo-intensidad.
- **Prueba z de TDS.** Usaba una aproximación de la normal (error de 10⁻⁷ en el valor p); ahora el cálculo es exacto.

## Lo que no se valida acá

- Las **elipses de confianza** y los análisis de las apps de Shiny (RATA, CATA, Napping, Sorting, Perfil Flash): ya corren en R
  con FactoMineR y SensoMineR.
- Las **letras de comparaciones múltiples** (LSD de Fisher en TI, ISO 8587 en el ranking) y el límite superior de pd en las
  pruebas de diferencia: siguen fórmulas cerradas de la bibliografía, sin una función equivalente directa en R base.
