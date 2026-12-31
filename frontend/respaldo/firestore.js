// Lee y escribe Firestore por su API REST, con el permiso de la cuenta que
// ejecuta el programa. No usa claves ni contraseñas.
import { COLECCIONES, RAIZ } from '../src/datos/colecciones';

const MARCA_FECHA = 'firestore/timestamp/1.0';

// Mismo formato que la copia que se descarga desde la app.
export function decodificar(v) {
  if ('nullValue' in v) return null;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('timestampValue' in v) {
    const [, segundo, fraccion = ''] = v.timestampValue.match(/^(.+?)(?:\.(\d+))?Z$/);
    return { type: MARCA_FECHA, seconds: Date.parse(`${segundo}Z`) / 1000, nanoseconds: Number(fraccion.padEnd(9, '0')) };
  }
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodificar);
  if ('mapValue' in v) return decodificarCampos(v.mapValue.fields);
  for (const tipo of ['stringValue', 'booleanValue', 'doubleValue']) if (tipo in v) return v[tipo];
  throw new Error(`La base tiene un tipo de dato que la copia no conoce: ${Object.keys(v)}`);
}

export function decodificarCampos(campos = {}) {
  return Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, decodificar(v)]));
}

export function codificar(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(codificar) } };
  if (v.type === MARCA_FECHA) {
    const segundo = new Date(v.seconds * 1000).toISOString().slice(0, 19);
    return { timestampValue: `${segundo}.${String(v.nanoseconds).padStart(9, '0')}Z` };
  }
  return { mapValue: { fields: codificarCampos(v) } };
}

const codificarCampos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, codificar(v)]));

export function crearCliente(proyecto, servidor = 'https://firestore.googleapis.com') {
  const base = `projects/${proyecto}/databases/(default)/documents`;

  function pedir(ruta, cuerpo) {
    const r = UrlFetchApp.fetch(`${servidor}/v1/${encodeURI(base)}${ruta}`, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(cuerpo),
      headers: {
        Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
        // Sin esto Google busca Firestore en el proyecto propio del programa, no en el del parqueadero.
        'x-goog-user-project': proyecto,
      },
      muteHttpExceptions: true,
    });
    const texto = r.getContentText();
    if (r.getResponseCode() !== 200) {
      throw new Error(`Firestore respondió ${r.getResponseCode()}: ${texto.slice(0, 500)}`);
    }
    return JSON.parse(texto);
  }

  // Todas las colecciones se leen en el mismo instante, para que la copia no
  // quede con un pago sin su contrato si alguien está usando la app.
  // Va unos segundos atrás porque Firestore rechaza un instante futuro.
  function leerTodo({ enUnInstante = true } = {}) {
    const instante = enUnInstante ? { readTime: new Date(Date.now() - 5000).toISOString() } : {};
    const leer = nombre => pedir(`/${RAIZ}:runQuery`, { structuredQuery: { from: [{ collectionId: nombre }] }, ...instante })
      .filter(r => r.document)
      .map(({ document: d }) => ({ ...decodificarCampos(d.fields), id: d.name.slice(d.name.lastIndexOf('/') + 1) }));
    // Incluye colecciones que la app haya agregado después de instalar este programa.
    const { collectionIds = [] } = pedir(`/${RAIZ}:listCollectionIds`, { pageSize: 100 });
    return Object.fromEntries([...new Set([...COLECCIONES, ...collectionIds])].map(n => [n, leer(n)]));
  }

  // Escribe por tandas: Firestore acepta hasta 10 MB por envío.
  function escribirTodo(datos) {
    let tanda = [];
    let peso = 0;
    const enviar = () => {
      if (tanda.length) pedir(':commit', { writes: tanda });
      tanda = [];
      peso = 0;
    };
    for (const [nombre, lista] of Object.entries(datos)) {
      for (const { id, ...campos } of lista) {
        const escritura = { update: { name: `${base}/${RAIZ}/${nombre}/${id}`, fields: codificarCampos(campos) } };
        const suyo = JSON.stringify(escritura).length;
        if (peso + suyo > 4e6 || tanda.length === 300) enviar();
        tanda.push(escritura);
        peso += suyo;
      }
    }
    enviar();
  }

  return { leerTodo, escribirTodo };
}
