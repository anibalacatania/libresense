# Genera la página de presentación de LibreSense en español (web/index.html) y en inglés (web/en/index.html).
# Uso: python3 web/fuente/generar.py   (desde la raíz del repositorio)
import json, os, html
from urllib.parse import quote

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONOS = json.load(open(os.path.join(RAIZ, 'fuente', 'iconos.json')))
URL = 'https://anibalacatania.github.io/libresense/'
WEB = URL + 'web/'
EMAIL = 'anibalacatania@gmail.com'
REPO = 'https://github.com/anibalacatania/libresense'
CAFECITO = 'https://cafecito.app/acatania77'
PAYPAL = 'anibalacatania@gmail.com'

def icono(k, clase='ico'):
    return f'<svg class="{clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONOS[k]}</svg>'

T = {
 'es': dict(
  lang='es', otro='en', otroNombre='English', rutaOtro='en/', base='', titulo='LibreSense: software gratuito de análisis sensorial de alimentos y bebidas',
  desc='Aplicación web gratuita para el análisis sensorial de alimentos y bebidas: QDA, RATA, CATA, JAR, pruebas triangulares, TDS, TCATA, tiempo-intensidad, concursos de vinos y más. Los panelistas responden con un QR y los resultados se ven en vivo.',
  nav=[('#como', 'Cómo funciona'), ('#tecnicas', 'Técnicas'), ('#empezar', 'Empezar')], abrir='Abrir LibreSense',
  h1='Software gratuito de análisis sensorial, en el celular de cada panelista.',
  bajada='LibreSense es una aplicación web para evaluar alimentos y bebidas con paneles entrenados y consumidores. Armás el estudio, los panelistas entran con un QR y ves los resultados a medida que responden.',
  cta1='Abrir LibreSense', cta2='Leer el manual (PDF)', codigosAlt='Tres muestras con códigos de tres cifras y curvas de dominancia temporal',
  queTit='Todo el trabajo de un panel sensorial, en una página web',
  queTxt='Sin planillas de papel ni cargar datos a mano: el diseño de la evaluación, las respuestas, la estadística y el informe quedan en el mismo lugar. Funciona en cualquier celular, tablet o computadora, sin instalar nada.',
  hechos=[('Gratis y sin instalar', 'Los panelistas no necesitan cuenta: escanean un QR y empiezan. Si se corta la señal, las respuestas se guardan en el celular y suben solas.'),
          ('Diseños como manda la bibliografía', 'Orden de presentación balanceado (Williams), códigos de tres cifras al azar y pruebas según las normas ISO.'),
          ('Los datos son tuyos', 'Descargas para Excel y R, informe en Word o PDF, y respaldo de cada estudio en GitHub.')],
  comoTit='Cómo funciona',
  pasos=[('Elegís la técnica y cargás las muestras', 'LibreSense arma el diseño: qué muestra recibe cada panelista, en qué orden y con qué código.', 'tecnicas.jpg', 'Pantalla para elegir la técnica, con un logo por técnica'),
         ('Compartís el link o el QR', 'Lo mandás por WhatsApp o lo imprimís en la sala. La planilla de servicio dice qué producto lleva cada código.', 'qr.jpg', 'Código QR para que los panelistas entren al estudio'),
         ('Cada panelista evalúa en su celular', 'Ve el código de la muestra que tiene adelante y responde. No ve los nombres de los productos.', 'movil.jpg', 'Pantalla de un consumidor en el celular, marcando términos CATA'),
         ('Ves los resultados mientras responden', 'Gráficos y pruebas estadísticas en vivo. Al terminar, el informe en Word o PDF y los datos para Excel o R.', 'tds.jpg', 'Curvas de dominancia temporal (TDS) de un chocolate')],
  tecTit='Veintiuna técnicas, según la pregunta que quieras responder',
  grupos=[('¿Cómo son los productos?', [('descriptiva', 'QDA (Quantitative Descriptive Analysis)', 'Panel entrenado que puntúa cada atributo de 0 a 10.'),
                                   ('rata', 'RATA', 'Marca los descriptores presentes y su intensidad.'),
                                   ('flash', 'Perfil Flash', 'Cada panelista usa sus propias palabras y ordena las muestras.'),
                                   ('libre', 'Perfil de libre elección', 'Cada panelista usa sus propias palabras y puntúa cada muestra de 0 a 10.'),
                                   ('napping', 'Napping', 'Ubica las muestras en una hoja: parecidas cerca, distintas lejos.'),
                                   ('sorting', 'Sorting', 'Agrupa las muestras que le parecen similares.'),
                                   ('psp', 'Posicionamiento polarizado (PSP)', 'Compara cada muestra con referencias fijas: sirve para seguir productos en el tiempo.')]),
          ('¿Se nota la diferencia?', [('triangular', 'Prueba triangular (ISO 4120)', 'Tres muestras, una distinta.'),
                                      ('duotrio', 'Dúo-trío (ISO 10399)', '¿Cuál es igual a la referencia?'),
                                      ('tetrada', 'Tétrada', 'Cuatro muestras, dos pares; necesita menos panelistas.'),
                                      ('igualdif', 'Igual-diferente', '¿Son iguales o distintas? Para muestras que cansan.')]),
          ('¿Qué opinan los consumidores?', [('cata', 'CATA con aceptabilidad', 'Términos que describen cada producto, agrado y producto ideal.'),
                                            ('jar', 'Aceptabilidad con JAR', 'Le falta, está justo o le sobra, con análisis de penalidades.'),
                                            ('ranking', 'Ranking', 'Ordenar por preferencia o por intensidad, con Friedman.'),
                                            ('ideal', 'Perfil ideal', 'Cuánto tiene cada muestra y cuánto querrían: qué le falta y qué le sobra.'),
                                            ('abierta', 'Preguntas abiertas', 'Describen cada muestra con sus palabras; la app agrupa los términos.'),
                                            ('formulario', 'Cuestionario', 'Encuestas como las de Google Forms, con link o QR.')]),
          ('¿Cómo cambia mientras se come o se bebe?', [('tds', 'TDS', 'La sensación dominante, segundo a segundo.'),
                                       ('tcata', 'TCATA', 'Todo lo que se percibe, en el tiempo.'),
                                       ('ti', 'Tiempo-intensidad', 'Cuánto sube un atributo, cuándo llega al máximo y cuánto dura.')]),
          ('Concursos de vinos', [('concurso', 'Concurso de vinos', 'Fichas OIV-UIOE, regla de los 7 puntos, medallas y límite del 30 %.')])],
  verTit='Lo que vas a ver',
  ver=[('jar.jpg', 'Penalidades JAR: qué característica baja el agrado y a cuántos consumidores.'),
       ('desempeno.jpg', 'Desempeño de cada panelista: acuerdo con el panel, discriminación y repetibilidad.'),
       ('informe.jpg', 'Informe automático del estudio, listo para editar en Word.')],
  paraTit='Para quién es',
  para=[('Docentes y cursos', 'Modo didáctico: los alumnos escriben su nombre y prueban en el mismo orden, para comparar después.'),
        ('Industria de alimentos y bebidas', 'Control de calidad y pruebas de diferencia ante un cambio de receta, ingrediente, envase o proveedor.'),
        ('Paneles entrenados', 'Fichero de panelistas con su historial y su desempeño, para saber a quién entrenar más.'),
        ('Investigación', 'Grupos de universidades e institutos: diseños balanceados, datos listos para R e informe automático.')],
  empTit='Cómo empezar', demoBtn='Probar sin cuenta',
  demoTit='Probar sin cuenta', demoTxt='Entrá a la demostración: ya trae estudios de ejemplo con respuestas (descriptivo, triangular, CATA, JAR y TDS). Todo queda en tu navegador, no se guarda nada en la nube.',
  usarTit='Usar LibreSense', usarTxt=f'Los panelistas no necesitan cuenta. Para crear estudios hace falta una cuenta de administrador: pedila por email.',
  usarBtn='Pedir una cuenta', usarAsunto='Cuenta de administrador en LibreSense',
  propiaTit='Tener tu propia copia', propiaTxt='LibreSense es software libre (licencia GPL-3.0) y el código está en GitHub. Con un proyecto de Firebase en el plan gratuito tenés tu propia copia, con los datos en tu cuenta. La guía de instalación explica paso a paso cómo hacerlo, sin necesidad de programar.',
  propiaBtn='Ver el código en GitHub', instalBtn='Guía de instalación', instalArchivo='INSTALACION.md',
  manualTxt='El manual explica cada técnica, cómo armar un estudio y cómo leer los resultados.', manualBtn='Leer el manual (PDF)',
  preguntasTit='Preguntas frecuentes',
  preguntas=[('¿Cuesta algo?', 'No. LibreSense es gratuita y de código abierto (licencia GPL-3.0), y funciona con el plan gratuito de Firebase.'),
             ('¿Para qué productos sirve?', 'Para cualquier producto que se pruebe, se huela o se mire: lácteos, panificados, bebidas, frutas, aceite de oliva, café, vino o cosmética. Para concursos de vinos trae además las fichas de la OIV.'),
             ('¿Qué pasa si se corta internet en la sala?', 'Cada celular guarda las respuestas y las sube cuando vuelve la conexión. El panelista ve si quedó algo pendiente.'),
             ('¿Hace falta saber estadística o R?', 'No para empezar: el análisis en vivo ya muestra las pruebas y los gráficos, explicados. Para ir más lejos, los datos salen listos para R.'),
             ('¿Dónde quedan los datos?', 'En Firebase, el servicio de Google. Cada administrador ve solo sus estudios, y los nombres de los productos nunca llegan a los panelistas.')],
  apoyoTit='Apoyá LibreSense', apoyoTxt='LibreSense es gratis y la desarrollo en mi tiempo libre. Si te resulta útil en tu trabajo o en tus clases, podés invitarme un café: ayuda a seguir sumando técnicas y a mantenerla.',
  apoyoBtn='Invitame un cafecito', apoyoNota='Por Cafecito, con Mercado Pago.', paypalTxt='Desde otros países, por PayPal: enviá tu aporte a', copiar='Copiar', copiado='Copiado', pieApoyo='Invitame un café',
  pie='Desarrollada por Aníbal Catania.', pieContacto='Contacto', pieManual='Manual', pieCodigo='Código', idiomaTxt='English',
 ),
 'en': dict(
  lang='en', otro='es', otroNombre='Español', rutaOtro='../', base='../', titulo='LibreSense: free sensory analysis software for food and beverages',
  desc='Free web app for sensory analysis of food and beverages: QDA, RATA, CATA, JAR, triangle tests, TDS, TCATA, time-intensity, wine competitions and more. Panelists answer by scanning a QR code and results update live.',
  nav=[('#como', 'How it works'), ('#tecnicas', 'Methods'), ('#empezar', 'Get started')], abrir='Open LibreSense',
  h1='Free sensory analysis software, on every panelist\'s phone.',
  bajada='LibreSense is a web app for evaluating food and beverages with trained panels and consumers. You set up the study, panelists join with a QR code, and you see the results while they answer.',
  cta1='Open LibreSense', cta2='Read the manual (PDF)', codigosAlt='Three samples with three-digit codes and temporal dominance curves',
  queTit='Everything a sensory panel does, in one web page',
  queTxt='No paper ballots and no typing data in by hand: the test design, the answers, the statistics and the report live in one place. It runs on any phone, tablet or computer, with nothing to install.',
  hechos=[('Free, nothing to install', 'Panelists need no account: they scan a QR code and start. If the signal drops, answers are kept on the phone and upload on their own.'),
          ('Designs by the book', 'Balanced serving orders (Williams designs), random three-digit codes, and tests that follow ISO standards.'),
          ('Your data stays yours', 'Downloads for Excel and R, a Word or PDF report, and a backup of each study on GitHub.')],
  comoTit='How it works',
  pasos=[('Pick a method and enter your samples', 'LibreSense builds the design: which sample each panelist gets, in which order and with which code.', 'tecnicas.jpg', 'Method picker, one icon per method'),
         ('Share the link or the QR code', 'Send it over WhatsApp or print it for the room. The serving sheet tells you which product goes with each code.', 'qr.jpg', 'QR code that panelists scan to join the study'),
         ('Each panelist tastes and answers on their phone', 'They see the code of the sample in front of them and answer. Product names stay hidden.', 'movil.jpg', 'A consumer\'s phone screen, checking CATA terms'),
         ('Watch the results while they answer', 'Live charts and statistical tests. When you are done, a Word or PDF report and the data for Excel or R.', 'tds.jpg', 'Temporal dominance (TDS) curves for a chocolate')],
  tecTit='Twenty-one methods, grouped by the question you want to answer',
  grupos=[('What are the products like?', [('descriptiva', 'Quantitative descriptive analysis (QDA)', 'A trained panel rates each attribute from 0 to 10.'),
                                       ('rata', 'RATA', 'Check the descriptors present and rate their intensity.'),
                                       ('flash', 'Flash Profile', 'Each panelist uses their own words and ranks the samples.'),
                                       ('libre', 'Free-Choice Profile', 'Each panelist uses their own words and rates each sample from 0 to 10.'),
                                       ('napping', 'Napping', 'Place the samples on a sheet: similar close, different far apart.'),
                                       ('sorting', 'Free sorting', 'Group the samples that seem alike.'),
                                       ('psp', 'Polarized Sensory Positioning (PSP)', 'Compares each sample with fixed references: useful to follow products over time.')]),
          ('Can people tell them apart?', [('triangular', 'Triangle test (ISO 4120)', 'Three samples, one is different.'),
                                          ('duotrio', 'Duo-trio (ISO 10399)', 'Which one matches the reference?'),
                                          ('tetrada', 'Tetrad', 'Four samples, two pairs; needs fewer panelists.'),
                                          ('igualdif', 'Same-different', 'Same or different? For tiring samples.')]),
          ('What do consumers think?', [('cata', 'CATA with liking', 'Terms that describe each product, liking and the ideal product.'),
                                       ('jar', 'Liking with JAR scales', 'Too little, just right or too much, with penalty analysis.'),
                                       ('ranking', 'Ranking', 'Rank by preference or by intensity, with Friedman.'),
                                       ('ideal', 'Ideal profile', 'How much each sample has and how much they would like: what is lacking or excessive.'),
                                       ('abierta', 'Open-ended questions', 'They describe each sample in their own words; the app groups the terms.'),
                                       ('formulario', 'Questionnaire', 'Surveys like Google Forms, shared by link or QR code.')]),
          ('How does it change while eating or drinking?', [('tds', 'TDS', 'The dominant sensation, second by second.'),
                                               ('tcata', 'TCATA', 'Everything perceived, over time.'),
                                               ('ti', 'Time-intensity', 'How high one attribute rises, when it peaks and how long it lasts.')]),
          ('Wine competitions', [('concurso', 'Wine competition', 'OIV-UIOE score sheets, the 7-point rule, medals and the 30 % limit.')])],
  verTit='What you will see',
  ver=[('jar.jpg', 'JAR penalties: which attribute lowers liking, and for how many consumers.'),
       ('desempeno.jpg', 'Each panelist\'s performance: agreement with the panel, discrimination and repeatability.'),
       ('informe.jpg', 'An automatic study report, ready to edit in Word.')],
  paraTit='Who it is for',
  para=[('Teachers and courses', 'Classroom mode: students type their name and taste in the same order, so results can be compared afterwards.'),
        ('Food and beverage companies', 'Quality control and difference tests when you change a recipe, an ingredient, the packaging or a supplier.'),
        ('Trained panels', 'A panelist file with each person\'s history and performance, so you know who needs more training.'),
        ('Research', 'University and institute groups: balanced designs, data ready for R and an automatic report.')],
  empTit='Get started', demoBtn='Try it without an account',
  demoTit='Try it without an account', demoTxt='Open the demo: it comes with example studies and their answers (descriptive, triangle, CATA, JAR and TDS). Everything stays in your browser; nothing is saved to the cloud. The app is in English and Spanish (ES/EN at the top).',
  usarTit='Use LibreSense', usarTxt='Panelists need no account. To create studies you need an administrator account: ask for one by email.',
  usarBtn='Ask for an account', usarAsunto='LibreSense administrator account',
  propiaTit='Run your own copy', propiaTxt='LibreSense is free software (GPL-3.0 license) and the code is on GitHub. With a Firebase project on the free plan you get your own copy, with the data in your own account. The installation guide walks you through it step by step, no programming needed.',
  propiaBtn='See the code on GitHub', instalBtn='Installation guide', instalArchivo='INSTALL.md',
  manualTxt='The manual covers each method, how to set up a study and how to read the results.', manualBtn='Read the manual (PDF)',
  preguntasTit='Questions',
  preguntas=[('Does it cost anything?', 'No. LibreSense is free and open source (GPL-3.0 license), and runs on Firebase\'s free plan.'),
             ('What products is it for?', 'Anything people taste, smell or look at: dairy, bakery, beverages, fruit, olive oil, coffee, wine or cosmetics. For wine competitions it also includes the OIV score sheets.'),
             ('What if the internet drops during a session?', 'Each phone keeps the answers and uploads them when the connection comes back. Panelists can see if anything is still pending.'),
             ('Do I need to know statistics or R?', 'Not to get started: the live analysis already shows the tests and charts, with explanations. To go further, the data comes out ready for R.'),
             ('Where is the data stored?', 'In Firebase, Google\'s service. Each administrator sees only their own studies, and product names never reach the panelists.')],
  apoyoTit='Support LibreSense', apoyoTxt='LibreSense is free and I build it in my spare time. If it helps your work or your teaching, you can buy me a coffee: it helps add new methods and keep it running.',
  apoyoBtn='Buy me a coffee', apoyoNota='Through Cafecito, an Argentine platform (Mercado Pago; amounts in Argentine pesos).', paypalTxt='From outside Argentina, use PayPal: send your contribution to', copiar='Copy', copiado='Copied', pieApoyo='Buy me a coffee',
  pie='Built by Aníbal Catania.', pieContacto='Contact', pieManual='Manual', pieCodigo='Code', idiomaTxt='Español',
 ),
}

