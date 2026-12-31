// Programa que corre en Google Apps Script, en la cuenta del administrador.
// Se compila con `npm run build:respaldo` en ../../respaldo/Codigo.gs.
import { NOMBRE, fechaCorta, fechaLocal } from '../src/datos/dominio';
import { partesExcel } from './excel';
import { crearCliente } from './firestore';
import { calcularResumen, correoHtml, hojasExcel } from './resumen';

const CARPETA = `${NOMBRE} - Copias de seguridad`;
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const TIPO_CARPETA = 'application/vnd.google-apps.folder';
const MAXIMO_ADJUNTOS = 15e6;

// Ajustes en "Propiedades del script": así los correos no quedan en el código.
const propiedades = () => PropertiesService.getScriptProperties();
const ajuste = (nombre, defecto) => (propiedades().getProperty(nombre) || '').trim() || defecto;

const lista = texto => texto.split(/[,;\s]+/).filter(Boolean);
const administrador = () => Session.getEffectiveUser().getEmail();
// La copia lleva cédulas, teléfonos y las cuentas de los clientes: por defecto
// solo la recibe quien activó el programa. Los demás reciben el resumen.
const conCopia = () => lista(ajuste('CORREOS_COPIA', administrador()));
function soloResumen() {
  const yaReciben = conCopia().map(c => c.toLowerCase());
  return lista(ajuste('CORREOS', '')).filter(c => !yaReciben.includes(c.toLowerCase()));
}
const cliente = () => crearCliente(ajuste('PROYECTO', 'parksanjoseph'), ajuste('SERVIDOR'));
const contar = datos => Object.values(datos).reduce((s, registros) => s + registros.length, 0);

function carpeta() {
  const guardada = propiedades().getProperty('CARPETA');
  if (guardada) {
    try {
      const f = Drive.Files.get(guardada, { fields: 'id,webViewLink,trashed' });
      if (!f.trashed) return f;
    } catch { /* La borraron: se crea otra. */ }
  }
  const nueva = Drive.Files.create({ name: CARPETA, mimeType: TIPO_CARPETA }, null, { fields: 'id,webViewLink' });
  propiedades().setProperty('CARPETA', nueva.id);
  return nueva;
}

function guardarCopia(datos, hoy) {
  const destino = carpeta();
  const json = Utilities.newBlob(JSON.stringify({ fecha: hoy, version: 1, ...datos }), 'application/json', `parqueadero-${hoy}.json`);
  const partes = partesExcel(hojasExcel(datos, hoy)).map(([nombre, xml]) => Utilities.newBlob(xml, 'application/xml', nombre));
  const excel = Utilities.zip(partes, `parqueadero-${hoy}.xlsx`).setContentType(TIPO_EXCEL);
  for (const archivo of [json, excel]) {
    Drive.Files.create({ name: archivo.getName(), parents: [destino.id] }, archivo, { fields: 'id' });
  }
  return { enlace: destino.webViewLink, archivos: [excel, json] };
}

