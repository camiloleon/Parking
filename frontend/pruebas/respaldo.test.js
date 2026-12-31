// Ejecuta el programa compilado (respaldo/Codigo.gs) contra el emulador, con
// reemplazos de los servicios de Google: npm run test:bd
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env as entorno } from 'node:process';
import vm from 'node:vm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { COLECCIONES, RAIZ } from '../src/datos/colecciones';
import { cuotasDe, fechaLocal, sumarDias, sumarMeses } from '../src/datos/dominio';
import { crearRepositorio } from '../src/datos/repositorio';

const PROYECTO = 'demo-parking';
const SERVIDOR = `http://${entorno.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'}`;
let env, repo;

// Lo mínimo de Apps Script que usa el programa. Es síncrono, como el real.
function abrirPrograma(extra = {}) {
  const props = new Map(Object.entries({ PROYECTO, SERVIDOR, CORREOS: 'Admin@ejemplo.com, a@ejemplo.com,b@ejemplo.com', ...extra }));
  const drive = new Map();
  const mensajes = [];
  let disparadores = [];
  const blob = (contenido, tipo, nombre) => ({
    contenido, tipo, getName: () => nombre, getBytes: () => Buffer.from(JSON.stringify(contenido)), setContentType() { return this; },
  });
  const respuesta = (codigo, texto) => ({ getResponseCode: () => codigo, getContentText: () => texto });
  const contexto = vm.createContext({
    console: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'admin@ejemplo.com' }) },
    MailApp: { sendEmail: m => mensajes.push(m) },
    Utilities: { newBlob: blob, zip: (partes, nombre) => blob(partes.map(p => [p.getName(), p.contenido]), 'zip', nombre) },
    ScriptApp: {
      getOAuthToken: () => 'owner', WeekDay: { MONDAY: 'lunes' },
      getProjectTriggers: () => disparadores,
      deleteTrigger: t => { disparadores = disparadores.filter(x => x !== t); },
      newTrigger: f => { const t = { getHandlerFunction: () => f, timeBased: () => t, onWeekDay: () => t, atHour: () => t, create: () => disparadores.push(t) }; return t; },
    },
    Drive: { Files: {
      get: id => { if (!drive.has(id)) throw new Error('404'); return { id, webViewLink: `https://drive/${id}` }; },
      create: (meta, archivo) => { const id = `d${drive.size}`; drive.set(id, { ...meta, archivo }); return { id, webViewLink: `https://drive/${id}` }; },
      list: () => ({ files: [...drive].filter(([, f]) => f.archivo?.tipo === 'application/json').map(([id]) => ({ id })).reverse().slice(0, 1) }),
    } },
    UrlFetchApp: { fetch(url, o) {
      if (url.startsWith('https://www.googleapis.com/drive')) return respuesta(200, drive.get(url.match(/files\/(\w+)/)[1]).archivo.contenido);
      const args = ['-s', '--noproxy', '127.0.0.1,localhost', '-w', '\n%{http_code}', '-X', o.method.toUpperCase(), '-H', `Content-Type: ${o.contentType}`];
      for (const [k, v] of Object.entries(o.headers)) args.push('-H', `${k}: ${v}`);
      if (o.payload) args.push('--data-binary', '@-');
      const salida = execFileSync('curl', [...args, url], { input: o.payload, maxBuffer: 1e8 }).toString();
      const corte = salida.lastIndexOf('\n');
      return respuesta(Number(salida.slice(corte + 1)), salida.slice(0, corte));
    } },
  });
  vm.runInContext(readFileSync('../respaldo/Codigo.gs', 'utf8'), contexto);
  return { ejecutar: f => vm.runInContext(`${f}()`, contexto), props, drive, mensajes, disparadores: () => disparadores };
}

const copiaDe = p => JSON.parse([...p.drive.values()].filter(f => f.name.endsWith('.json')).at(-1).archivo.contenido);
const esperar = ms => new Promise(r => { setTimeout(r, ms); });

