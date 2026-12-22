import "server-only";

import { crc32 } from "node:zlib";

/**
 * Fichiers d'exemple de la session fictive (M8) : un PDF texte d'une page et un classeur XLSX,
 * écrits à la main pour ne pas ajouter de dépendance. Le vrai contenu vient de l'API ; ces
 * fichiers permettent seulement d'essayer les téléchargements sans elle.
 */

const MENTION = "Document fictif - session de démonstration, sans valeur.";

/** Latin-1 (WinAnsi pour les lettres accentuées du français), caractères PDF échappés. */
function textePdf(texte: string): string {
  return texte
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\xff]/g, "?")
    .replace(/[\\()]/g, (c) => `\\${c}`);
}

/** Une ligne de texte, ou une ligne de tableau dont chaque cellule part d'une colonne fixe. */
export type LignePdf = string | readonly (string | number)[];

/** Lignes de texte que tient la page sous le titre et la mention. */
export const LIGNES_PAR_PAGE = 48;

/**
 * PDF d'une page A4 : un titre, la mention fictive, puis des lignes. Les cellules d'une ligne
 * de tableau sont placées aux abscisses `colonnes` (en points depuis la marge), car la police
 * n'a pas une chasse fixe. Au-delà d'une page, le document l'indique sur sa dernière ligne.
 */
export function pdfFictif(titre: string, lignes: LignePdf[], colonnes: number[] = []): Uint8Array {
  const visibles =
    lignes.length > LIGNES_PAR_PAGE
      ? [
          ...lignes.slice(0, LIGNES_PAR_PAGE - 1),
          `... et ${lignes.length - LIGNES_PAR_PAGE + 1} autres lignes (extrait du document fictif).`,
        ]
      : lignes;
  const texte = (x: number, y: number, t: string | number) =>
    `BT /F1 9 Tf ${x} ${y} Td (${textePdf(String(t))}) Tj ET`;
  const corps = [
    `BT /F1 15 Tf 50 790 Td (${textePdf(titre)}) Tj ET`,
    texte(50, 772, MENTION),
    ...visibles.flatMap((ligne, i) => {
      const y = 750 - i * 13;
      return typeof ligne === "string"
        ? [texte(50, y, ligne)]
        : ligne.map((cellule, c) => texte(50 + (colonnes[c] ?? c * 80), y, cellule));
    }),
  ].join("\n");
  const objets = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
      "/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${Buffer.byteLength(corps, "latin1")} >>\nstream\n${corps}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const positions: number[] = [];
  objets.forEach((o, i) => {
    positions.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n`;
  pdf += positions.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}

export type FeuilleFictive = { nom: string; lignes: (string | number)[][] };

function xml(texte: string): string {
  return texte.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

function colonne(i: number): string {
  return i < 26 ? String.fromCharCode(65 + i) : `A${String.fromCharCode(65 + i - 26)}`;
}

function feuilleXml(f: FeuilleFictive): string {
  const lignes = [[MENTION], ...f.lignes]
    .map((ligne, r) => {
      const cellules = ligne
        .map((v, c) => {
          const ref = `${colonne(c)}${r + 1}`;
          return typeof v === "number"
            ? `<c r="${ref}"><v>${v}</v></c>`
            : `<c r="${ref}" t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cellules}</row>`;
    })
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${lignes}</sheetData></worksheet>`
  );
}

/** Archive ZIP sans compression (méthode « stored »), suffisante pour un XLSX. */
function zip(fichiers: { nom: string; contenu: Buffer }[]): Buffer {
  const locaux: Buffer[] = [];
  const centraux: Buffer[] = [];
  let position = 0;
  for (const f of fichiers) {
    const nom = Buffer.from(f.nom, "utf8");
    const crc = crc32(f.contenu);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(f.contenu.length, 18);
    local.writeUInt32LE(f.contenu.length, 22);
    local.writeUInt16LE(nom.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(f.contenu.length, 20);
    central.writeUInt32LE(f.contenu.length, 24);
    central.writeUInt16LE(nom.length, 28);
    central.writeUInt32LE(position, 42);
    locaux.push(local, nom, f.contenu);
    centraux.push(central, nom);
    position += local.length + nom.length + f.contenu.length;
  }
  const repertoire = Buffer.concat(centraux);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(fichiers.length, 8);
  fin.writeUInt16LE(fichiers.length, 10);
  fin.writeUInt32LE(repertoire.length, 12);
  fin.writeUInt32LE(position, 16);
  return Buffer.concat([...locaux, repertoire, fin]);
}

/** Classeur XLSX d'une ou plusieurs feuilles, chaînes en ligne (sans table partagée). */
export function xlsxFictif(feuilles: FeuilleFictive[]): Uint8Array {
  const b = (s: string) => Buffer.from(s, "utf8");
  const tete = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = "http://schemas.openxmlformats.org";
  const fichiers = [
    {
      nom: "[Content_Types].xml",
      contenu: b(
        `${tete}<Types xmlns="${ns}/package/2006/content-types">` +
          `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
          `<Default Extension="xml" ContentType="application/xml"/>` +
          `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
          feuilles
            .map(
              (_, i) =>
                `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
            )
            .join("") +
          "</Types>",
      ),
    },
    {
      nom: "_rels/.rels",
      contenu: b(
        `${tete}<Relationships xmlns="${ns}/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
          "</Relationships>",
      ),
    },
    {
      nom: "xl/workbook.xml",
      contenu: b(
        `${tete}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>` +
          feuilles
            .map(
              (f, i) =>
                `<sheet name="${xml(f.nom.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
            )
            .join("") +
          "</sheets></workbook>",
      ),
    },
    {
      nom: "xl/_rels/workbook.xml.rels",
      contenu: b(
        `${tete}<Relationships xmlns="${ns}/package/2006/relationships">` +
          feuilles
            .map(
              (_, i) =>
                `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
            )
            .join("") +
          "</Relationships>",
      ),
    },
    ...feuilles.map((f, i) => ({
      nom: `xl/worksheets/sheet${i + 1}.xml`,
      contenu: b(feuilleXml(f)),
    })),
  ];
  return new Uint8Array(zip(fichiers));
}