HERO_SVG = '''<svg class="escena" viewBox="0 0 560 420" role="img" aria-label="{alt}">
  <g class="ejes"><path d="M40 330H530M40 330V40"/></g>
  <path class="curva c1" pathLength="1" d="M40 312 C90 300 105 90 160 92 S230 250 270 300 S320 318 360 316 S470 318 530 318"/>
  <path class="curva c2" pathLength="1" d="M40 324 C110 322 150 300 190 230 S250 70 300 74 S370 250 420 290 S500 320 530 322"/>
  <path class="curva c3" pathLength="1" d="M40 326 C200 326 260 320 320 290 S400 120 450 112 S510 150 530 170"/>
  <path class="umbral" d="M40 214H530"/>
  <g class="copas">
    <g transform="translate(78 178)"><path class="cuenco" d="M0 50h70l-8 90h-54z"/><path class="vino" style="fill:#8E1F5E" d="M3.1 85h63.8l-4.9 55h-54z"/><path class="vidrio" d="M0 50h70l-8 90h-54z"/><text x="35" y="190">583</text></g>
    <g transform="translate(244 178)"><path class="cuenco" d="M0 50h70l-8 90h-54z"/><path class="vino" style="fill:#E8B64C" d="M3.1 85h63.8l-4.9 55h-54z"/><path class="vidrio" d="M0 50h70l-8 90h-54z"/><text x="35" y="190">217</text></g>
    <g transform="translate(410 178)"><path class="cuenco" d="M0 50h70l-8 90h-54z"/><path class="vino" style="fill:#F2A7C3" d="M3.1 85h63.8l-4.9 55h-54z"/><path class="vidrio" d="M0 50h70l-8 90h-54z"/><text x="35" y="190">904</text></g>
  </g>
</svg>'''

