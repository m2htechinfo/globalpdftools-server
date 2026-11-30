import fs from 'node:fs/promises';

/** Detect a file's real kind from its first bytes + extension (for OOXML/OLE containers). */
export async function detectKind(filePath, originalName = '') {
  const fh = await fs.open(filePath, 'r'); const buf = Buffer.alloc(2048);
  try { await fh.read(buf, 0, 2048, 0); } finally { await fh.close(); }
  const ext = (originalName.match(/\.([a-z0-9]{1,5})$/i)?.[1] || '').toLowerCase();
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    const s = buf.toString('latin1');
    if (['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'].includes(ext)) {
      // Confirm container type roughly matches extension
      if (ext.startsWith('od') && !s.includes('mimetypeapplication/vnd.oasis')) return 'unknown';
      return ext;
    }
    return 'zip';
  }
  if (buf.readUInt32BE(0) === 0xd0cf11e0) return ['doc', 'xls', 'ppt'].includes(ext) ? ext : 'ole';
  if (buf.subarray(0, 5).toString('latin1') === '{\\rtf') return 'rtf';
  const text = buf.toString('utf8');
  if (/^[\s\S]{0,200}<(!doctype html|html|head|body)/i.test(text) && ['html', 'htm'].includes(ext)) return 'html';
  if (ext === 'csv' && !buf.includes(0)) return 'csv';
  return 'unknown';
}
