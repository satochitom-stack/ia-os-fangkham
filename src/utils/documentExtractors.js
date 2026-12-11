import * as XLSX from 'xlsx';

export const MAX_FILES = 5;
export const MAX_FILE_SIZE_MB = 15;
const MAX_EXTRACTED_CHARS = 40000;

/**
 * Format file size for display
 */
export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Read a Blob/File as base64 string (without data URL prefix)
 */
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`ไม่สามารถอ่านไฟล์ "${file.name}" ได้`));
    reader.readAsDataURL(file);
  });
}

/**
 * Decompress raw DEFLATE bytes using native Web Compression Streams API
 */
async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับการแตกไฟล์ .docx (DecompressionStream)');
  }
  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Extract plain text from Word OOXML (.docx) cleanly in pure browser JS
 */
async function extractDocxText(file) {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // Locate End of Central Directory (EOCD: 0x06054b50) scanning backwards
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  let xmlBytes = null;
  const decoder = new TextDecoder('utf-8');

  if (eocdOffset !== -1) {
    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);

    for (let i = 0; i < totalEntries && cdOffset + 46 <= bytes.length; i++) {
      if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
      const compressionMethod = view.getUint16(cdOffset + 10, true);
      const compressedSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);

      const entryName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      if (entryName === 'word/document.xml') {
        const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
        const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
        const payload = bytes.subarray(dataStart, dataStart + compressedSize);

        if (compressionMethod === 0) {
          xmlBytes = payload;
        } else if (compressionMethod === 8) {
          xmlBytes = await inflateRawBytes(payload);
        } else {
          throw new Error(`ไม่รองรับรูปแบบการบีบอัด .docx (method ${compressionMethod})`);
        }
        break;
      }
      cdOffset += 46 + nameLen + extraLen + commentLen;
    }
  }

  if (!xmlBytes) {
    throw new Error(`ไม่พบเนื้อหา word/document.xml ในไฟล์ "${file.name}" (ไฟล์อาจเสียหายหรือมีการเข้ารหัส)`);
  }

  const rawXml = decoder.decode(xmlBytes);
  const cleanText = rawXml
    .replace(/<w:tab[^>]*\/>/gi, '\t')
    .replace(/<w:br[^>]*\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<\/w:tr>/gi, '\n')
    .replace(/<\/w:tc>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleanText.slice(0, MAX_EXTRACTED_CHARS);
}

/**
 * Extract spreadsheet text via SheetJS
 */
async function extractSpreadsheetText(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const parts = wb.SheetNames.map((sheetName) => {
    const ws = wb.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
    return `--- ชีต: ${sheetName} ---\n${csv}`;
  });
  return parts.join('\n\n').trim().slice(0, MAX_EXTRACTED_CHARS);
}

/**
 * Extract a file into a Gemini-compatible attachment descriptor
 * Returns:
 * - { kind: 'inline', mimeType, base64, name, size, previewUrl, fileTypeLabel }
 * - { kind: 'text', text, name, size, fileTypeLabel }
 */
export async function extractFileForGemini(file) {
  if (!file) throw new Error('ไม่พบไฟล์ที่เลือก');

  const sizeMb = file.size / (1024 * 1024);
  if (sizeMb > MAX_FILE_SIZE_MB) {
    throw new Error(`ไฟล์ "${file.name}" มีขนาด ${sizeMb.toFixed(1)} MB เกินกำหนดสูงสุด ${MAX_FILE_SIZE_MB} MB`);
  }

  const lower = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  // 1. PDF
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
    const dataUrl = await readAsDataUrl(file);
    const base64 = dataUrl.split(',')[1] || '';
    return {
      id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'inline',
      mimeType: 'application/pdf',
      base64,
      name: file.name,
      size: file.size,
      fileTypeLabel: 'PDF'
    };
  }

  // 2. Images
  if (
    mime.startsWith('image/') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp')
  ) {
    const dataUrl = await readAsDataUrl(file);
    const resolvedMime =
      mime && mime.startsWith('image/')
        ? mime
        : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
    const base64 = dataUrl.split(',')[1] || '';
    return {
      id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'inline',
      mimeType: resolvedMime,
      base64,
      previewUrl: dataUrl,
      name: file.name,
      size: file.size,
      fileTypeLabel: 'รูปภาพ'
    };
  }

  // 3. Word .docx vs legacy .doc
  if (lower.endsWith('.doc') && !lower.endsWith('.docx')) {
    throw new Error(
      `ไฟล์ "${file.name}" เป็นรูปแบบ .doc รุ่นเก่า กรุณาบันทึกเป็น .docx หรือ .pdf แล้วอัปโหลดใหม่อีกครั้ง`
    );
  }

  if (
    lower.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const text = await extractDocxText(file);
    if (!text) {
      throw new Error(`ไม่พบข้อความภายในไฟล์ "${file.name}"`);
    }
    return {
      id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'text',
      text,
      name: file.name,
      size: file.size,
      fileTypeLabel: 'Word (.docx)'
    };
  }

  // 4. Excel / CSV
  if (
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls') ||
    lower.endsWith('.csv') ||
    mime.includes('spreadsheet') ||
    mime === 'text/csv'
  ) {
    const text = await extractSpreadsheetText(file);
    return {
      id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'text',
      text,
      name: file.name,
      size: file.size,
      fileTypeLabel: 'Excel/CSV'
    };
  }

  // 5. Plain text / Markdown / JSON
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.json') || mime.startsWith('text/')) {
    const text = (await file.text()).slice(0, MAX_EXTRACTED_CHARS);
    return {
      id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'text',
      text,
      name: file.name,
      size: file.size,
      fileTypeLabel: 'Text'
    };
  }

  throw new Error(`ไม่รองรับนามสกุลไฟล์ "${file.name}" (รองรับ PDF, รูปภาพ, .docx, .xlsx/.csv, .txt)`);
}
