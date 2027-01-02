// Runs inside the page (injected with chrome.scripting.executeScript).
// It must stay self-contained: no imports, no outside variables.
export function scanPage() {
  const EXT = {
    image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'bmp', 'ico', 'tif', 'tiff'],
    video: ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv', 'm3u8'],
    audio: ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'flac', 'aac', 'opus'],
    document: ['pdf', 'zip', 'rar', '7z', 'csv', 'xlsx', 'xls', 'docx', 'doc', 'pptx', 'ppt', 'odt', 'ods', 'odp', 'rtf', 'txt', 'json', 'epub', 'gz', 'tar']
  };
  const found = new Map();

  const absolute = (raw) => {
    if (!raw || typeof raw !== 'string') return null;
    const value = raw.trim();
    if (!value || value.startsWith('blob:') || value.startsWith('javascript:')) return null;
    try {
      return new URL(value, document.baseURI).href;
    } catch {
      return null;
    }
  };

  const kindFromUrl = (url) => {
    if (url.startsWith('data:')) {
      const m = /^data:(image|video|audio)\//.exec(url);
      return m ? m[1] : null;
    }
    let path;
    try {
      path = new URL(url).pathname.toLowerCase();
    } catch {
      return null;
    }
    const ext = path.includes('.') ? path.split('.').pop() : '';
    for (const [kind, list] of Object.entries(EXT)) if (list.includes(ext)) return kind;
    return null;
  };

  const add = (raw, kind, meta = {}) => {
    const url = absolute(raw);
    if (!url) return;
    if (!/^https?:/.test(url) && !/^data:(image|video|audio)\//.test(url)) return;
    if (url.startsWith('data:') && url.length > 4_000_000) return;
    const existing = found.get(url);
    if (existing) {
      if (!existing.name && meta.name) existing.name = meta.name;
      existing.width = Math.max(existing.width, meta.width || 0);
      existing.height = Math.max(existing.height, meta.height || 0);
      if (!existing.alt && meta.alt) existing.alt = meta.alt;
      return;
    }
    found.set(url, {
      url,
      kind,
      width: meta.width || 0,
      height: meta.height || 0,
      alt: (meta.alt || '').slice(0, 140),
      source: meta.source || kind,
      ...(meta.name && { name: meta.name })
    });
  };

  // Pick the biggest candidate from a srcset string.
  const largestFromSrcset = (srcset) => {
    if (!srcset) return null;
    let best = null;
    let bestScore = -1;
    // Addresses may contain commas, and the space after a separating comma is optional.
    for (const [, url, rest] of srcset.matchAll(/[\s,]*(\S*[^\s,])(,+|\s+[^,]*)?/g)) {
      const descriptor = (rest || '').replace(/,/g, '').trim() || '1x';
      const n = parseFloat(descriptor) || 1;
      const score = descriptor.endsWith('w') ? n : n * 1000;
      if (score > bestScore) {
        bestScore = score;
        best = url;
      }
    }
    return best;
  };

  // Web components keep their content in shadow roots, which document queries skip.
  const shadows = [];
  const openShadows = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (!el.shadowRoot) continue;
      shadows.push(el.shadowRoot);
      openShadows(el.shadowRoot);
    }
  };
  openShadows(document);
  const all = (selector) => [document, ...shadows].flatMap((root) => [...root.querySelectorAll(selector)]);

  for (const img of [...document.images, ...shadows.flatMap((root) => [...root.querySelectorAll('img')])]) {
    // With srcset the natural size is density-adjusted, so it isn't the file's real size.
    const responsive = img.hasAttribute('srcset');
    const meta = responsive
      ? { alt: img.alt, source: 'img' }
      : { width: img.naturalWidth, height: img.naturalHeight, alt: img.alt, source: 'img' };
    add(img.currentSrc || img.src, 'image', meta);
    const big = largestFromSrcset(img.getAttribute('srcset'));
    if (big) add(big, 'image', { alt: img.alt, source: 'srcset' });
    for (const attr of ['data-src', 'data-original', 'data-lazy-src', 'data-full']) {
      const lazy = img.getAttribute(attr);
      if (lazy) add(lazy, 'image', { alt: img.alt, source: 'lazy' });
    }
    const lazyBig = largestFromSrcset(img.getAttribute('data-srcset'));
    if (lazyBig) add(lazyBig, 'image', { alt: img.alt, source: 'lazy' });
  }

  for (const source of all('picture source[srcset], picture source[data-srcset]')) {
    const big = largestFromSrcset(source.getAttribute('srcset') || source.getAttribute('data-srcset'));
    if (big) add(big, 'image', { source: 'picture' });
  }

  for (const video of all('video')) {
    const meta = { width: video.videoWidth, height: video.videoHeight, source: 'video' };
    add(video.currentSrc || video.getAttribute('src') || video.getAttribute('data-src'), 'video', meta);
    // Lazy loaders keep the address in data-src until the video scrolls into view.
    for (const s of video.querySelectorAll('source')) add(s.getAttribute('src') || s.getAttribute('data-src'), 'video', meta);
    if (video.poster) add(video.poster, 'image', { source: 'poster' });
  }

  for (const image of all('svg image')) {
    add(image.getAttribute('href') || image.getAttribute('xlink:href'), 'image', { source: 'svg' });
  }

  for (const audio of all('audio')) {
    add(audio.currentSrc || audio.getAttribute('src') || audio.getAttribute('data-src'), 'audio', { source: 'audio' });
    for (const s of audio.querySelectorAll('source')) add(s.getAttribute('src') || s.getAttribute('data-src'), 'audio', { source: 'audio' });
  }

  // Some links that end like a file open a web page about it instead.
  const fileBehind = (url) => {
    if (!url) return url;
    try {
      const { hostname, pathname } = new URL(url);
      // MediaWiki sites such as Wikipedia: /wiki/File:Cat.jpg is the page, not the picture.
      if (/\/wiki\/[^/]*(:|%3a)[^/]*$/i.test(pathname)) return null;
      // A Dropbox share link shows a preview page unless it asks for the download.
      if (/^(www\.)?dropbox\.com$/.test(hostname) && /^\/(s|scl\/fi)\//.test(pathname)) {
        const share = new URL(url);
        share.searchParams.delete('raw');
        share.searchParams.set('dl', '1');
        return share.href;
      }
      // GitHub shows /blob/ addresses as a page; /raw/ is the file itself.
      if (hostname === 'github.com') return url.replace(/^(https?:\/\/github\.com\/[^/]+\/[^/]+)\/blob\//, '$1/raw/');
    } catch {
      return url;
    }
    return url;
  };

  for (const link of all('a[href]')) {
    const url = fileBehind(absolute(link.getAttribute('href')));
    if (!url) continue;
    // <a download="report.pdf" href="/export/123"> names the file its address does not.
    const name = (link.getAttribute('download') || '').trim();
    const ext = (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] || '').toLowerCase();
    const named = ext && !/^(html?|php|aspx?)$/.test(ext) ? name : '';
    const kind =
      kindFromUrl(url) ||
      (named && (Object.keys(EXT).find((key) => EXT[key].includes(ext)) || 'document'));
    if (kind) add(url, kind, { alt: link.textContent.trim(), source: 'link', name: named });
  }

  // Documents and media shown inside the page, such as an embedded PDF viewer.
  for (const el of all('object[data], embed[src], iframe[src]')) {
    const url = absolute(el.getAttribute('data') || el.getAttribute('src'));
    const kind = url && kindFromUrl(url);
    if (kind) add(url, kind, { source: 'embed' });
  }

  // og:video is often a player page (YouTube, Vimeo), which would be saved as a broken video.
  const types = all('meta[property="og:video:type"]').map((m) => (m.getAttribute('content') || '').trim().toLowerCase());
  const videoType = types.length > 0 && types.every((type) => type.startsWith('video/'));
  for (const meta of all('meta[property="og:image"], meta[name="twitter:image"], meta[property="og:video"]')) {
    const url = absolute(meta.getAttribute('content'));
    const video = meta.getAttribute('property') === 'og:video';
    if (video && !videoType && !(url && kindFromUrl(url) === 'video')) continue;
    add(url, video ? 'video' : 'image', { source: 'meta' });
  }

  // Quotes and line breaks come back from CSS with backslashes, as in inline SVG.
  const unescapeCss = (text) =>
    text.replace(/\\(?:([0-9a-f]{1,6})[ \t\n]?|\n|(.))/gi, (_, hex, char) =>
      hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)) : char || ''
    );

  // Lazy loaders set some backgrounds only once they are scrolled to.
  for (const el of all('[data-bg], [data-background], [data-background-image]')) {
    for (const attr of ['data-bg', 'data-background', 'data-background-image']) {
      const value = (el.getAttribute(attr) || '').trim().replace(/^url\(\s*["']?(.*?)["']?\s*\)$/, '$1');
      // The same names also hold colours and settings, so only an image address counts.
      const url = absolute(value);
      if (url && kindFromUrl(url) === 'image') add(url, 'image', { source: 'lazy' });
    }
  }

  // CSS background images, capped so huge pages stay fast.
  const elements = [
    ...(document.body ? [document.documentElement, document.body, ...document.body.getElementsByTagName('*')] : []),
    ...shadows.flatMap((root) => [...root.querySelectorAll('*')])
  ].filter(Boolean);
  const limit = Math.min(elements.length, 4000);
  for (let i = 0; i < limit; i++) {
    const bg = getComputedStyle(elements[i]).backgroundImage;
    if (!bg || bg === 'none') continue;
    for (const m of bg.matchAll(/url\((?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|([^)]*))\)/g)) {
      add(unescapeCss(m[1] ?? m[2] ?? m[3]), 'image', { source: 'background' });
    }
  }

  return {
    title: document.title,
    pageUrl: location.href,
    items: [...found.values()]
  };
}
