// Archivo generado con `npm run build:respaldo`. Los cambios se hacen en frontend/respaldo/.
var Respaldo = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	//#region src/datos/dominio.js
	var NOMBRE = "Parking San Joseph";
	[
		"efectivo",
		"transferencia",
		"nequi",
		"daviplata",
		"otro"
	].map((m) => [m, m[0].toUpperCase() + m.slice(1)]);
	var dos = (n) => String(n).padStart(2, "0");
	function fechaLocal(d = /* @__PURE__ */ new Date()) {
		return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
	}
	function sumarMeses(fecha, meses) {
		const [a, m, d] = fecha.split("-").map(Number);
		const total = a * 12 + (m - 1) + meses;
		const anio = Math.floor(total / 12);
		const mes = total % 12;
		const ultimoDia = new Date(anio, mes + 1, 0).getDate();
		return `${anio}-${dos(mes + 1)}-${dos(Math.min(d, ultimoDia))}`;
	}
	function sumarDias(fecha, dias) {
		const [a, m, d] = fecha.split("-").map(Number);
		return fechaLocal(new Date(a, m - 1, d + dias));
	}
	function diasEntre(desde, hasta) {
		const utc = (f) => {
			const [a, m, d] = f.split("-").map(Number);
			return Date.UTC(a, m - 1, d);
		};
		return Math.round((utc(hasta) - utc(desde)) / 864e5);
	}
	var formatoPesos = (n) => "$" + Number(n || 0).toLocaleString("es-CO");
	function formatoFecha(fecha) {
		if (!fecha) return "";
		const [a, m, d] = fecha.split("-");
		return `${d}/${m}/${a}`;
	}
	var MESES_CORTOS = [
		"ene",
		"feb",
		"mar",
		"abr",
		"may",
		"jun",
		"jul",
		"ago",
		"sep",
		"oct",
		"nov",
		"dic"
	];
	function fechaCorta(fecha, hoy = fechaLocal()) {
		if (!fecha) return "";
		const [a, m, d] = fecha.split("-").map(Number);
		return `${d} de ${MESES_CORTOS[m - 1]}${Math.abs(diasEntre(hoy, fecha)) < 180 ? "" : ` de ${a}`}`;
	}
	function nombreMes(mes) {
		const [a, m] = mes.split("-").map(Number);
		return `${MESES[m - 1]} ${a}`;
	}
	var formatoPlaca = (p) => (p || "").replace(/^([A-Z]{3})(\w+)$/, "$1 $2");
	function precioEn(precios, fecha) {
		const vigentes = precios.filter((p) => p.desde <= fecha);
		return (vigentes.length ? vigentes[vigentes.length - 1] : precios[0]).valor;
	}
	var elMayor = (a, b) => a > b ? a : b;
	var precioActual = ({ precios, fechaInicio }, hoy = fechaLocal()) => precioEn(precios, elMayor(hoy, fechaInicio));
	function precioProgramado({ precios, fechaInicio }, hoy = fechaLocal()) {
		return precios.find((p) => p.desde > elMayor(hoy, fechaInicio)) || null;
	}
	var cambiosDeTarifa = (datos) => {
		var _datos$ajustes$find;
		return ((_datos$ajustes$find = datos.ajustes.find((a) => a.id === "tarifas")) === null || _datos$ajustes$find === void 0 ? void 0 : _datos$ajustes$find.cambios) || [];
	};
	var cambioProgramado = (cambios, hoy = fechaLocal()) => cambios.find((c) => c.desde > hoy) || null;
	var sumarPeriodos = ({ fechaInicio, duracion }, n) => (duracion === "mes" ? sumarMeses : sumarDias)(fechaInicio, n);
	var MESES = [
		"Enero",
		"Febrero",
		"Marzo",
		"Abril",
		"Mayo",
		"Junio",
		"Julio",
		"Agosto",
		"Septiembre",
		"Octubre",
		"Noviembre",
		"Diciembre"
	];
	function cuotaDe(contrato, n, hoy) {
		var _contrato$cuotasPagad2;
		const inicio = sumarPeriodos(contrato, n - 1);
		const fin = sumarPeriodos(contrato, n);
		const vence = contrato.pagaAlFinal ? fin : inicio;
		const pagoId = ((_contrato$cuotasPagad2 = contrato.cuotasPagadas) === null || _contrato$cuotasPagad2 === void 0 ? void 0 : _contrato$cuotasPagad2[n]) || null;
		const [a, m] = inicio.split("-").map(Number);
		return {
			n,
			inicio,
			fin,
			vence,
			pagoId,
			monto: precioEn(contrato.precios, inicio),
			etiqueta: contrato.duracion === "mes" ? `${MESES[m - 1]} ${a}` : formatoFecha(inicio),
			vencida: !pagoId && vence < hoy
		};
	}
	function cuotasDe(contrato, hoy = fechaLocal()) {
		const { fechaFin, cuotasPagadas = {} } = contrato;
		const maxPagada = Math.max(0, ...Object.keys(cuotasPagadas).map(Number));
		const cuotas = [];
		for (let n = 1;; n++) {
			const cuota = cuotaDe(contrato, n, hoy);
			const causada = cuota.inicio <= hoy && (n === 1 || !fechaFin || cuota.inicio < fechaFin);
			if (!causada && n > maxPagada) break;
			if (causada || cuota.pagoId) cuotas.push(cuota);
		}
		return cuotas;
	}
	function proximasCuotas(contrato, cuantas, hoy = fechaLocal()) {
		const cuotas = [];
		if (contrato.estado === "terminado") return cuotas;
		for (let n = 1; cuotas.length < cuantas; n++) {
			const cuota = cuotaDe(contrato, n, hoy);
			if (cuota.inicio > hoy && !cuota.pagoId) cuotas.push(cuota);
		}
		return cuotas;
	}
	function pagadoHasta(contrato, hoy = fechaLocal()) {
		var _contrato$cuotasPagad3;
		let n = 0;
		while ((_contrato$cuotasPagad3 = contrato.cuotasPagadas) === null || _contrato$cuotasPagad3 === void 0 ? void 0 : _contrato$cuotasPagad3[n + 1]) n++;
		return n ? cuotaDe(contrato, n, hoy).fin : null;
	}
	function saldoDe(contrato, hoy = fechaLocal()) {
		const pendientes = cuotasDe(contrato, hoy).filter((c) => !c.pagoId);
		const vencidas = pendientes.filter((c) => c.vencida);
		const suma = (lista) => lista.reduce((s, c) => s + c.monto, 0);
		return {
			pendientes,
			vencidas,
			proxima: contrato.pagaAlFinal || contrato.fechaFin ? null : proximasCuotas(contrato, 1, hoy)[0] || null,
			total: suma(pendientes),
			totalVencido: suma(vencidas)
		};
	}
	function porVencer(saldo, hoy = fechaLocal(), dias = 5) {
		return [...saldo.pendientes, saldo.proxima].filter((c) => c && !c.vencida && diasEntre(hoy, c.vence) <= dias);
	}
	function llavesPorDevolver({ estado, entrega, devolucion }) {
		if (estado !== "terminado") return 0;
		return Math.max(0, ((entrega === null || entrega === void 0 ? void 0 : entrega.llaves) || 0) - ((devolucion === null || devolucion === void 0 ? void 0 : devolucion.llaves) || 0));
	}
	function retiroPedido(contrato, retiros) {
		if (contrato.estado !== "activo") return null;
		return retiros.find((r) => r.id === contrato.id && r.estado === "pedido") || null;
	}
	function camarasPorQuitar(contrato, camaras) {
		return camaras.filter((c) => {
			var _contrato$camaras;
			return ((_contrato$camaras = contrato.camaras) === null || _contrato$camaras === void 0 ? void 0 : _contrato$camaras.includes(c.id)) && (contrato.estado === "terminado" || !c.puestos.includes(contrato.puesto));
		});
	}
	function estadoDeuda(deuda, abonos, hoy = fechaLocal()) {
		const total = deuda.cuota * deuda.cuotas;
		const abonado = abonos.filter((a) => a.deudaId === deuda.id && !a.anulado).reduce((s, a) => s + a.monto, 0);
		const pagado = deuda.cuota * deuda.pagadasAntes + abonado;
		const falta = Math.max(0, total - pagado);
		const cubiertas = Math.min(deuda.cuotas, Math.floor(pagado / deuda.cuota));
		const proxima = falta > 0 ? sumarMeses(deuda.primeraFecha, Math.min(cubiertas, deuda.cuotas - 1)) : null;
		return {
			total,
			pagado,
			falta,
			cubiertas,
			proxima,
			ultima: sumarMeses(deuda.primeraFecha, deuda.cuotas - 1),
			valorProxima: Math.min(falta, deuda.cuota * (cubiertas + 1) - pagado),
			atrasada: !!proxima && proxima < hoy
		};
	}
	function armarPuestos(datos, hoy = fechaLocal()) {
		const porId = (lista) => new Map(lista.map((x) => [x.id, x]));
		const puestos = porId(datos.puestos);
		const contratos = porId(datos.contratos);
		const clientes = porId(datos.clientes);
		const vehiculos = porId(datos.vehiculos);
		return Array.from({ length: 20 }, (_, i) => {
			const numero = i + 1;
			const puesto = puestos.get(String(numero));
			const contrato = (puesto === null || puesto === void 0 ? void 0 : puesto.contratoId) ? contratos.get(puesto.contratoId) : null;
			const base = {
				numero,
				camaras: datos.camaras.filter((c) => c.puestos.includes(numero))
			};
			if (!contrato) return {
				...base,
				estado: "libre",
				contrato: null
			};
			const saldo = saldoDe(contrato, hoy);
			return {
				...base,
				contrato,
				saldo,
				cliente: clientes.get(contrato.clienteId),
				vehiculo: vehiculos.get(contrato.vehiculoId),
				estado: saldo.vencidas.length ? "mora" : "ocupado"
			};
		});
	}
	function resumenFinanciero(datos, hoy = fechaLocal()) {
		const mes = hoy.slice(0, 7);
		const suma = (lista) => lista.reduce((s, x) => s + x.monto, 0);
		const pagos = datos.pagos.filter((p) => !p.anulado);
		const gastos = datos.gastos.filter((g) => !g.anulado);
		const saldos = datos.contratos.map((c) => saldoDe(c, hoy));
		const recaudado = suma(pagos);
		const gastado = suma(gastos);
		return {
			recaudado,
			gastado,
			neto: recaudado - gastado,
			cobradoMes: suma(pagos.filter((p) => p.fecha.startsWith(mes))),
			porCobrar: saldos.reduce((s, x) => s + x.total, 0),
			vencido: saldos.reduce((s, x) => s + x.totalVencido, 0)
		};
	}
	function resumenMes(datos, mes) {
		const delMes = (lista) => lista.filter((x) => x.fecha.startsWith(mes));
		const suma = (lista) => lista.filter((x) => !x.anulado).reduce((s, x) => s + x.monto, 0);
		const pagos = delMes(datos.pagos);
		const gastos = delMes(datos.gastos);
		const abonos = delMes(datos.abonos);
		const [entro, gastado, abonado] = [
			pagos,
			gastos,
			abonos
		].map(suma);
		const movimientos = [
			...pagos.map((x) => ({
				...x,
				clase: "pago"
			})),
			...gastos.map((x) => ({
				...x,
				clase: "gasto"
			})),
			...abonos.map((x) => ({
				...x,
				clase: "abono"
			}))
		].sort((a, b) => b.fecha.localeCompare(a.fecha));
		return {
			entro,
			gastado,
			abonado,
			queda: entro - gastado - abonado,
			movimientos
		};
	}
	//#endregion
	//#region respaldo/excel.js
	var escapar$1 = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
	var XML = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>";
	var TIPOS = "http://schemas.openxmlformats.org";
	var REL = `${TIPOS}/officeDocument/2006/relationships`;
	var PRINCIPAL = `${TIPOS}/spreadsheetml/2006/main`;
	function partesExcel(hojas) {
		const celda = (v, estilo) => typeof v === "number" ? `<c s="${v >= 1e3 ? 2 : estilo}"><v>${v}</v></c>` : `<c s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar$1(v !== null && v !== void 0 ? v : "")}</t></is></c>`;
		const hoja = (filas) => {
			return `${XML}<worksheet xmlns="${PRINCIPAL}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${filas[0].map((_, i) => Math.min(40, Math.max(...filas.map((f) => {
				var _f$i;
				return String((_f$i = f[i]) !== null && _f$i !== void 0 ? _f$i : "").length;
			})) + 3)).map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols><sheetData>${filas.map((f, i) => `<row>${f.map((v) => celda(v, i ? 0 : 1)).join("")}</row>`).join("")}</sheetData></worksheet>`;
		};
		const cada = (f) => hojas.map(([nombre, filas], i) => f(i + 1, nombre, filas)).join("");
		return [
			["[Content_Types].xml", `${XML}<Types xmlns="${TIPOS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${cada((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`],
			["_rels/.rels", `${XML}<Relationships xmlns="${TIPOS}/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
			["xl/workbook.xml", `${XML}<workbook xmlns="${PRINCIPAL}" xmlns:r="${REL}"><sheets>${cada((n, nombre) => `<sheet name="${escapar$1(nombre)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`],
			["xl/_rels/workbook.xml.rels", `${XML}<Relationships xmlns="${TIPOS}/package/2006/relationships">${cada((n) => `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
			["xl/styles.xml", `${XML}<styleSheet xmlns="${PRINCIPAL}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
			...hojas.map(([, filas], i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(filas)])
		];
	}
	//#endregion
	//#region src/datos/colecciones.js
	var RAIZ = "parqueaderos/san-joseph";
	var COLECCIONES = [
		"puestos",
		"clientes",
		"vehiculos",
		"contratos",
		"pagos",
		"gastos",
		"deudas",
		"abonos",
		"camaras",
		"ajustes",
		"accesos",
		"invitaciones",
		"retiros",
		"registros"
	];
	//#endregion
	//#region respaldo/firestore.js
	var MARCA_FECHA = "firestore/timestamp/1.0";
	function decodificar(v) {
		if ("nullValue" in v) return null;
		if ("integerValue" in v) return Number(v.integerValue);
		if ("timestampValue" in v) {
			const [, segundo, fraccion = ""] = v.timestampValue.match(/^(.+?)(?:\.(\d+))?Z$/);
			return {
				type: MARCA_FECHA,
				seconds: Date.parse(`${segundo}Z`) / 1e3,
				nanoseconds: Number(fraccion.padEnd(9, "0"))
			};
		}
		if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodificar);
		if ("mapValue" in v) return decodificarCampos(v.mapValue.fields);
		for (const tipo of [
			"stringValue",
			"booleanValue",
			"doubleValue"
		]) if (tipo in v) return v[tipo];
		throw new Error(`La base tiene un tipo de dato que la copia no conoce: ${Object.keys(v)}`);
	}
	function decodificarCampos(campos = {}) {
		return Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, decodificar(v)]));
	}
	function codificar(v) {
		if (v === null) return { nullValue: null };
		if (typeof v === "string") return { stringValue: v };
		if (typeof v === "boolean") return { booleanValue: v };
		if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
		if (Array.isArray(v)) return { arrayValue: { values: v.map(codificar) } };
		if (v.type === MARCA_FECHA) return { timestampValue: `${(/* @__PURE__ */ new Date(v.seconds * 1e3)).toISOString().slice(0, 19)}.${String(v.nanoseconds).padStart(9, "0")}Z` };
		return { mapValue: { fields: codificarCampos(v) } };
	}
	var codificarCampos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, codificar(v)]));
	function crearCliente(proyecto, servidor = "https://firestore.googleapis.com") {
		const base = `projects/${proyecto}/databases/(default)/documents`;
		function pedir(ruta, cuerpo) {
			const r = UrlFetchApp.fetch(`${servidor}/v1/${encodeURI(base)}${ruta}`, {
				method: "post",
				contentType: "application/json",
				payload: JSON.stringify(cuerpo),
				headers: {
					Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
					"x-goog-user-project": proyecto
				},
				muteHttpExceptions: true
			});
			const texto = r.getContentText();
			if (r.getResponseCode() !== 200) throw new Error(`Firestore respondió ${r.getResponseCode()}: ${texto.slice(0, 500)}`);
			return JSON.parse(texto);
		}
		function leerTodo({ enUnInstante = true } = {}) {
			const instante = enUnInstante ? { readTime: (/* @__PURE__ */ new Date(Date.now() - 5e3)).toISOString() } : {};
			const leer = (nombre) => pedir(`/${RAIZ}:runQuery`, {
				structuredQuery: { from: [{ collectionId: nombre }] },
				...instante
			}).filter((r) => r.document).map(({ document: d }) => ({
				...decodificarCampos(d.fields),
				id: d.name.slice(d.name.lastIndexOf("/") + 1)
			}));
			const { collectionIds = [] } = pedir(`/${RAIZ}:listCollectionIds`, { pageSize: 100 });
			return Object.fromEntries([...new Set([...COLECCIONES, ...collectionIds])].map((n) => [n, leer(n)]));
		}
		function escribirTodo(datos) {
			let tanda = [];
			let peso = 0;
			const enviar = () => {
				if (tanda.length) pedir(":commit", { writes: tanda });
				tanda = [];
				peso = 0;
			};
			for (const [nombre, lista] of Object.entries(datos)) for (const { id, ...campos } of lista) {
				const escritura = { update: {
					name: `${base}/${RAIZ}/${nombre}/${id}`,
					fields: codificarCampos(campos)
				} };
				const suyo = JSON.stringify(escritura).length;
				if (peso + suyo > 4e6 || tanda.length === 300) enviar();
				tanda.push(escritura);
				peso += suyo;
			}
			enviar();
		}
		return {
			leerTodo,
			escribirTodo
		};
	}
	//#endregion
	//#region respaldo/resumen.js
	var suma = (lista) => lista.reduce((s, x) => s + x.monto, 0);
	var diaDe = (marca) => (marca === null || marca === void 0 ? void 0 : marca.seconds) ? fechaLocal(/* @__PURE__ */ new Date(marca.seconds * 1e3)) : "";
	function loQueFalta(contrato, camaras) {
		const llaves = llavesPorDevolver(contrato);
		const sobran = camarasPorQuitar(contrato, camaras).map((c) => c.nombre);
		return [llaves > 0 && (llaves === 1 ? "entregar 1 llave" : `entregar ${llaves} llaves`), sobran.length > 0 && `quitarle el acceso a la cámara ${sobran.join(", ")}`].filter(Boolean).join(" y ");
	}
	function calcularResumen(datos, hoy = fechaLocal()) {
		const desde = sumarDias(hoy, -7);
		const hasta = sumarDias(hoy, -1);
		const enSemana = (f) => !!f && f >= desde && f <= hasta;
		const clientes = new Map(datos.clientes.map((c) => [c.id, c]));
		const vivos = (lista) => lista.filter((x) => !x.anulado);
		const deLaSemana = (lista) => vivos(lista).filter((x) => enSemana(x.fecha)).sort((a, b) => a.fecha.localeCompare(b.fecha));
		const conNombre = (x) => {
			var _clientes$get;
			return {
				...x,
				cliente: ((_clientes$get = clientes.get(x.clienteId)) === null || _clientes$get === void 0 ? void 0 : _clientes$get.nombre) || "Sin nombre"
			};
		};
		const pagos = deLaSemana(datos.pagos).map(conNombre);
		const gastos = deLaSemana(datos.gastos);
		const abonos = deLaSemana(datos.abonos);
		const todos = [
			...datos.pagos.map((x) => ({
				...conNombre(x),
				clase: "Pago"
			})),
			...datos.gastos.map((x) => ({
				...x,
				clase: "Gasto"
			})),
			...datos.abonos.map((x) => ({
				...x,
				clase: "Cuota de deuda"
			}))
		];
		const contratos = datos.contratos.map((c) => ({
			...conNombre(c),
			saldo: saldoDe(c, hoy)
		}));
		return {
			hoy,
			desde,
			hasta,
			pagos,
			gastos,
			abonos,
			vencidos: contratos.filter((c) => c.saldo.vencidas.length).sort((a, b) => a.saldo.vencidas[0].vence.localeCompare(b.saldo.vencidas[0].vence)),
			proximos: contratos.flatMap((c) => porVencer(c.saldo, hoy, 7).map((cuota) => ({
				...c,
				cuota
			}))).sort((a, b) => a.cuota.vence.localeCompare(b.cuota.vence)),
			entro: suma(pagos),
			gastado: suma(gastos),
			abonado: suma(abonos),
			ocupados: armarPuestos(datos, hoy).filter((p) => p.contrato).length,
			finanzas: resumenFinanciero(datos, hoy),
			mes: {
				nombre: nombreMes(hasta.slice(0, 7)),
				...resumenMes(datos, hasta.slice(0, 7))
			},
			tardios: vivos(todos).filter((x) => x.fecha < desde && enSemana(diaDe(x.creadoEn))),
			anulados: todos.filter((x) => x.anulado && enSemana(diaDe(x.anuladoEn))),
			entradas: contratos.filter((c) => enSemana(c.fechaInicio)),
			salidas: contratos.filter((c) => c.estado === "terminado" && enSemana(c.fechaFin)),
			porDevolver: contratos.map((c) => ({
				...c,
				falta: loQueFalta(c, datos.camaras)
			})).filter((c) => c.falta),
			retiros: contratos.map((c) => ({
				...c,
				retiro: retiroPedido(c, datos.retiros)
			})).filter((c) => c.retiro).sort((a, b) => a.retiro.fecha.localeCompare(b.retiro.fecha)),
			porAceptar: datos.registros.filter((x) => x.estado === "lleno"),
			cambioDePrecio: cambioProgramado(cambiosDeTarifa(datos), hoy),
			deudas: datos.deudas.map((d) => ({
				...d,
				...estadoDeuda(d, datos.abonos, hoy)
			}))
		};
	}
	var escapar = (t) => String(t !== null && t !== void 0 ? t : "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
	function correoHtml(r, { avisos = [], enlaceCarpeta = "" } = {}) {
		const corta = (f) => fechaCorta(f, r.hoy);
		const fila = (izquierda, detalle, valor, color = "#1d2433") => `<tr>
<td style="padding:8px 8px 8px 0;border-bottom:1px solid #e3e6ec">${escapar(izquierda)}${detalle ? `<br><span style="color:#5b6475;font-size:14px">${escapar(detalle)}</span>` : ""}</td>
<td style="padding:8px 0;border-bottom:1px solid #e3e6ec;text-align:right;white-space:nowrap;font-weight:bold;color:${color}">${escapar(valor)}</td></tr>`;
		const seccion = (titulo, filas, vacio) => filas.length || vacio ? `<h2 style="font-size:18px;margin:28px 0 4px">${escapar(titulo)}</h2>${filas.length ? `<table style="width:100%;border-collapse:collapse;font-size:16px">${filas.join("")}</table>` : `<p style="margin:4px 0;color:#5b6475">${escapar(vacio)}</p>`}` : "";
		const quien = (c) => `${c.cliente}, ${formatoPlaca(c.vehiculoId)}`;
		const lugar = (c) => c.estado === "activo" ? `Puesto ${c.puesto}` : "Ya salió";
		const movimiento = (x) => [`${x.clase}: ${x.cliente || x.descripcion || x.nombre}`, x.etiqueta];
		const queda = r.entro - r.gastado - r.abonado;
		const rojo = "#b3261e";
		return `<div style="font-family:Arial,sans-serif;color:#1d2433;max-width:600px;margin:0 auto;line-height:1.4">
<h1 style="font-size:22px;margin:0">${escapar(NOMBRE)}</h1>
<p style="margin:2px 0 16px;color:#5b6475">Semana del ${escapar(corta(r.desde))} al ${escapar(corta(r.hasta))}</p>
${avisos.map((a) => `<p style="background:#fdecea;color:${rojo};padding:12px;font-weight:bold">${escapar(a)}</p>`).join("")}
<p style="font-size:18px;margin:0">Entraron <b>${formatoPesos(r.entro)}</b>. ${r.finanzas.vencido > 0 ? `Hay <b style="color:${rojo}">${formatoPesos(r.finanzas.vencido)}</b> vencidos sin pagar.` : "Nadie tiene pagos vencidos."} ${r.ocupados} de 20 puestos están ocupados.</p>
${seccion("Por resolver en la app", [...r.porAceptar.map((x) => fila(`${x.datos.nombre}, ${formatoPlaca(x.datos.placa)}`, `Se registró para el puesto ${x.puesto}. Falta aceptarlo${x.pago ? ` y confirmar su pago (${x.pago})` : ""}`, "")), ...r.retiros.map((c) => fila(quien(c), `Puesto ${c.puesto}. Pidió retirarse el ${corta(c.retiro.fecha)}`, ""))])}
${r.cambioDePrecio ? seccion(`Precio base desde el ${corta(r.cambioDePrecio.desde)}`, [fila("Automóvil", "", `${formatoPesos(r.cambioDePrecio.auto.mes)} al mes`), fila("Camioneta", "", `${formatoPesos(r.cambioDePrecio.camioneta.mes)} al mes`)]) : ""}
${seccion("Pagos vencidos", r.vencidos.map((c) => fila(quien(c), `${lugar(c)}, venció el ${corta(c.saldo.vencidas[0].vence)}`, formatoPesos(c.saldo.totalVencido), rojo)))}
${seccion("Vencen en los próximos 7 días", r.proximos.map((c) => fila(quien(c), `${lugar(c)}, vence el ${corta(c.cuota.vence)}`, formatoPesos(c.cuota.monto))), "Ninguno.")}
${seccion("Pagos recibidos", r.pagos.map((p) => fila(`${p.cliente}, ${formatoPlaca(p.vehiculoId)}`, `${p.etiqueta}, ${p.metodo}, ${corta(p.fecha)}`, formatoPesos(p.monto))), "No se anotaron pagos esta semana.")}
${seccion("Gastos", r.gastos.map((g) => fila(g.descripcion, corta(g.fecha), formatoPesos(g.monto))), "No se anotaron gastos esta semana.")}
${seccion("Cuentas", [
			fila("Entró", "", formatoPesos(r.entro)),
			fila("Gastos", "", formatoPesos(r.gastado)),
			...r.deudas.length || r.abonado ? [fila("Pago de deuda", "", formatoPesos(r.abonado))] : [],
			fila(queda < 0 ? "Faltó en la semana" : "Quedó en la semana", "", formatoPesos(Math.abs(queda)), queda < 0 ? rojo : void 0),
			fila(`${r.mes.queda < 0 ? "Faltó" : "Quedó"} en ${r.mes.nombre.toLowerCase()}`, "", formatoPesos(Math.abs(r.mes.queda)), r.mes.queda < 0 ? rojo : void 0)
		])}
${seccion("Deuda", r.deudas.map((d) => fila(d.nombre, d.falta ? `${d.cubiertas} de ${d.cuotas} cuotas pagadas. Próxima: ${corta(d.proxima)}${d.atrasada ? ", atrasada" : ""}` : "Pagada", d.falta ? `Faltan ${formatoPesos(d.falta)}` : "", d.atrasada ? rojo : void 0)))}
${seccion("Entraron", r.entradas.map((c) => fila(quien(c), `Puesto ${c.puesto}, desde el ${corta(c.fechaInicio)}`, "")))}
${seccion("Salieron", r.salidas.map((c) => fila(quien(c), `Puesto ${c.puesto}, el ${corta(c.fechaFin)}`, c.saldo.total ? `Debe ${formatoPesos(c.saldo.total)}` : "", rojo)))}
${seccion("Llaves y cámaras pendientes", r.porDevolver.map((c) => fila(quien(c), `${lugar(c)}. Falta ${c.falta}`, "")))}
${seccion("Anotados tarde, con fecha de semanas anteriores", r.tardios.map((x) => fila(movimiento(x)[0], [x.etiqueta, corta(x.fecha)].filter(Boolean).join(", "), formatoPesos(x.monto))))}
${seccion("Anulados esta semana", r.anulados.map((x) => fila(movimiento(x)[0], `Motivo: ${x.motivoAnulacion}`, formatoPesos(x.monto))))}
<h2 style="font-size:18px;margin:28px 0 4px">Copia de seguridad</h2>
<p style="margin:4px 0">${enlaceCarpeta ? `La copia de hoy quedó guardada en <a href="${escapar(enlaceCarpeta)}">Google Drive</a>. Si la aplicación se cae, abre el archivo de Excel: tiene quién está en cada puesto, su teléfono y cuánto debe. Los archivos tienen datos personales, no los reenvíes.` : "La copia de hoy quedó guardada en el Google Drive del administrador."}</p>
</div>`;
	}
	function hojasExcel(datos, hoy = fechaLocal()) {
		const clientes = new Map(datos.clientes.map((c) => [c.id, c]));
		const vehiculos = new Map(datos.vehiculos.map((v) => [v.id, v]));
		const persona = (id) => {
			const c = clientes.get(id) || {};
			return [
				c.nombre || "",
				c.cedula || "",
				c.telefono || ""
			];
		};
		const estado = (x) => x.anulado ? `Anulado: ${x.motivoAnulacion}` : "";
		const porFecha = (lista) => [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha));
		const contrato = (c) => {
			var _s$pendientes$;
			const v = vehiculos.get(c.vehiculoId) || {};
			const s = saldoDe(c, hoy);
			return [
				...persona(c.clienteId),
				formatoPlaca(c.vehiculoId),
				v.tipo || "",
				v.color || "",
				formatoFecha(c.fechaInicio),
				c.duracion === "mes" ? "Mensual" : "Diario",
				precioActual(c, hoy),
				s.total,
				s.totalVencido,
				formatoFecha((_s$pendientes$ = s.pendientes[0]) === null || _s$pendientes$ === void 0 ? void 0 : _s$pendientes$.vence),
				formatoFecha(pagadoHasta(c, hoy))
			];
		};
		const subida = (c) => {
			const p = precioProgramado(c, hoy);
			return p ? `${formatoPesos(p.valor)} desde el ${formatoFecha(p.desde)}` : "";
		};
		const TITULOS = [
			"Cliente",
			"Cédula",
			"Teléfono",
			"Placa",
			"Tipo",
			"Vehículo",
			"Desde",
			"Cobro",
			"Valor",
			"Debe",
			"Vencido",
			"Vence el",
			"Pagado hasta"
		];
		return [
			["Puestos", [[
				"Puesto",
				...TITULOS,
				"Precio que viene",
				"Llaves entregadas",
				"Cámaras que ve"
			], ...armarPuestos(datos, hoy).map((p) => {
				var _p$contrato$entrega;
				return p.contrato ? [
					p.numero,
					...contrato(p.contrato),
					subida(p.contrato),
					((_p$contrato$entrega = p.contrato.entrega) === null || _p$contrato$entrega === void 0 ? void 0 : _p$contrato$entrega.llaves) || 0,
					datos.camaras.filter((c) => {
						var _p$contrato$camaras;
						return (_p$contrato$camaras = p.contrato.camaras) === null || _p$contrato$camaras === void 0 ? void 0 : _p$contrato$camaras.includes(c.id);
					}).map((c) => c.nombre).join(", ")
				] : [p.numero, "Libre"];
			})]],
			["Ya salieron", [[
				"Puesto",
				...TITULOS,
				"Salió el",
				"Falta"
			], ...datos.contratos.filter((c) => c.estado === "terminado").sort((a, b) => b.fechaFin.localeCompare(a.fechaFin)).map((c) => [
				c.puesto,
				...contrato(c),
				formatoFecha(c.fechaFin),
				loQueFalta(c, datos.camaras)
			])]],
			["Pagos", [[
				"Fecha",
				"Cliente",
				"Cédula",
				"Teléfono",
				"Placa",
				"Puesto",
				"Cuota",
				"Valor",
				"Medio",
				"Anulado"
			], ...porFecha(datos.pagos).map((p) => [
				formatoFecha(p.fecha),
				...persona(p.clienteId),
				formatoPlaca(p.vehiculoId),
				p.puesto,
				p.etiqueta,
				p.monto,
				p.metodo,
				estado(p)
			])]],
			["Gastos", [[
				"Fecha",
				"Categoría",
				"Descripción",
				"Valor",
				"Anulado"
			], ...porFecha(datos.gastos).map((g) => [
				formatoFecha(g.fecha),
				g.categoria,
				g.descripcion,
				g.monto,
				estado(g)
			])]],
			["Deudas", [[
				"A quién",
				"Valor de la cuota",
				"Cuotas",
				"Primera cuota",
				"Pagado",
				"Falta"
			], ...datos.deudas.map((d) => {
				const e = estadoDeuda(d, datos.abonos, hoy);
				return [
					d.nombre,
					d.cuota,
					d.cuotas,
					formatoFecha(d.primeraFecha),
					e.pagado,
					e.falta
				];
			})]],
			["Pagos de deudas", [[
				"Fecha",
				"A quién",
				"Valor",
				"Medio",
				"Anulado"
			], ...porFecha(datos.abonos).map((a) => [
				formatoFecha(a.fecha),
				a.nombre,
				a.monto,
				a.metodo,
				estado(a)
			])]]
		];
	}
	//#endregion
	//#region respaldo/principal.js
	var CARPETA = `${NOMBRE} - Copias de seguridad`;
	var TIPO_EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
	var TIPO_CARPETA = "application/vnd.google-apps.folder";
	var MAXIMO_ADJUNTOS = 15e6;
	var propiedades = () => PropertiesService.getScriptProperties();
	var ajuste = (nombre, defecto) => (propiedades().getProperty(nombre) || "").trim() || defecto;
	var lista = (texto) => texto.split(/[,;\s]+/).filter(Boolean);
	var administrador = () => Session.getEffectiveUser().getEmail();
	var conCopia = () => lista(ajuste("CORREOS_COPIA", administrador()));
	function soloResumen() {
		const yaReciben = conCopia().map((c) => c.toLowerCase());
		return lista(ajuste("CORREOS", "")).filter((c) => !yaReciben.includes(c.toLowerCase()));
	}
	var cliente = () => crearCliente(ajuste("PROYECTO", "parksanjoseph"), ajuste("SERVIDOR"));
	var contar = (datos) => Object.values(datos).reduce((s, registros) => s + registros.length, 0);
	function carpeta() {
		const guardada = propiedades().getProperty("CARPETA");
		if (guardada) try {
			const f = Drive.Files.get(guardada, { fields: "id,webViewLink,trashed" });
			if (!f.trashed) return f;
		} catch {}
		const nueva = Drive.Files.create({
			name: CARPETA,
			mimeType: TIPO_CARPETA
		}, null, { fields: "id,webViewLink" });
		propiedades().setProperty("CARPETA", nueva.id);
		return nueva;
	}
	function guardarCopia(datos, hoy) {
		const destino = carpeta();
		const json = Utilities.newBlob(JSON.stringify({
			fecha: hoy,
			version: 1,
			...datos
		}), "application/json", `parqueadero-${hoy}.json`);
		const partes = partesExcel(hojasExcel(datos, hoy)).map(([nombre, xml]) => Utilities.newBlob(xml, "application/xml", nombre));
		const excel = Utilities.zip(partes, `parqueadero-${hoy}.xlsx`).setContentType(TIPO_EXCEL);
		for (const archivo of [json, excel]) Drive.Files.create({
			name: archivo.getName(),
			parents: [destino.id]
		}, archivo, { fields: "id" });
		return {
			enlace: destino.webViewLink,
			archivos: [excel, json]
		};
	}
	function enviarResumenSemanal() {
		try {
			const hoy = fechaLocal();
			const datos = cliente().leerTodo();
			const total = contar(datos);
			const anterior = Number(propiedades().getProperty("REGISTROS") || 0);
			const avisos = [];
			if (total < anterior) avisos.push(`La base tiene ${total} registros y en la copia anterior tenía ${anterior}. La aplicación no borra datos: revisa qué pasó y conserva las copias anteriores.`);
			else if (!total) avisos.push("La base de datos todavía está vacía.");
			const copia = guardarCopia(datos, hoy);
			let adjuntos = copia.archivos;
			if (adjuntos.reduce((s, a) => s + a.getBytes().length, 0) > MAXIMO_ADJUNTOS) {
				adjuntos = adjuntos.slice(0, 1);
				avisos.push("La copia completa pesa mucho para enviarla por correo. Está en Google Drive.");
			}
			const r = calcularResumen(datos, hoy);
			const mensaje = {
				name: NOMBRE,
				subject: `Resumen del parqueadero, ${fechaCorta(r.desde, hoy)} al ${fechaCorta(r.hasta, hoy)}`,
				body: "Abre este correo en un programa que muestre HTML."
			};
			MailApp.sendEmail({
				...mensaje,
				to: conCopia().join(","),
				htmlBody: correoHtml(r, {
					avisos,
					enlaceCarpeta: copia.enlace
				}),
				attachments: adjuntos
			});
			if (soloResumen().length) MailApp.sendEmail({
				...mensaje,
				to: soloResumen().join(","),
				htmlBody: correoHtml(r, { avisos })
			});
			propiedades().setProperty("REGISTROS", String(total));
		} catch (e) {
			MailApp.sendEmail({
				to: conCopia().join(","),
				name: NOMBRE,
				subject: "Falló el resumen semanal del parqueadero",
				body: `Esta semana no se completó la copia de seguridad o el envío del resumen. Las copias anteriores siguen en Google Drive.\n\nDetalle: ${e.message}`
			});
			throw e;
		}
	}
	function activar() {
		enviarResumenSemanal();
		for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction() === "enviarResumenSemanal") ScriptApp.deleteTrigger(t);
		ScriptApp.newTrigger("enviarResumenSemanal").timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).create();
		console.log(`Listo. Cada lunes entre las 7 y las 8 a. m. llegará el resumen con la copia a ${conCopia().join(", ")}${soloResumen().length ? `, y solo el resumen a ${soloResumen().join(", ")}` : ""}.`);
	}
	var canonico = (v) => JSON.stringify(v, (_, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x);
	function ultimaCopia() {
		const { files } = Drive.Files.list({
			q: `'${carpeta().id}' in parents and mimeType = 'application/json' and trashed = false`,
			orderBy: "createdTime desc",
			pageSize: 1,
			fields: "files(id)"
		});
		if (!files.length) throw new Error("No hay copias en la carpeta de Google Drive.");
		return files[0].id;
	}
	function leerArchivo(id) {
		const r = UrlFetchApp.fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {
			headers: { Authorization: `Bearer ${ScriptApp.getOAuthToken()}` },
			muteHttpExceptions: true
		});
		if (r.getResponseCode() !== 200) throw new Error("No se pudo abrir ese archivo de Google Drive.");
		return JSON.parse(r.getContentText("UTF-8"));
	}
	function restaurarCopia() {
		const { fecha, version, ...copia } = leerArchivo(ajuste("COPIA") || ultimaCopia());
		if (version !== 1 || !Array.isArray(copia.contratos) || !Array.isArray(copia.pagos)) throw new Error("El archivo no es una copia del parqueadero.");
		if (!contar(copia)) throw new Error("Esa copia está vacía. Elige otra en la propiedad COPIA.");
		const base = cliente();
		const actual = base.leerTodo({ enUnInstante: false });
		for (const n of Object.keys(actual)) {
			const enCopia = new Map((copia[n] || []).map((x) => [x.id, canonico(x)]));
			if (actual[n].some((x) => enCopia.get(x.id) !== canonico(x))) throw new Error("La base de datos ya tiene información distinta a la copia. No se cambió nada.");
		}
		base.escribirTodo(copia);
		const total = contar(base.leerTodo({ enUnInstante: false }));
		if (total !== contar(copia)) throw new Error(`La restauración quedó incompleta: ${total} de ${contar(copia)} registros. Ejecútala otra vez.`);
		console.log(`Listo. Se restauraron ${total} registros de la copia del ${fecha}.`);
	}
	//#endregion
	exports.activar = activar;
	exports.enviarResumenSemanal = enviarResumenSemanal;
	exports.restaurarCopia = restaurarCopia;
	return exports;
})({});
function activar() {
	Respaldo.activar();
}
function enviarResumenSemanal() {
	Respaldo.enviarResumenSemanal();
}
function restaurarCopia() {
	Respaldo.restaurarCopia();
}