export function enviarResumenSemanal() {
  try {
    const hoy = fechaLocal();
    const datos = cliente().leerTodo();
    const total = contar(datos);
    const anterior = Number(propiedades().getProperty('REGISTROS') || 0);
    const avisos = [];
    // La app nunca borra registros, así que tener menos que antes es señal de un problema.
    if (total < anterior) avisos.push(`La base tiene ${total} registros y en la copia anterior tenía ${anterior}. La aplicación no borra datos: revisa qué pasó y conserva las copias anteriores.`);
    else if (!total) avisos.push('La base de datos todavía está vacía.');

    const copia = guardarCopia(datos, hoy);
    let adjuntos = copia.archivos;
    if (adjuntos.reduce((s, a) => s + a.getBytes().length, 0) > MAXIMO_ADJUNTOS) {
      adjuntos = adjuntos.slice(0, 1);
      avisos.push('La copia completa pesa mucho para enviarla por correo. Está en Google Drive.');
    }
    const r = calcularResumen(datos, hoy);
    const mensaje = {
      name: NOMBRE,
      subject: `Resumen del parqueadero, ${fechaCorta(r.desde, hoy)} al ${fechaCorta(r.hasta, hoy)}`,
      body: 'Abre este correo en un programa que muestre HTML.',
    };
    MailApp.sendEmail({ ...mensaje, to: conCopia().join(','), htmlBody: correoHtml(r, { avisos, enlaceCarpeta: copia.enlace }), attachments: adjuntos });
    if (soloResumen().length) MailApp.sendEmail({ ...mensaje, to: soloResumen().join(','), htmlBody: correoHtml(r, { avisos }) });
    propiedades().setProperty('REGISTROS', String(total));
  } catch (e) {
    // Que falle en silencio sería peor que no tener copia.
    MailApp.sendEmail({
      to: conCopia().join(','),
      name: NOMBRE,
      subject: 'Falló el resumen semanal del parqueadero',
      body: `Esta semana no se completó la copia de seguridad o el envío del resumen. Las copias anteriores siguen en Google Drive.\n\nDetalle: ${e.message}`,
    });
    throw e;
  }
}

// Se ejecuta una vez. Repetirla no duplica el envío.
export function activar() {
  enviarResumenSemanal();
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'enviarResumenSemanal') ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('enviarResumenSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).create();
  console.log(`Listo. Cada lunes entre las 7 y las 8 a. m. llegará el resumen con la copia a ${conCopia().join(', ')}${soloResumen().length ? `, y solo el resumen a ${soloResumen().join(', ')}` : ''}.`);
}

// Texto igual para registros iguales, sin importar el orden de los campos.
const canonico = v => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));

function ultimaCopia() {
  const { files } = Drive.Files.list({
    q: `'${carpeta().id}' in parents and mimeType = 'application/json' and trashed = false`,
    orderBy: 'createdTime desc', pageSize: 1, fields: 'files(id)',
  });
  if (!files.length) throw new Error('No hay copias en la carpeta de Google Drive.');
  return files[0].id;
}

function leerArchivo(id) {
  const r = UrlFetchApp.fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {
    headers: { Authorization: `Bearer ${ScriptApp.getOAuthToken()}` }, muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw new Error('No se pudo abrir ese archivo de Google Drive.');
  return JSON.parse(r.getContentText('UTF-8'));
}

// Devuelve a la base la copia indicada en la propiedad COPIA (el ID del archivo)
// o la más reciente. Solo escribe en una base vacía, para no pisar datos.
export function restaurarCopia() {
  const id = ajuste('COPIA') || ultimaCopia();
  const { fecha, version, ...copia } = leerArchivo(id);
  if (version !== 1 || !Array.isArray(copia.contratos) || !Array.isArray(copia.pagos)) throw new Error('El archivo no es una copia del parqueadero.');
  if (!contar(copia)) throw new Error('Esa copia está vacía. Elige otra en la propiedad COPIA.');
  const base = cliente();
  const actual = base.leerTodo({ enUnInstante: false });
  for (const n of Object.keys(actual)) {
    // Una copia vieja no trae las colecciones que la app agregó después.
    const enCopia = new Map((copia[n] || []).map(x => [x.id, canonico(x)]));
    // Lo que ya está igual es de una restauración que se interrumpió: se puede continuar.
    if (actual[n].some(x => enCopia.get(x.id) !== canonico(x))) {
      throw new Error('La base de datos ya tiene información distinta a la copia. No se cambió nada.');
    }
  }
  base.escribirTodo(copia);
  const total = contar(base.leerTodo({ enUnInstante: false }));
  if (total !== contar(copia)) throw new Error(`La restauración quedó incompleta: ${total} de ${contar(copia)} registros. Ejecútala otra vez.`);
  console.log(`Listo. Se restauraron ${total} registros de la copia del ${fecha}.`);
}