CSS = '''
@font-face{font-family:"Young Serif";font-display:swap;src:url(URLF/young-serif-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:"Young Serif";font-display:swap;src:url(URLF/young-serif-latin-ext-400-normal.woff2) format("woff2");unicode-range:U+0100-024F,U+1E00-1EFF}
@font-face{font-family:"Atkinson Hyperlegible";font-display:swap;font-weight:400;src:url(URLF/atkinson-hyperlegible-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:"Atkinson Hyperlegible";font-display:swap;font-weight:700;src:url(URLF/atkinson-hyperlegible-latin-700-normal.woff2) format("woff2")}
:root{--malbec:#2B0A24;--orujo:#5A1745;--rosado:#F7EBEF;--papel:#FFFFFF;--torrontes:#E8B64C;--tinta:#241722;--gris:#6E5F6A;--borde:#E6D6DD}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:"Atkinson Hyperlegible",system-ui,sans-serif;font-size:1.0625rem;line-height:1.6;color:var(--tinta);background:var(--papel)}
h1,h2,h3{font-family:"Young Serif",Georgia,serif;font-weight:400;line-height:1.15;margin:0}
h1{font-size:clamp(2.1rem,4.6vw,3.6rem);letter-spacing:-.01em}
h2{font-size:clamp(1.7rem,3vw,2.4rem);margin-bottom:1.25rem;max-width:22ch}
h3{font-size:1.25rem;margin-bottom:.4rem}
p{margin:0 0 1rem;max-width:66ch}
a{color:var(--orujo)}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--torrontes);outline-offset:3px;border-radius:4px}
img{max-width:100%;height:auto;display:block}
.ancho{max-width:1120px;margin:0 auto;padding:0 1.5rem}
.boton{display:inline-block;padding:.8rem 1.35rem;border-radius:999px;font-weight:700;text-decoration:none;border:2px solid transparent}
.oro{background:var(--torrontes);color:var(--malbec)}
.oro:hover{background:#f0c766}
.contorno{border-color:rgba(255,255,255,.55);color:#fff}
.contorno:hover{border-color:#fff}
.vinoso{background:var(--orujo);color:#fff}
.vinoso:hover{background:var(--malbec)}
/* cabecera y portada */
.portada{background:var(--malbec);color:#fff;overflow:hidden}
.barra{display:flex;align-items:center;gap:1.5rem;padding:1.1rem 0}
.marca{font-family:"Young Serif",Georgia,serif;font-size:1.45rem;color:#fff;text-decoration:none;margin-right:auto}
.barra nav{display:flex;gap:1.25rem;flex-wrap:wrap}
.barra nav a{color:#ead7e2;text-decoration:none;font-size:.98rem}
.barra nav a:hover{color:#fff;text-decoration:underline}
.idioma{color:var(--torrontes)!important}
.heroe{display:grid;grid-template-columns:1.05fr 1fr;gap:2.5rem;align-items:center;padding:2.5rem 0 4.5rem}
.heroe p{color:#ead7e2;font-size:1.15rem;margin-top:1.25rem}
.acciones{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.75rem}
.escena{width:100%;height:auto}
.ejes path{stroke:rgba(255,255,255,.18);stroke-width:1.5;fill:none}
.umbral{stroke:rgba(255,255,255,.35);stroke-dasharray:6 6;fill:none}
.curva{fill:none;stroke-width:4;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:0}
.c1{stroke:#F2A7BE}.c2{stroke:var(--torrontes)}.c3{stroke:#B9A2F0}
.vidrio{fill:none;stroke:#F7EBEF;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}
.cuenco{fill:var(--malbec);stroke:#F7EBEF;stroke-width:2.5;stroke-linejoin:round}
.vino{fill:#8E1F5E}
.copas text{font-family:"Young Serif",Georgia,serif;font-size:30px;fill:var(--torrontes);text-anchor:middle}
@media (prefers-reduced-motion:no-preference){
  .curva{stroke-dashoffset:1;animation:dibujar 2.4s cubic-bezier(.55,.1,.3,1) forwards}
  .c2{animation-delay:.35s}.c3{animation-delay:.7s}
  @keyframes dibujar{to{stroke-dashoffset:0}}
}
/* secciones */
section{padding:4.5rem 0}
.que{display:grid;grid-template-columns:1fr 1fr;gap:3rem}
.hechos{list-style:none;margin:0;padding:0;display:grid;gap:1.5rem}
.hechos li{border-left:4px solid var(--torrontes);padding-left:1.1rem}
.hechos b{display:block;font-family:"Young Serif",Georgia,serif;font-weight:400;font-size:1.2rem;margin-bottom:.2rem}
.hechos span{color:var(--gris)}
.rosado{background:var(--rosado)}
.pasos{list-style:none;margin:0;padding:0;counter-reset:paso;display:grid;gap:3.5rem}
.paso{display:grid;grid-template-columns:1fr 1.25fr;gap:2.5rem;align-items:center;counter-increment:paso}
.paso:nth-child(even){grid-template-columns:1.25fr 1fr}
.paso:nth-child(even) .texto{order:2}
.paso .texto::before{content:counter(paso);display:inline-grid;place-items:center;width:2.6rem;height:2.6rem;border-radius:50%;background:var(--orujo);color:#fff;font-family:"Young Serif",Georgia,serif;font-size:1.25rem;margin-bottom:.9rem}
.paso .texto p{color:var(--gris)}
.captura{background:#fff;border:1px solid var(--borde);border-radius:14px;padding:.6rem;box-shadow:0 18px 40px -24px rgba(43,10,36,.45)}
.captura img{border-radius:8px}
.captura.movil{max-width:300px;justify-self:center;border-radius:28px;padding:.5rem;background:var(--malbec)}
.captura.movil img{border-radius:22px}
.grupos{display:grid;grid-template-columns:repeat(2,1fr);gap:2.75rem 3.5rem}
.grupo h3{color:var(--orujo);border-bottom:2px solid var(--borde);padding-bottom:.5rem;margin-bottom:.9rem}
.grupo ul{list-style:none;margin:0;padding:0;display:grid;gap:.85rem}
.grupo li{display:grid;grid-template-columns:2.6rem 1fr;gap:.85rem;align-items:start}
.ico{width:2.6rem;height:2.6rem;padding:.42rem;border-radius:12px;background:var(--rosado);color:var(--orujo)}
.grupo strong{display:block}
.grupo span{color:var(--gris);font-size:.97rem}
.galeria{display:grid;grid-template-columns:1.4fr 1fr;gap:1.5rem}
.galeria figure{margin:0}
.galeria figure:first-child{grid-row:span 2}
.galeria figcaption{color:var(--gris);font-size:.95rem;margin-top:.6rem;max-width:52ch}
.para{display:grid;grid-template-columns:repeat(4,1fr);gap:2rem}
.para b{display:block;font-family:"Young Serif",Georgia,serif;font-weight:400;font-size:1.2rem;margin-bottom:.35rem}
.para span{color:var(--gris)}
.empezar{background:var(--malbec);color:#fff}
.empezar h2{color:#fff}
.caminos{display:grid;grid-template-columns:repeat(3,1fr);gap:2.5rem}
.caminos>div{display:flex;flex-direction:column;align-items:flex-start}.caminos>div p{flex:1}
.caminos p{color:#ead7e2}
.caminos h3{color:var(--torrontes)}
.manual{margin-top:3rem;padding-top:2rem;border-top:1px solid rgba(255,255,255,.2);display:flex;flex-wrap:wrap;gap:1rem 2rem;align-items:center}
.manual p{margin:0;color:#ead7e2}
.botones-propia{display:flex;flex-wrap:wrap;gap:.6rem}
details{border-bottom:1px solid var(--borde);padding:1rem 0}
summary{cursor:pointer;font-weight:700;font-size:1.08rem;list-style-position:outside}
details p{margin:.6rem 0 0;color:var(--gris)}
.preguntas .ancho>div{max-width:760px}
.apoyo{background:var(--rosado);padding:3.5rem 0}
.apoyo-caja{display:grid;grid-template-columns:5.5rem 1fr;gap:2rem;align-items:start}
.taza{width:5.5rem;height:5.5rem}
.apoyo h2{margin-bottom:.75rem}
.apoyo .nota{color:var(--gris);font-size:.92rem;margin-top:.75rem}
.apoyo .paypal{margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--borde)}
.copiar{margin-left:.4rem;font:inherit;font-size:.85rem;font-weight:700;color:var(--orujo);background:#fff;border:1.5px solid var(--borde);border-radius:999px;padding:.2rem .75rem;cursor:pointer}
.copiar:hover{border-color:var(--orujo)}
footer{padding:2.5rem 0;color:var(--gris);font-size:.95rem;border-top:1px solid var(--borde)}
footer .ancho{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;align-items:center}
footer .ancho span{margin-right:auto}
@media (max-width:880px){
  .heroe,.que,.paso,.caminos,.galeria{grid-template-columns:1fr}
  .paso:nth-child(even){grid-template-columns:1fr}
  .paso:nth-child(even) .texto{order:0}
  .grupos{grid-template-columns:1fr}
  .para{grid-template-columns:1fr 1fr}
  .galeria figure:first-child{grid-row:auto}
  .barra nav a:not(.idioma){display:none}
  section{padding:3.25rem 0}
}
@media (max-width:520px){.apoyo-caja{grid-template-columns:1fr}.taza{width:4rem;height:4rem}.para{grid-template-columns:1fr}.heroe{padding-top:1rem}}
'''