async function llenar() {
  const hoy = fechaLocal();
  const fechaInicio = sumarMeses(hoy, -3);
  const base = { telefono: '3000000001', color: 'rojo', tipo: 'auto', duracion: 'mes', precio: 70000, fechaInicio, llaves: 1 };
  const ana = await repo.ocuparPuesto(1, { ...base, nombre: 'Ana Ñúñez', cedula: '1', placa: 'AAA111' });
  const luis = await repo.ocuparPuesto(2, { ...base, nombre: 'Luis', cedula: '2', placa: 'BBB222' });
  await repo.registrarPagos(ana, cuotasDe({ ...base, precios: [{ desde: fechaInicio, valor: 70000 }] }, hoy).slice(0, 2).map(c => c.n), { fecha: sumarDias(hoy, -1), metodo: 'nequi' });
  await repo.terminarContrato(luis, sumarDias(hoy, -2), { llaves: 0 });
  await repo.registrarGasto({ fecha: sumarDias(hoy, -1), categoria: 'otro', descripcion: 'Escoba', monto: 12500.5 }, 'g1');
  const deuda = 'd1';
  await repo.guardarDeuda(deuda, { nombre: 'el banco', cuota: 1000, cuotas: 3, primeraFecha: hoy });
  await repo.registrarAbono(deuda, { monto: 1000, fecha: sumarDias(hoy, -1), metodo: 'nequi' }, 'a1');
  await repo.guardarAjuste('cobro', 'Nequi', '');
  await repo.abrirRegistro(5, { auto: 70000, camioneta: 80000, fechaInicio: hoy });
  await env.withSecurityRulesDisabled(async c => {
    const poner = (ruta, d) => setDoc(doc(c.firestore(), `${RAIZ}/${ruta}`), d);
    await poner('accesos/ana@example.com', { clienteId: 'x', activo: true });
    await poner('invitaciones/i1', { clienteId: 'x', estado: 'usada', venceEn: 1 });
    await poner(`retiros/${ana}`, { clienteId: 'x', estado: 'pedido', fecha: hoy });
    await poner('futuras/f1', { nota: 'una colección que este programa no conoce' });
  });
  await repo.guardarCamara(null, { nombre: 'Entrada', puestos: [1, 2], qr: `data:image/png;base64,${'A'.repeat(700000)}` });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: PROYECTO, firestore: { rules: readFileSync('../firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'admins/jefe@example.com'), { activo: true }));
  repo = crearRepositorio(env.authenticatedContext('jefe', { email: 'jefe@example.com', email_verified: true }).firestore(), 'jefe');
});

describe('copia semanal', () => {
  it('envía el resumen, guarda la copia y una base perdida se recupera igual', async () => {
    await llenar();
    await esperar(5500); // La copia lee la base como estaba 5 segundos antes.
    const p = abrirPrograma();
    p.ejecutar('activar');
    p.ejecutar('activar');
    expect(p.disparadores()).toHaveLength(1);
    const [correo, resumen] = p.mensajes;
    expect(correo.to).toBe('admin@ejemplo.com');
    expect(resumen.to).toBe('a@ejemplo.com,b@ejemplo.com');
    expect(resumen.attachments).toBeUndefined();
    expect(resumen.htmlBody).not.toContain('https://drive');
    expect(correo.htmlBody).toContain('Ana Ñúñez');
    expect(correo.htmlBody).toContain('$140.000');
    expect(correo.attachments.map(a => a.getName().split('.').pop())).toEqual(['xlsx', 'json']);

    const antes = copiaDe(p);
    expect(antes.contratos).toHaveLength(2);
    for (const n of [...COLECCIONES, 'futuras']) expect(antes[n], n).not.toHaveLength(0);
    expect(antes.pagos[0].creadoEn.seconds).toBeGreaterThan(1e9);
    await env.clearFirestore();
    p.ejecutar('restaurarCopia');
    p.ejecutar('restaurarCopia'); // Repetirla no daña nada.
    await esperar(5500);
    p.ejecutar('enviarResumenSemanal');
    expect(copiaDe(p)).toEqual(antes);
  }, 60000);

  it('no restaura sobre una base con otros datos', async () => {
    await llenar();
    await esperar(5500);
    const p = abrirPrograma();
    p.ejecutar('enviarResumenSemanal');
    await repo.registrarGasto({ fecha: fechaLocal(), categoria: 'otro', descripcion: 'Nuevo', monto: 1 }, 'g2');
    expect(() => p.ejecutar('restaurarCopia')).toThrow('No se cambió nada');
  }, 30000);

  it('restaura más registros de los que caben en un envío', async () => {
    await env.withSecurityRulesDisabled(c => Promise.all(Array.from({ length: 310 }, (_, i) => (
      setDoc(doc(c.firestore(), `${RAIZ}/gastos/g${i}`), { fecha: '2026-01-01', monto: 1, descripcion: 'x', anulado: false })))));
    await esperar(5500);
    const p = abrirPrograma();
    p.ejecutar('enviarResumenSemanal');
    expect(copiaDe(p).gastos).toHaveLength(310);
    // Como una copia hecha antes de que existieran las cámaras.
    const archivo = [...p.drive.values()].find(f => f.name.endsWith('.json')).archivo;
    archivo.contenido = JSON.stringify({ ...JSON.parse(archivo.contenido), camaras: undefined });
    await env.clearFirestore();
    p.ejecutar('restaurarCopia'); // Falla si al final no están los 310.
  }, 60000);

  it('avisa si hay menos registros que antes o si la copia falla', async () => {
    await esperar(5500);
    const p = abrirPrograma({ REGISTROS: '50' });
    p.ejecutar('enviarResumenSemanal');
    expect(p.mensajes[0].htmlBody).toContain('La base tiene 0 registros');
    expect(Object.keys(copiaDe(p))).toEqual(expect.arrayContaining(COLECCIONES));

    const roto = abrirPrograma({ SERVIDOR: 'http://127.0.0.1:8080/no-existe' });
    expect(() => roto.ejecutar('enviarResumenSemanal')).toThrow('Firestore respondió');
    expect(roto.mensajes[0].subject).toContain('Falló el resumen');
  }, 30000);
});
