// Rutas y ayudas compartidas por las pruebas de punta a punta.
const path = require('path');
const os = require('os');

// Raíz del repositorio (las pruebas de la demo sirven RAIZ/demo como si fuera el sitio publicado).
const RAIZ = path.join(__dirname, '..');
// Versión de prueba (datos en memoria del navegador), generada con: node src/build.mjs --prueba
const DIR = path.join(os.tmpdir(), 'panel-firebase-prueba');
// Datos de entrada de las pruebas.
const IMAGENES = path.join(__dirname, 'datos', 'imagenes');
const ESTADO_EN = path.join(__dirname, 'datos', 'estado_en.json');

// Corta la prueba con un mensaje claro si no se cumple una condición.
function afirmar(cond, msg) {
  if (!cond) throw new Error('No se cumple: ' + msg);
  console.log('  ✓', msg);
}

module.exports = { RAIZ, DIR, IMAGENES, ESTADO_EN, afirmar };