def pagina(L):
    t = T[L]; e = html.escape
    base = t['base']; img = base + 'img/'
    url = WEB + ('' if L == 'es' else 'en/')
    app = '../' + base  # la app está en /libresense/
    manual = app + ('manual/LibreSense-manual.pdf' if L == 'es' else 'manual/LibreSense-manual-en.pdf')
    hechos = ''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in t['hechos'])
    pasos = ''.join(f'''<li class="paso"><div class="texto"><h3>{e(a)}</h3><p>{e(b)}</p></div>
      <div class="captura{' movil' if f == 'movil.jpg' else ''}"><img src="{img}{f}" alt="{e(alt)}" loading="lazy"></div></li>''' for a, b, f, alt in t['pasos'])
    grupos = ''.join(f'''<div class="grupo"><h3>{e(g)}</h3><ul>{''.join(f'<li>{icono(k)}<div><strong>{e(n)}</strong><span>{e(d)}</span></div></li>' for k, n, d in items)}</ul></div>''' for g, items in t['grupos'])
    ver = ''.join(f'<figure><div class="captura"><img src="{img}{f}" alt="{e(c)}" loading="lazy"></div><figcaption>{e(c)}</figcaption></figure>' for f, c in t['ver'])
    para = ''.join(f'<div><b>{e(a)}</b><span>{e(b)}</span></div>' for a, b in t['para'])
    preg = ''.join(f'<details><summary>{e(q)}</summary><p>{e(r)}</p></details>' for q, r in t['preguntas'])
    nav = ''.join(f'<a href="{h}">{e(x)}</a>' for h, x in t['nav'])
    mailto = f'mailto:{EMAIL}?subject={quote(t["usarAsunto"])}'
    ld = json.dumps({"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "LibreSense", "applicationCategory": "BusinessApplication",
                     "operatingSystem": "Web", "url": URL, "description": t['desc'], "inLanguage": L, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
                     "author": {"@type": "Person", "name": "Aníbal Catania"}}, ensure_ascii=False)
    return f'''<!DOCTYPE html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="google-site-verification" content="q_yZZcmjtWqi0FUbpWwdL8bTq27HqCD4Mmn6EE3MuZI">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(t['titulo'])}</title>
<meta name="description" content="{e(t['desc'])}">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="es" href="{WEB}">
<link rel="alternate" hreflang="en" href="{WEB}en/">
<link rel="alternate" hreflang="x-default" href="{WEB}">
<meta property="og:type" content="website">
<meta property="og:title" content="{e(t['titulo'])}">
<meta property="og:description" content="{e(t['desc'])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{WEB}img/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2B0A24">
<link rel="icon" href="{img}icono.svg" type="image/svg+xml">
<link rel="preload" href="{base}fuentes/young-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">{ld}</script>
<style>{CSS.replace('URLF/', base + 'fuentes/')}</style>
</head>
<body>
<header class="portada">
  <div class="ancho">
    <div class="barra"><a class="marca" href="{url}">LibreSense</a><nav>{nav}<a class="idioma" href="{t['rutaOtro']}" hreflang="{t['otro']}" lang="{t['otro']}">{e(t['idiomaTxt'])}</a></nav></div>
    <div class="heroe">
      <div><h1>{e(t['h1'])}</h1><p>{e(t['bajada'])}</p>
        <div class="acciones"><a class="boton oro" href="{app}demo/" data-demo>{e(t['demoBtn'])}</a><a class="boton contorno" href="{app}#admin">{e(t['cta1'])}</a></div></div>
      {HERO_SVG.format(alt=e(t['codigosAlt']))}
    </div>
  </div>
</header>
<main>
  <section><div class="ancho que"><div><h2>{e(t['queTit'])}</h2><p>{e(t['queTxt'])}</p></div><ul class="hechos">{hechos}</ul></div></section>
  <section class="rosado" id="como"><div class="ancho"><h2>{e(t['comoTit'])}</h2><ol class="pasos">{pasos}</ol></div></section>
  <section id="tecnicas"><div class="ancho"><h2>{e(t['tecTit'])}</h2><div class="grupos">{grupos}</div></div></section>
  <section class="rosado"><div class="ancho"><h2>{e(t['verTit'])}</h2><div class="galeria">{ver}</div></div></section>
  <section><div class="ancho"><h2>{e(t['paraTit'])}</h2><div class="para">{para}</div></div></section>
  <section class="empezar" id="empezar"><div class="ancho"><h2>{e(t['empTit'])}</h2>
    <div class="caminos">
      <div><h3>{e(t['demoTit'])}</h3><p>{e(t['demoTxt'])}</p><a class="boton oro" href="{app}demo/">{e(t['demoBtn'])}</a></div>
      <div><h3>{e(t['usarTit'])}</h3><p>{e(t['usarTxt'])}</p><a class="boton contorno" href="{mailto}">{e(t['usarBtn'])}</a></div>
      <div><h3>{e(t['propiaTit'])}</h3><p>{e(t['propiaTxt'])}</p><div class="botones-propia"><a class="boton contorno" href="{REPO}/blob/main/{t['instalArchivo']}" data-instalacion>{e(t['instalBtn'])}</a><a class="boton contorno" href="{REPO}">{e(t['propiaBtn'])}</a></div></div>
    </div>
    <div class="manual"><p>{e(t['manualTxt'])}</p><a class="boton contorno" href="{manual}">{e(t['manualBtn'])}</a></div>
  </div></section>
  <section class="apoyo"><div class="ancho apoyo-caja"><svg class="taza" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 24h34v14a15 15 0 01-15 15h-4a15 15 0 01-15-15z" fill="var(--orujo)"/><path d="M46 28h4a7 7 0 010 14h-5" fill="none" stroke="var(--orujo)" stroke-width="4"/><path d="M22 8c-3 4 3 6 0 10M30 6c-3 4 3 6 0 10M38 8c-3 4 3 6 0 10" fill="none" stroke="var(--torrontes)" stroke-width="3" stroke-linecap="round"/><path d="M8 57h44" stroke="var(--orujo)" stroke-width="4" stroke-linecap="round"/></svg>
    <div><h2>{e(t['apoyoTit'])}</h2><p>{e(t['apoyoTxt'])}</p><a class="boton vinoso" href="{CAFECITO}" rel="noopener" data-cafecito>☕ {e(t['apoyoBtn'])}</a><p class="nota">{e(t['apoyoNota'])}</p>
      <p class="paypal">{e(t['paypalTxt'])} <b>{PAYPAL}</b> <button type="button" class="copiar" data-copiar="{PAYPAL}" data-ok="{e(t['copiado'])}">{e(t['copiar'])}</button></p></div></div></section>
  <section class="preguntas"><div class="ancho"><div><h2>{e(t['preguntasTit'])}</h2>{preg}</div></div></section>
</main>
<footer><div class="ancho"><span>LibreSense · {e(t['pie'])} <a href="{REPO}/blob/main/LICENSE">GPL-3.0</a></span><a href="{CAFECITO}" rel="noopener">☕ {e(t['pieApoyo'])}</a><a href="mailto:{EMAIL}">{e(t['pieContacto'])}</a><a href="{manual}">{e(t['pieManual'])}</a><a href="{REPO}/blob/main/{t['instalArchivo']}">{e(t['instalBtn'])}</a><a href="{REPO}">{e(t['pieCodigo'])}</a><a href="{t['rutaOtro']}" hreflang="{t['otro']}">{e(t['idiomaTxt'])}</a></div></footer>
<script>document.querySelectorAll('[data-copiar]').forEach(b=>b.addEventListener('click',()=>{{navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copiar).then(()=>{{const t=b.textContent;b.textContent=b.dataset.ok;setTimeout(()=>{{b.textContent=t}},1800)}})}}))</script>
</body>
</html>
'''

