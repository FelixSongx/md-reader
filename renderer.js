const contentEl = document.getElementById('content');
const tocEl = document.getElementById('toc');

// Shared UI state (declared early: theme init below already syncs menu state)
let headings = [];
let tocVisible = localStorage.getItem('tocVisible') !== '0';
let sourceMode = false;   // 阅读原文: show raw markdown instead of rendered HTML

// ---- Menu state sync (checkboxes in the native 视图 menu) ----

function syncMenuState() {
  window.api.menuState({
    dark: document.body.classList.contains('dark'),
    toc: tocVisible,
    source: sourceMode,
  });
}

// ---- Theme (light / dark) ----

function applyTheme(dark) {
  document.body.classList.toggle('dark', dark);
  localStorage.setItem('theme', dark ? 'dark' : 'light');
  syncMenuState();
}

const savedTheme = localStorage.getItem('theme');
applyTheme(savedTheme ? savedTheme === 'dark'
  : window.matchMedia('(prefers-color-scheme: dark)').matches);

// ---- Page width: 'fit' (铺满窗口) or a fixed width in mm ----

localStorage.removeItem('pageWidth'); // legacy px-slider setting
let widthMode = 'fit';
const savedWidth = localStorage.getItem('widthMode');
if (savedWidth && savedWidth !== 'fit') {
  const n = parseInt(savedWidth, 10);
  if (n >= 140 && n <= 1000) widthMode = n;
}

function applyWidth() {
  const root = document.documentElement.style;
  if (widthMode === 'fit') {
    root.setProperty('--page-width', 'auto');
    root.setProperty('--page-margin', '24px');
  } else {
    root.setProperty('--page-width', widthMode + 'mm');
    root.setProperty('--page-margin', '24px auto');
  }
  localStorage.setItem('widthMode', String(widthMode));
}

function changeWidth(delta) {
  if (widthMode === 'fit') {
    // Enter manual mode starting from the currently fitted width (px → mm)
    const page = contentEl.querySelector('.page');
    const px = page ? page.offsetWidth : 794;
    widthMode = Math.round((px * 25.4 / 96) / 20) * 20;
  }
  widthMode = Math.min(1000, Math.max(140, widthMode + delta));
  applyWidth();
}

applyWidth();

// ---- Find bar (Ctrl+F) ----

const findBar = document.createElement('div');
findBar.className = 'find-bar';
findBar.innerHTML =
  '<input type="text" class="find-input" placeholder="搜索…">' +
  '<span class="find-count"></span>' +
  '<button class="find-prev" title="上一个 (Shift+Enter)">↑</button>' +
  '<button class="find-next" title="下一个 (Enter)">↓</button>';
document.body.appendChild(findBar);
const findInput = findBar.querySelector('.find-input');
const findCount = findBar.querySelector('.find-count');

let hits = [];
let current = -1;

function clearHits() {
  contentEl.querySelectorAll('mark.find-hit').forEach(m => {
    const parent = m.parentNode;
    parent.replaceChild(document.createTextNode(m.textContent), m);
    parent.normalize();
  });
  hits = [];
  current = -1;
  findCount.textContent = '';
}

function search() {
  const query = findInput.value;
  clearHits();
  if (!query) return;
  const q = query.toLowerCase();
  const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  while ((node = walker.nextNode())) nodes.push(node);
  nodes.forEach(textNode => {
    const text = textNode.nodeValue;
    const lower = text.toLowerCase();
    let idx = 0;
    let pos;
    let found = false;
    const frag = document.createDocumentFragment();
    while ((pos = lower.indexOf(q, idx)) !== -1) {
      found = true;
      frag.appendChild(document.createTextNode(text.slice(idx, pos)));
      const mark = document.createElement('mark');
      mark.className = 'find-hit';
      mark.textContent = text.slice(pos, pos + query.length);
      frag.appendChild(mark);
      idx = pos + query.length;
    }
    if (found) {
      frag.appendChild(document.createTextNode(text.slice(idx)));
      textNode.parentNode.replaceChild(frag, textNode);
    }
  });
  hits = Array.from(contentEl.querySelectorAll('mark.find-hit'));
  if (hits.length) jump(0);
  else findCount.textContent = '0';
}

function jump(i) {
  if (!hits.length) return;
  if (current >= 0) hits[current].classList.remove('current');
  current = (i + hits.length) % hits.length;
  hits[current].classList.add('current');
  hits[current].scrollIntoView({ block: 'center' });
  findCount.textContent = (current + 1) + '/' + hits.length;
}

function openFindBar() {
  findBar.classList.add('visible');
  findInput.focus();
  findInput.select();
}

function closeFindBar() {
  findBar.classList.remove('visible');
  clearHits();
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    openFindBar();
  } else if (e.key === 'Escape' && findBar.classList.contains('visible')) {
    closeFindBar();
  }
});
findInput.addEventListener('input', search);
findInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    jump(current + (e.shiftKey ? -1 : 1));
  }
});
findBar.querySelector('.find-prev').addEventListener('click', () => jump(current - 1));
findBar.querySelector('.find-next').addEventListener('click', () => jump(current + 1));

// ---- Table of contents with scroll spy ----

