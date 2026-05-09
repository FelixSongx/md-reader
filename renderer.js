const contentEl = document.getElementById('content');
const titleEl = document.getElementById('title');

function render(data) {
  if (!data || !data.ok) {
    contentEl.innerHTML = '<div class="empty">读取失败：' + (data && data.error ? data.error : '未知错误') + '</div>';
    return;
  }
  const html = window.api.parseMarkdown(data.content);
  contentEl.innerHTML = '<div class="page">' + html + '</div>';
  titleEl.textContent = data.name;
  document.title = data.name + ' - MD Reader';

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
}

document.getElementById('open').addEventListener('click', async () => {
  const data = await window.api.pickFile();
  if (data) render(data);
});

document.getElementById('print').addEventListener('click', () => window.print());

window.api.onOpenFile(render);
