const { contextBridge, ipcRenderer } = require('electron');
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

contextBridge.exposeInMainWorld('api', {
  onOpenFile: (cb) => ipcRenderer.on('open-file', (_e, data) => cb(data)),
  pickFile: () => ipcRenderer.invoke('pick-file'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  parseMarkdown: (text) => marked.parse(text || ''),
});