function setTocVisible(v) {
  tocVisible = v;
  localStorage.setItem('tocVisible', v ? '1' : '0');
  tocEl.hidden = !tocVisible || headings.length < 2;
  syncMenuState();
}

function buildToc() {
  headings = Array.from(
    contentEl.querySelectorAll('.page h1, .page h2, .page h3, .page h4'));
  tocEl.innerHTML = '';
  tocEl.hidden = !tocVisible || headings.length < 2;
  if (tocEl.hidden) return;

  const frag = document.createDocumentFragment();
  const title = document.createElement('div');
  title.className = 'toc-title';
  title.textContent = '目录';
  frag.appendChild(title);

  headings.forEach(h => {
    const a = document.createElement('a');
    a.textContent = h.textContent;
    a.className = 'lvl-' + h.tagName[1];
    a.addEventListener('click', (e) => {
      e.preventDefault();
      h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    frag.appendChild(a);
  });
  tocEl.appendChild(frag);
  updateSpy();
}

function updateSpy() {
  if (tocEl.hidden || headings.length === 0) return;
  // "Reading position" line at ~1/3 of the viewport; at the very bottom
  // of the document, always activate the last heading.
  let current = 0;
  if (contentEl.scrollTop + contentEl.clientHeight >= contentEl.scrollHeight - 4) {
    current = headings.length - 1;
  } else {
    const limit = contentEl.getBoundingClientRect().top + contentEl.clientHeight * 0.35;
    for (let i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top <= limit) current = i;
      else break;
    }
  }
  const links = tocEl.querySelectorAll('a');
  links.forEach(a => a.classList.remove('active'));
  const active = links[current];
  if (!active) return;
  active.classList.add('active');

  // Keep the active item visible inside the TOC panel
  const top = active.offsetTop;
  const bottom = top + active.offsetHeight;
  if (top < tocEl.scrollTop) tocEl.scrollTop = top - 8;
  else if (bottom > tocEl.scrollTop + tocEl.clientHeight) {
    tocEl.scrollTop = bottom - tocEl.clientHeight + 8;
  }
}

let spyTicking = false;
contentEl.addEventListener('scroll', () => {
  if (spyTicking) return;
  spyTicking = true;
  requestAnimationFrame(() => { spyTicking = false; updateSpy(); });
});

// ---- Render ----

let currentPath = null;
let rawText = '';

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function render(data) {
  if (!data || !data.ok) {
    contentEl.innerHTML = '<div class="empty">读取失败：' + (data && data.error ? data.error : '未知错误') + '</div>';
    headings = [];
    tocEl.hidden = true;
    return;
  }
  currentPath = data.path || currentPath;
  rawText = data.content;
  sourceMode = false; // a freshly opened file always starts in rendered view
  syncMenuState();
  document.title = data.name + ' - MD Reader';
  renderPage();
}

function renderPage() {
  if (sourceMode) {
    contentEl.innerHTML =
      '<div class="page"><pre class="md-source">' + escapeHtml(rawText) + '</pre></div>';
    buildToc(); // no headings in source view → TOC hides itself
    return;
  }

  const html = window.api.parseMarkdown(rawText);
  contentEl.innerHTML = '<div class="page">' + html + '</div>';

  contentEl.querySelectorAll('table').forEach(t => {
    const w = document.createElement('div');
    w.className = 'table-wrap';
    t.parentNode.insertBefore(w, t);
    w.appendChild(t);
  });

  contentEl.querySelectorAll('a[href^="http"]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      window.api.openExternal(a.href);
    });
  });

  // Resolve relative image paths against the markdown file's directory
  if (currentPath) {
    contentEl.querySelectorAll('img').forEach(img => {
      const src = img.getAttribute('src');
      if (!src || /^(https?|data|blob|file):/i.test(src)) return;
      img.src = window.api.resolveImage(currentPath, src);
    });
  }

  buildToc();

  // Re-apply an open search to the fresh content
  if (findBar.classList.contains('visible') && findInput.value) search();
}

// Refresh: re-read the file from disk, restoring the scroll position
async function doRefresh() {
  if (!currentPath) return;
  const y = contentEl.scrollTop;
  const data = await window.api.refreshFile(currentPath);
  if (data && data.ok) {
    render(data);
    contentEl.scrollTop = y;
  }
}

// ---- Native menu actions (文件 / 视图) ----

function handleMenuAction(action) {
  switch (action) {
    case 'toggle-theme':
      applyTheme(!document.body.classList.contains('dark'));
      break;
    case 'toggle-toc':
      setTocVisible(!tocVisible);
      break;
    case 'toggle-source':
      if (!rawText) break;
      sourceMode = !sourceMode;
      syncMenuState();
      renderPage();
      break;
    case 'width-fit':
      widthMode = 'fit';
      applyWidth();
      break;
    case 'width-inc':
      changeWidth(20);
      break;
    case 'width-dec':
      changeWidth(-20);
      break;
    case 'refresh':
      doRefresh();
      break;
    case 'print':
      window.print();
      break;
  }
}
window.api.onMenuAction(handleMenuAction);
// Exposed for automated tests
window.__handleMenuAction = handleMenuAction;

syncMenuState();

window.api.onOpenFile(render);
