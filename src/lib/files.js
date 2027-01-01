// Helpers for turning media URLs into clean, unique file names.

const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/heic': 'heic',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/flac': 'flac',
  'audio/aac': 'aac',
  'audio/webm': 'weba',
  'application/pdf': 'pdf'
};

// Addresses of scripts that hand out files: the ending says nothing about the file.
const SCRIPT_EXT = new Set(['php', 'asp', 'aspx', 'ashx', 'cgi', 'jsp', 'do', 'action']);

const DEFAULT_EXT = { image: 'jpg', video: 'mp4', audio: 'mp3', document: 'bin' };

export function sanitize(part) {
  const clean = (
    part
      // Chrome refuses a file name with invisible formatting characters.
      .replace(/\p{Cf}+/gu, '')
      // Also the control characters and non-characters that mis-encoded pages leave behind.
      .replace(/[\\/:*?"<>|\p{Cc}\p{Noncharacter_Code_Point}]+/gu, '-')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s~-]+|[.\s~-]+$/g, '')
      .replace(/^(.{0,80}).*$/su, '$1') || 'file'
  );
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(clean) ? `_${clean}` : clean;
}

export function extFromMime(mime) {
  if (!mime) return null;
  return MIME_EXT[mime.split(';')[0].trim().toLowerCase()] || null;
}

/** Decodes %XX in an address. Older sites write accented letters as single bytes, not UTF-8. */
function decodeName(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part.replace(/%([0-9a-f]{2})/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      // Chrome refuses control characters in a file name.
      return code >= 0x7f && code < 0xa0 ? '-' : String.fromCharCode(code);
    });
  }
}

/** Suggests a file name for one item, without folders. */
export function fileNameFor(item, index, mime) {
  let base = '';
  let ext = '';
  if (item.url.startsWith('data:')) {
    const m = /^data:([^;,]+)/.exec(item.url);
    ext = extFromMime(m && m[1]) || DEFAULT_EXT[item.kind] || 'bin';
    base = `${item.kind}-${index + 1}`;
  } else {
    let last = '';
    let named = '';
    try {
      const url = new URL(item.url);
      last = decodeName(url.pathname.split('/').filter(Boolean).pop() || '');
      // Image resizers such as /_next/image?url=%2Fred-shoe.png carry the real name in the query.
      const inner = url.searchParams.get('url') || url.searchParams.get('src') || '';
      const wrapped = inner.split(/[?#]/)[0].split('/').pop();
      if (!last.includes('.') && /\.(jpe?g|png|gif|webp|avif|svg|mp4|webm|mp3|pdf)$/i.test(wrapped)) last = wrapped;
      // Image servers often name the type only in the query: /media/abc?format=png
      named = (url.searchParams.get('format') || url.searchParams.get('fm') || '').toLowerCase();
    } catch {
      last = '';
    }
    // The name the page gave the download beats the one in the address.
    if (item.name) last = item.name;
    const dot = last.lastIndexOf('.');
    if (dot > 0 && last.length - dot <= 6) {
      base = last.slice(0, dot);
      ext = last.slice(dot + 1).toLowerCase();
    } else {
      base = last;
    }
    if (SCRIPT_EXT.has(ext)) ext = '';
    if (!ext && Object.values(MIME_EXT).includes(named)) ext = named;
    else if (!ext && named === 'jpeg') ext = 'jpg';
    ext = extFromMime(mime) || ext || DEFAULT_EXT[item.kind] || 'bin';
    if (!base) base = `${item.kind}-${index + 1}`;
  }
  return `${sanitize(base)}.${ext.replace(/[^a-z0-9]/gi, '') || 'bin'}`;
}

/** Makes names unique: photo.jpg, photo (2).jpg, photo (3).jpg */
export function uniqueNames(names) {
  const taken = new Set();
  const next = new Map();
  return names.map((name) => {
    const dot = name.lastIndexOf('.');
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
    let count = next.get(name.toLowerCase()) || 1;
    let candidate = name;
    while (taken.has(candidate.toLowerCase())) candidate = `${stem} (${++count})${ext}`;
    next.set(name.toLowerCase(), count);
    taken.add(candidate.toLowerCase());
    return candidate;
  });
}

/** Expands the folder template, for example "{domain}/{date}". */
export function folderFor(template, pageUrl, date = new Date()) {
  let domain = 'page';
  try {
    domain = new URL(pageUrl).hostname.replace(/^www\./, '') || 'page';
  } catch {
    /* keep default */
  }
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return (template || '')
    .replace(/\{domain\}/g, domain)
    .replace(/\{date\}/g, ymd)
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean)
    .map(sanitize)
    .join('/');
}

/** Orders items by the file name they would get, with photo2 before photo10. */
export function compareNames(a, b) {
  return fileNameFor(a, 0).localeCompare(fileNameFor(b, 0), undefined, { numeric: true });
}
