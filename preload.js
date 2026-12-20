const { contextBridge, ipcRenderer } = require('electron');
const path = require('path');
const fs = require('fs');
const { marked } = require('marked');
const katex = require('katex');

marked.setOptions({ gfm: true, breaks: false });

// ---- LaTeX math extension for marked ----

// Inline math: \( ... \)
const inlineMathExtension = {
  name: 'inlineMath',
  level: 'inline',
  start(src) {
    return src.indexOf('\\(');
  },
  tokenizer(src) {
    const match = src.match(/^\\\(([\s\S]*?)\\\)/);
    if (match) {
      return {
        type: 'inlineMath',
        raw: match[0],
        text: match[1].trim()
      };
    }
  },
  renderer(token) {
    try {
      return katex.renderToString(token.text, {
        throwOnError: false,
        displayMode: false
      });
    } catch (e) {
      return `<code>${token.text}</code>`;
    }
  }
};

// Display/block math: \[ ... \]
const blockMathExtension = {
  name: 'blockMath',
  level: 'block',
  start(src) {
    return src.indexOf('\\[');
  },
  tokenizer(src) {
    const match = src.match(/^\\\[([\s\S]*?)\\\]/);
    if (match) {
      return {
        type: 'blockMath',
        raw: match[0],
        text: match[1].trim()
      };
    }
  },
  renderer(token) {
    try {
      return katex.renderToString(token.text, {
        throwOnError: false,
        displayMode: true
      });
    } catch (e) {
      return `<pre><code>${token.text}</code></pre>`;
    }
  }
};

marked.use({ extensions: [inlineMathExtension, blockMathExtension] });

// Decode single-line JSON blocks embedded by CodeBuddy chat exports, e.g.
// {"type":"reasoning","text":"...\n..."} — their newlines are literal escape
// sequences and would render as one long string. Convert them to blockquotes.
// Lines inside fenced code blocks are left untouched.
function decodeEmbeddedJson(text) {
  let inFence = false;
  return text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (/^(```|~~~)/.test(trimmed)) {
      inFence = !inFence;
      return line;
    }
    if (inFence || !trimmed.startsWith('{"type"')) return line;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch (e) {
      return line;
    }
    if (typeof obj.text !== 'string') return line;
    const label = obj.type === 'reasoning' ? '思考过程' : obj.type;
    const body = obj.text.replace(/\r\n/g, '\n');
    const quoted = body.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
    return `> **${label}**\n>\n${quoted}`;
  }).join('\n');
}

// Resolve a relative image src against the markdown file's directory and
// return an absolute file:// URL the renderer can load.
// marked may already have URL-encoded the src (e.g. `<pic one.png>` becomes
// `pic%20one.png`), so decode first and fall back to the raw form on disk.
function resolveImage(mdPath, src) {
  try {
    const dir = path.dirname(mdPath);
    let rel = src;
    try { rel = decodeURI(src); } catch (e) { /* keep raw src */ }
    let abs = path.resolve(dir, rel);
    if (!fs.existsSync(abs)) {
      const raw = path.resolve(dir, src);
      if (fs.existsSync(raw)) abs = raw;
    }
    const enc = encodeURI(abs).replace(/\?/g, '%3F').replace(/#/g, '%23');
    return process.platform === 'win32'
      ? 'file:///' + enc.replace(/\\/g, '/')
      : 'file://' + enc;
  } catch (e) {
    return src;
  }
}

contextBridge.exposeInMainWorld('api', {
  onOpenFile: (cb) => ipcRenderer.on('open-file', (_e, data) => cb(data)),
  pickFile: () => ipcRenderer.invoke('pick-file'),
  refreshFile: (path) => ipcRenderer.invoke('refresh-file', path),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  parseMarkdown: (text) => marked.parse(decodeEmbeddedJson(text || '')),
  resolveImage: (mdPath, src) => resolveImage(mdPath, src),
  onMenuAction: (cb) => ipcRenderer.on('menu-action', (_e, action) => cb(action)),
  menuState: (state) => ipcRenderer.send('menu-state', state),
});
