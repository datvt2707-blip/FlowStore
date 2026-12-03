import fs from "node:fs";
import zlib from "node:zlib";

/**
 * Pure Node.js ZIP + OOXML (.docx) and A4 Word-ready HTML builder.
 * Zero external npm dependencies required.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const rawBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, "utf8");
    const compressed = zlib.deflateRawSync(rawBuf, { level: 6 });
    const crc = crc32(rawBuf);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export function escXml(text) {
  return String(text ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function makeRun(text, opts = {}) {
  const {
    bold = false,
    italic = false,
    size = 26, // 13pt
    color = "111111",
    font = "Times New Roman",
  } = opts;
  const rPr = [
    `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>`,
    bold ? "<w:b/>" : "",
    italic ? "<w:i/>" : "",
    `<w:color w:val="${color}"/>`,
    `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`,
  ]
    .filter(Boolean)
    .join("");

  // Split by newlines so multiline cells/paragraphs render cleanly
  const lines = String(text ?? "").split("\n");
  const inner = lines
    .map((line, i) => {
      const br = i > 0 ? "<w:br/>" : "";
      return `${br}<w:t xml:space="preserve">${escXml(line)}</w:t>`;
    })
    .join("");

  return `<w:r><w:rPr>${rPr}</w:rPr>${inner}</w:r>`;
}

function makeParagraph(runsOrText, opts = {}) {
  const {
    align = "both", // left | center | right | both
    before = 0,
    after = 100,
    line = 312, // 1.3x
    style = null,
    keepNext = false,
    pageBreakBefore = false,
    indentLeft = 0,
    firstLine = 0,
    shading = null,
    borderBottom = null,
    borderBox = null,
    numId = null,
  } = opts;

  const pPrParts = [];
  if (style) pPrParts.push(`<w:pStyle w:val="${style}"/>`);
  if (keepNext) pPrParts.push("<w:keepNext/>");
  if (pageBreakBefore) pPrParts.push("<w:pageBreakBefore/>");
  if (numId) {
    pPrParts.push(`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr>`);
  }

  const borders = [];
  if (borderBottom) {
    borders.push(`<w:bottom w:val="single" w:sz="6" w:space="4" w:color="${borderBottom}"/>`);
  }
  if (borderBox) {
    borders.push(
      `<w:top w:val="single" w:sz="6" w:space="6" w:color="${borderBox}"/>`,
      `<w:left w:val="single" w:sz="6" w:space="8" w:color="${borderBox}"/>`,
      `<w:bottom w:val="single" w:sz="6" w:space="6" w:color="${borderBox}"/>`,
      `<w:right w:val="single" w:sz="6" w:space="8" w:color="${borderBox}"/>`,
    );
  }
  if (borders.length > 0) pPrParts.push(`<w:pBdr>${borders.join("")}</w:pBdr>`);
  if (shading) pPrParts.push(`<w:shd w:val="clear" w:color="auto" w:fill="${shading}"/>`);

  pPrParts.push(`<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>`);
  if (indentLeft || firstLine) {
    pPrParts.push(
      `<w:ind w:left="${indentLeft}"${firstLine ? ` w:firstLine="${firstLine}"` : ""}/>`,
    );
  }
  pPrParts.push(`<w:jc w:val="${align}"/>`);

  const runsXml = Array.isArray(runsOrText)
    ? runsOrText.map((r) => (typeof r === "string" ? makeRun(r) : makeRun(r.text, r))).join("")
    : makeRun(runsOrText, opts);

  return `<w:p><w:pPr>${pPrParts.join("")}</w:pPr>${runsXml}</w:p>`;
}

// Total usable width on A4 (11906 - 1701 left - 1134 right = 9071 twips)
const USABLE_WIDTH = 9070;

function makeTable(headers, rows, opts = {}) {
  const colCount = headers.length;
  const colWidths =
    opts.widths && opts.widths.length === colCount
      ? opts.widths
      : Array.from({ length: colCount }, () => Math.floor(USABLE_WIDTH / colCount));
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const headerFill = opts.headerFill || "D9E2F3";
  const borderColor = opts.borderColor || "666666";
  const cellSize = opts.fontSize || 22; // 11pt inside dense tables

  const tblGrid = colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join("");
  const borders = [
    `<w:top w:val="single" w:sz="6" w:space="0" w:color="${borderColor}"/>`,
    `<w:left w:val="single" w:sz="6" w:space="0" w:color="${borderColor}"/>`,
    `<w:bottom w:val="single" w:sz="6" w:space="0" w:color="${borderColor}"/>`,
    `<w:right w:val="single" w:sz="6" w:space="0" w:color="${borderColor}"/>`,
    `<w:insideH w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>`,
    `<w:insideV w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>`,
  ].join("");

  const renderCell = (content, width, isHeader, rowShading = null) => {
    const fill = isHeader ? headerFill : rowShading;
    const shd = fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : "";
    const p = makeParagraph(
      {
        text: content,
        bold: isHeader,
        size: cellSize,
        color: isHeader ? "111111" : "1A1A1A",
      },
      {
        align: isHeader ? "center" : opts.alignLeft ? "left" : "left",
        before: 20,
        after: 20,
        line: 264,
      },
    );
    return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${shd}<w:vAlign w:val="center"/></w:tcPr>${p}</w:tc>`;
  };

  const headerRow = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${headers
    .map((h, i) => renderCell(h, colWidths[i], true))
    .join("")}</w:tr>`;

  const bodyRows = rows
    .map((row, rIdx) => {
      const zebra = opts.zebra && rIdx % 2 === 1 ? "F7F9FC" : null;
      const cells = row
        .map((cell, cIdx) => renderCell(cell ?? "", colWidths[cIdx], false, zebra))
        .join("");
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
    })
    .join("");

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${totalW}" w:type="dxa"/>
      <w:tblBorders>${borders}</w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="70" w:type="dxa"/><w:left w:w="100" w:type="dxa"/>
        <w:bottom w:w="70" w:type="dxa"/><w:right w:w="100" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>
    <w:tblGrid>${tblGrid}</w:tblGrid>
    ${headerRow}
    ${bodyRows}
  </w:tbl>`;
}

function makeDiagramBox(diagram) {
  // Structured Word-native diagram container (always crisp, readable Vietnamese, never breaks)
  const titleBar = `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${USABLE_WIDTH}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="24402F"/></w:tcPr>${makeParagraph(
    { text: diagram.boxTitle, bold: true, size: 22, color: "EDE4D0" },
    { align: "center", before: 30, after: 30, line: 264 },
  )}</w:tc></w:tr>`;

  const rowsXml = diagram.rows
    .map((row) => {
      const cells = row.cells;
      const w = Math.floor(USABLE_WIDTH / cells.length);
      const tcs = cells
        .map((c) => {
          const fill = c.fill || "FAF8F3";
          const txtColor = c.color || "1A1A1A";
          const bold = Boolean(c.bold);
          return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/><w:vAlign w:val="center"/></w:tcPr>${makeParagraph(
            { text: c.text, bold, size: 20, color: txtColor },
            { align: c.align || "center", before: 35, after: 35, line: 252 },
          )}</w:tc>`;
        })
        .join("");
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${tcs}</w:tr>`;
    })
    .join("");

  const borders = [
    `<w:top w:val="single" w:sz="8" w:space="0" w:color="24402F"/>`,
    `<w:left w:val="single" w:sz="8" w:space="0" w:color="24402F"/>`,
    `<w:bottom w:val="single" w:sz="8" w:space="0" w:color="24402F"/>`,
    `<w:right w:val="single" w:sz="8" w:space="0" w:color="24402F"/>`,
    `<w:insideH w:val="single" w:sz="4" w:space="0" w:color="A9873F"/>`,
    `<w:insideV w:val="single" w:sz="4" w:space="0" w:color="A9873F"/>`,
  ].join("");

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${USABLE_WIDTH}" w:type="dxa"/>
      <w:tblBorders>${borders}</w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/>
        <w:bottom w:w="60" w:type="dxa"/><w:right w:w="90" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>
    ${titleBar}
    ${rowsXml}
  </w:tbl>`;
}

export function renderDocxBuffer(docSpec) {
  const bodyParts = [];

  // 1. Cover page
  for (const item of docSpec.cover) {
    if (item.type === "space") {
      bodyParts.push(makeParagraph("", { before: item.twips || 200, after: 0 }));
    } else if (item.type === "p") {
      bodyParts.push(
        makeParagraph(
          { text: item.text, bold: item.bold, italic: item.italic, size: item.size || 26, color: item.color || "111111" },
          { align: item.align || "center", before: item.before || 40, after: item.after || 80, line: 300 },
        ),
      );
    } else if (item.type === "table") {
      bodyParts.push(makeTable(item.headers, item.rows, item.opts || {}));
    }
  }
  bodyParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');

  // 2. Front matter + chapters
  for (const block of docSpec.blocks) {
    switch (block.type) {
      case "pageBreak":
        bodyParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
        break;
      case "h1":
        bodyParts.push(
          makeParagraph(
            { text: block.text, bold: true, size: 28, color: "1F3864" },
            {
              style: "Heading1",
              align: block.center ? "center" : "left",
              before: 180,
              after: 140,
              keepNext: true,
              pageBreakBefore: Boolean(block.pageBreakBefore),
            },
          ),
        );
        break;
      case "h2":
        bodyParts.push(
          makeParagraph(
            { text: block.text, bold: true, size: 26, color: "1F3864" },
            { style: "Heading2", align: "left", before: 160, after: 80, keepNext: true },
          ),
        );
        break;
      case "h3":
        bodyParts.push(
          makeParagraph(
            { text: block.text, bold: true, italic: Boolean(block.italic), size: 26, color: "222222" },
            { style: "Heading3", align: "left", before: 120, after: 60, keepNext: true },
          ),
        );
        break;
      case "p":
        bodyParts.push(
          makeParagraph(block.runs || block.text, {
            align: block.align || "both",
            before: block.before || 0,
            after: block.after ?? 90,
            bold: Boolean(block.bold),
            italic: Boolean(block.italic),
            size: block.size || 26,
            firstLine: block.indent ? 420 : 0,
          }),
        );
        break;
      case "bullet":
        bodyParts.push(
          makeParagraph(block.runs || block.text, {
            align: "both",
            before: 0,
            after: 60,
            numId: 1,
            size: 26,
          }),
        );
        break;
      case "numbered":
        bodyParts.push(
          makeParagraph(block.runs || block.text, {
            align: "both",
            before: 0,
            after: 60,
            numId: 2,
            size: 26,
          }),
        );
        break;
      case "tocRow":
        bodyParts.push(
          makeParagraph(
            { text: block.title, bold: Boolean(block.bold), size: block.bold ? 24 : 23 },
            {
              align: "left",
              before: block.bold ? 60 : 10,
              after: 20,
              line: 276,
              indentLeft: (block.level || 0) * 320,
            },
          ),
        );
        break;
      case "caption":
        bodyParts.push(
          makeParagraph(
            { text: block.text, bold: Boolean(block.bold), italic: block.italic !== false, size: 24, color: "333333" },
            { align: block.align || "center", before: 60, after: 100, keepNext: Boolean(block.keepNext) },
          ),
        );
        break;
      case "code":
        bodyParts.push(
          makeParagraph(
            { text: block.text, size: 20, font: "Consolas", color: "1E293B" },
            {
              align: "left",
              before: 60,
              after: 100,
              line: 240,
              shading: "F4F6F8",
              borderBox: "CBD5E1",
            },
          ),
        );
        break;
      case "table":
        if (block.caption) {
          bodyParts.push(
            makeParagraph(
              { text: block.caption, bold: true, italic: true, size: 24, color: "222222" },
              { align: "left", before: 100, after: 50, keepNext: true },
            ),
          );
        }
        bodyParts.push(makeTable(block.headers, block.rows, { zebra: true, ...(block.opts || {}) }));
        bodyParts.push(makeParagraph("", { before: 0, after: 60 }));
        break;
      case "diagram":
        bodyParts.push(makeDiagramBox(block));
        if (block.caption) {
          bodyParts.push(
            makeParagraph(
              { text: block.caption, italic: true, size: 24, color: "333333" },
              { align: "center", before: 60, after: 120 },
            ),
          );
        }
        break;
    }
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`;

  const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:defaultTabStop w:val="720"/>
  <w:characterSpacingControl w:val="doNotCompress"/>
</w:settings>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>
        <w:sz w:val="26"/><w:szCs w:val="26"/>
        <w:lang w:val="vi-VN" w:eastAsia="vi-VN" w:bidi="vi-VN"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr><w:spacing w:after="100" w:line="312" w:lineRule="auto"/></w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="1F3864"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:outlineLvl w:val="1"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="1F3864"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:outlineLvl w:val="2"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr>
  </w:style>
</w:styles>`;

  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="1">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="•"/>
      <w:lvlJc w:val="left"/>
      <w:pPr><w:ind w:left="540" w:hanging="260"/></w:pPr>
      <w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/></w:rPr>
    </w:lvl>
  </w:abstractNum>
  <w:abstractNum w:abstractNumId="2">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="decimal"/>
      <w:lvlText w:val="%1."/>
      <w:lvlJc w:val="left"/>
      <w:pPr><w:ind w:left="540" w:hanging="260"/></w:pPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
  <w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;

  const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  ${makeParagraph(
    { text: "Báo cáo dự án học phần Thương mại điện tử — Hương Ly · Tiệm Hoa Phố Cổ (ShopHoa)", italic: true, size: 19, color: "666666" },
    { align: "right", before: 0, after: 40, line: 240, borderBottom: "CCCCCC" },
  )}
</w:hdr>`;

  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="CCCCCC"/></w:pBdr>
      <w:jc w:val="center"/>
    </w:pPr>
    <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="20"/><w:color w:val="555555"/></w:rPr><w:t xml:space="preserve">Trang </w:t></w:r>
    <w:fldSimple w:instr="PAGE"><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="20"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>
    <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="20"/><w:color w:val="555555"/></w:rPr><w:t xml:space="preserve"> / </w:t></w:r>
    <w:fldSimple w:instr="NUMPAGES"><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="20"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>
  </w:p>
</w:ftr>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyParts.join("\n")}
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rId4"/>
      <w:footerReference w:type="default" r:id="rId5"/>
      <w:titlePg/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="600" w:footer="600" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  return buildZip([
    { name: "[Content_Types].xml", data: contentTypesXml },
    { name: "_rels/.rels", data: rootRelsXml },
    { name: "word/_rels/document.xml.rels", data: docRelsXml },
    { name: "word/settings.xml", data: settingsXml },
    { name: "word/styles.xml", data: stylesXml },
    { name: "word/numbering.xml", data: numberingXml },
    { name: "word/header1.xml", data: headerXml },
    { name: "word/footer1.xml", data: footerXml },
    { name: "word/document.xml", data: documentXml },
  ]);
}

function escHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHtmlRuns(runsOrText) {
  if (!Array.isArray(runsOrText)) return escHtml(runsOrText).replace(/\n/g, "<br/>");
  return runsOrText
    .map((r) => {
      if (typeof r === "string") return escHtml(r).replace(/\n/g, "<br/>");
      let h = escHtml(r.text).replace(/\n/g, "<br/>");
      if (r.bold) h = `<strong>${h}</strong>`;
      if (r.italic) h = `<em>${h}</em>`;
      return h;
    })
    .join("");
}

export function renderHtmlReport(docSpec) {
  const parts = [];

  parts.push('<section class="cover-page">');
  for (const item of docSpec.cover) {
    if (item.type === "space") {
      parts.push(`<div style="height:${Math.round((item.twips || 200) / 20)}pt"></div>`);
    } else if (item.type === "p") {
      const sz = Math.round((item.size || 26) / 2);
      const cls = [
        item.bold ? "fw-bold" : "",
        item.italic ? "fst-italic" : "",
        `align-${item.align || "center"}`,
      ]
        .filter(Boolean)
        .join(" ");
      parts.push(
        `<p class="${cls}" style="font-size:${sz}pt;color:#${item.color || "111111"}">${escHtml(item.text)}</p>`,
      );
    } else if (item.type === "table") {
      parts.push(renderHtmlTable(item.headers, item.rows));
    }
  }
  parts.push("</section>");

  let listMode = null; // "ul" | "ol" | null
  const closeList = () => {
    if (listMode) {
      parts.push(`</${listMode}>`);
      listMode = null;
    }
  };

  for (const block of docSpec.blocks) {
    if (block.type !== "bullet" && block.type !== "numbered") closeList();
    switch (block.type) {
      case "pageBreak":
        parts.push('<div class="page-break"></div>');
        break;
      case "h1":
        parts.push(
          `<h1 class="${block.pageBreakBefore ? "chapter-break " : ""}${block.center ? "align-center" : ""}">${escHtml(block.text)}</h1>`,
        );
        break;
      case "h2":
        parts.push(`<h2>${escHtml(block.text)}</h2>`);
        break;
      case "h3":
        parts.push(`<h3>${escHtml(block.text)}</h3>`);
        break;
      case "p": {
        const cls = [
          block.bold ? "fw-bold" : "",
          block.italic ? "fst-italic" : "",
          `align-${block.align || "both"}`,
        ]
          .filter(Boolean)
          .join(" ");
        parts.push(`<p class="${cls}">${renderHtmlRuns(block.runs || block.text)}</p>`);
        break;
      }
      case "bullet":
        if (listMode !== "ul") {
          closeList();
          parts.push("<ul>");
          listMode = "ul";
        }
        parts.push(`<li>${renderHtmlRuns(block.runs || block.text)}</li>`);
        break;
      case "numbered":
        if (listMode !== "ol") {
          closeList();
          parts.push("<ol>");
          listMode = "ol";
        }
        parts.push(`<li>${renderHtmlRuns(block.runs || block.text)}</li>`);
        break;
      case "tocRow":
        parts.push(
          `<div class="toc-row ${block.bold ? "fw-bold" : ""}" style="padding-left:${(block.level || 0) * 18}pt">${escHtml(block.title)}</div>`,
        );
        break;
      case "caption":
        parts.push(
          `<p class="caption ${block.bold ? "fw-bold" : ""} align-${block.align || "center"}">${escHtml(block.text)}</p>`,
        );
        break;
      case "code":
        parts.push(`<pre class="code-box">${escHtml(block.text)}</pre>`);
        break;
      case "table":
        if (block.caption) {
          parts.push(`<p class="table-caption">${escHtml(block.caption)}</p>`);
        }
        parts.push(renderHtmlTable(block.headers, block.rows));
        break;
      case "diagram":
        parts.push('<div class="diagram-box">');
        parts.push(`<div class="diagram-title">${escHtml(block.boxTitle)}</div>`);
        parts.push('<table class="diagram-grid">');
        for (const row of block.rows) {
          parts.push("<tr>");
          for (const cell of row.cells) {
            parts.push(
              `<td style="background:#${cell.fill || "FAF8F3"};color:#${cell.color || "1A1A1A"};text-align:${cell.align || "center"};font-weight:${cell.bold ? "700" : "400"}">${escHtml(cell.text).replace(/\n/g, "<br/>")}</td>`,
            );
          }
          parts.push("</tr>");
        }
        parts.push("</table></div>");
        if (block.caption) {
          parts.push(`<p class="caption align-center">${escHtml(block.caption)}</p>`);
        }
        break;
    }
  }
  closeList();

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8"/>
<title>${escHtml(docSpec.metaTitle || "Báo cáo dự án ShopHoa — Hương Ly")}</title>
<style>
  @page { size: A4; margin: 2cm 2cm 2cm 3cm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Times New Roman", Times, serif;
    font-size: 13pt;
    line-height: 1.45;
    color: #111111;
    max-width: 210mm;
    margin: 0 auto;
    padding: 18mm 20mm 18mm 30mm;
    background: #ffffff;
  }
  @media print {
    body { max-width: none; padding: 0; margin: 0; }
    .no-print { display: none !important; }
  }
  .print-bar {
    position: sticky; top: 0; z-index: 20;
    background: #24402f; color: #ede4d0;
    padding: 10px 16px; margin-bottom: 18px;
    display: flex; justify-content: space-between; align-items: center;
    font-family: system-ui, sans-serif; font-size: 13px;
  }
  .print-bar button {
    background: #a9873f; color: #182c20; border: none;
    padding: 7px 14px; font-weight: 600; cursor: pointer;
  }
  .cover-page { min-height: 245mm; display: flex; flex-direction: column; justify-content: flex-start; page-break-after: always; }
  .page-break, .chapter-break { page-break-before: always; }
  h1 { font-size: 14.5pt; color: #1f3864; text-transform: uppercase; margin: 14pt 0 10pt; page-break-after: avoid; }
  h2 { font-size: 13.5pt; color: #1f3864; margin: 12pt 0 6pt; page-break-after: avoid; }
  h3 { font-size: 13pt; color: #222222; margin: 10pt 0 4pt; page-break-after: avoid; }
  p { margin: 0 0 7pt; }
  ul, ol { margin: 0 0 8pt; padding-left: 22pt; }
  li { margin-bottom: 4pt; text-align: justify; }
  .align-center { text-align: center; }
  .align-left { text-align: left; }
  .align-both { text-align: justify; }
  .fw-bold { font-weight: 700; }
  .fst-italic { font-style: italic; }
  table.data-table { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; font-size: 11pt; }
  table.data-table th, table.data-table td { border: 1px solid #666666; padding: 5pt 7pt; vertical-align: middle; }
  table.data-table th { background: #d9e2f3; text-align: center; font-weight: 700; }
  table.data-table tr:nth-child(even) td { background: #f7f9fc; }
  table.data-table tr { page-break-inside: avoid; }
  .table-caption { font-weight: 700; font-style: italic; font-size: 12pt; margin: 8pt 0 4pt; page-break-after: avoid; }
  .caption { font-style: italic; font-size: 12pt; color: #333333; margin: 4pt 0 10pt; }
  .toc-row { font-size: 12pt; line-height: 1.5; border-bottom: 1px dotted #cccccc; padding: 2pt 0; }
  .code-box {
    background: #f4f6f8; border: 1px solid #cbd5e1;
    padding: 8pt 10pt; font-family: Consolas, monospace; font-size: 9.5pt;
    line-height: 1.35; white-space: pre-wrap; margin: 6pt 0 10pt;
  }
  .diagram-box { border: 1.5pt solid #24402f; margin: 8pt 0 4pt; page-break-inside: avoid; }
  .diagram-title { background: #24402f; color: #ede4d0; text-align: center; font-weight: 700; font-size: 11pt; padding: 5pt 8pt; }
  .diagram-grid { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
  .diagram-grid td { border: 1px solid #a9873f; padding: 6pt 8pt; }
</style>
</head>
<body>
<div class="print-bar no-print">
  <span><strong>Hương Ly · Tiệm Hoa Phố Cổ (ShopHoa)</strong> — Bản HTML chuẩn khổ A4 để mở bằng Microsoft Word hoặc In/Lưu PDF</span>
  <button onclick="window.print()">In / Lưu PDF (A4)</button>
</div>
${parts.join("\n")}
</body>
</html>`;
}

function renderHtmlTable(headers, rows) {
  const ths = headers.map((h) => `<th>${escHtml(h)}</th>`).join("");
  const trs = rows
    .map(
      (row) =>
        `<tr>${row.map((c) => `<td>${escHtml(c ?? "").replace(/\n/g, "<br/>")}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<table class="data-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

export function writeFileSyncUtf8OrBuf(filePath, data) {
  fs.writeFileSync(filePath, data);
}
