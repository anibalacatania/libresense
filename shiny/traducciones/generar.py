# Arma el diccionario R/en.R de cada técnica a partir de comun.tsv + <técnica>.tsv (castellano<TAB>inglés; \n = salto de línea).
# Uso, desde la carpeta del repositorio:  python3 shiny/traducciones/generar.py
import os, glob
AQUI = os.path.dirname(os.path.abspath(__file__)); SHINY = os.path.dirname(AQUI)
def leer(f):
    d = {}
    for n, l in enumerate(open(f, encoding='utf-8'), 1):
        l = l.rstrip('\n')
        if not l.strip() or l.startswith('#'): continue
        if '\t' not in l: raise SystemExit(f'{f}:{n}: falta el tabulador')
        es, en = l.split('\t', 1)
        d[es.replace('\\n', '\n')] = en.replace('\\n', '\n')
    return d
def r(s): return '"' + s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'
comun = leer(os.path.join(AQUI, 'comun.tsv'))
for tsv in sorted(glob.glob(os.path.join(AQUI, '*.tsv'))):
    t = os.path.basename(tsv)[:-4]
    if t == 'comun' or not os.path.isdir(os.path.join(SHINY, t)): continue
    d = dict(comun); d.update(leer(tsv))
    with open(os.path.join(SHINY, t, 'R', 'en.R'), 'w', encoding='utf-8') as f:
        f.write('# Diccionario castellano → inglés (lo usa tr(), en R/i18n.R).\n# NO EDITAR: se genera con shiny/traducciones/generar.py a partir de comun.tsv y ' + t + '.tsv\n')
        f.write('EN <- c(\n' + ',\n'.join(f'  {r(k)} = {r(v)}' for k, v in d.items()) + '\n)\n')
    print(t, len(d), 'textos')
