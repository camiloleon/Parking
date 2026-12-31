// Archivo .xlsx mínimo: texto y números, con la primera fila fija y en negrita.
// Devuelve las partes del archivo; quien llama las comprime.
const escapar = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
  // Caracteres de control que XML no admite.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const TIPOS = 'http://schemas.openxmlformats.org';
const REL = `${TIPOS}/officeDocument/2006/relationships`;
const PRINCIPAL = `${TIPOS}/spreadsheetml/2006/main`;

export function partesExcel(hojas) {
  const celda = (v, estilo) => (typeof v === 'number'
    ? `<c s="${v >= 1000 ? 2 : estilo}"><v>${v}</v></c>`
    : `<c s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(v ?? '')}</t></is></c>`);
  const hoja = filas => {
    const anchos = filas[0].map((_, i) => Math.min(40, Math.max(...filas.map(f => String(f[i] ?? '').length)) + 3));
    return `${XML}<worksheet xmlns="${PRINCIPAL}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      + `<cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${filas.map((f, i) => `<row>${f.map(v => celda(v, i ? 0 : 1)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  };
  const cada = f => hojas.map(([nombre, filas], i) => f(i + 1, nombre, filas)).join('');
  return [
    ['[Content_Types].xml', `${XML}<Types xmlns="${TIPOS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${cada(n => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${TIPOS}/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${PRINCIPAL}" xmlns:r="${REL}"><sheets>${cada((n, nombre) => `<sheet name="${escapar(nombre)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${TIPOS}/package/2006/relationships">${cada(n => `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${XML}<styleSheet xmlns="${PRINCIPAL}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...hojas.map(([, filas], i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(filas)]),
  ];
}