open(os.path.join(RAIZ, 'index.html'), 'w').write(pagina('es'))
os.makedirs(os.path.join(RAIZ, 'en'), exist_ok=True)
open(os.path.join(RAIZ, 'en', 'index.html'), 'w').write(pagina('en'))
open(os.path.join(RAIZ, 'img', 'icono.svg'), 'w').write(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#2B0A24"/>'
  '<path d="M18 12h28l-2.5 21a11.5 11.5 0 01-23 0z" fill="none" stroke="#F7EBEF" stroke-width="3" stroke-linejoin="round"/>'
  '<path d="M19.5 24h25l-1.4 9a11.5 11.5 0 01-22.2 0z" fill="#8E1F5E"/><path d="M32 44.5V52M24 53h16" stroke="#E8B64C" stroke-width="3" stroke-linecap="round"/></svg>')
open(os.path.join(RAIZ, 'sitemap.xml'), 'w').write(f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url><loc>{WEB}</loc><xhtml:link rel="alternate" hreflang="es" href="{WEB}"/><xhtml:link rel="alternate" hreflang="en" href="{WEB}en/"/></url>
  <url><loc>{WEB}en/</loc><xhtml:link rel="alternate" hreflang="es" href="{WEB}"/><xhtml:link rel="alternate" hreflang="en" href="{WEB}en/"/></url>
</urlset>
''')
print('listo: web/index.html, web/en/index.html')
