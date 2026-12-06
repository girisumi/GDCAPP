function toast(message, type = '') {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    document.body.appendChild(root);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`.trim();
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

const NAV_ITEMS = [
  { href: '/dashboard.html', label: 'Dashboard', show: () => true },
  { href: '/apply-leave.html', label: 'Apply Leave', show: () => true },
  { href: '/leave-balance.html', label: 'Leave Balance', show: () => true },
  { href: '/approvals.html', label: 'Approvals', show: (u) => u.isApprover || u.isAdmin },
  { href: '/staff.html', label: 'Staff', show: (u) => u.isAdmin },
  { href: '/holidays.html', label: 'Holidays', show: () => true },
  { href: '/reports.html', label: 'Reports', show: (u) => u.isAdmin },
];

async function initShell(activePage) {
  let me;
  try {
    me = await Api.get('/api/auth/me');
  } catch {
    window.location.href = '/index.html';
    return null;
  }

  const topbar = document.createElement('div');
  topbar.id = 'topbar';

  const navLinks = NAV_ITEMS.filter((item) => item.show(me))
    .map(
      (item) =>
        `<a href="${item.href}" class="${item.href === activePage ? 'active' : ''}">${item.label}</a>`
    )
    .join('');

  topbar.innerHTML = `
    <div class="brand"><span class="dot"></span>LeaveFlow</div>
    <nav>${navLinks}</nav>
    <div class="user-area">
      <span>${me.name} &middot; ${me.department}</span>
      <button id="logout-btn">Log out</button>
    </div>
  `;
  document.body.prepend(topbar);

  document.getElementById('logout-btn').addEventListener('click', async () => {
    try {
      await Api.post('/api/auth/logout');
    } catch {}
    window.location.href = '/index.html';
  });

  return me;
}

/**
 * Multi-select dropdown with an "All" option, click-outside-to-close.
 * options: [{value,label}]; onChange(selectedValues[]) fires on every change.
 * Returns {getSelected(), setSelected(values)}.
 */
function createMultiSelect(container, { options, allLabel = 'All', placeholder = 'Select...', onChange }) {
  let selected = new Set(options.map((o) => o.value)); // default: all selected

  const wrap = document.createElement('div');
  wrap.className = 'msel';

  const trigger = document.createElement('div');
  trigger.className = 'msel-trigger';
  wrap.appendChild(trigger);

  const panel = document.createElement('div');
  panel.className = 'msel-panel';
  wrap.appendChild(panel);

  function allOptionEl() {
    return panel.querySelector('[data-all]');
  }

  function render() {
    const allSelected = selected.size === options.length;
    trigger.innerHTML = `<span>${
      allSelected ? allLabel : selected.size === 0 ? placeholder : `${selected.size} selected`
    }</span><span class="chev">&#9662;</span>`;

    panel.innerHTML = '';

    const allRow = document.createElement('label');
    allRow.className = 'msel-option all-option';
    allRow.dataset.all = '1';
    allRow.innerHTML = `<input type="checkbox" ${allSelected ? 'checked' : ''}/> ${allLabel}`;
    allRow.querySelector('input').addEventListener('change', (e) => {
      selected = e.target.checked ? new Set(options.map((o) => o.value)) : new Set();
      render();
      onChange && onChange([...selected]);
    });
    panel.appendChild(allRow);

    options.forEach((opt) => {
      const row = document.createElement('label');
      row.className = 'msel-option';
      row.innerHTML = `<input type="checkbox" ${selected.has(opt.value) ? 'checked' : ''}/> ${opt.label}`;
      row.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) selected.add(opt.value);
        else selected.delete(opt.value);
        render();
        onChange && onChange([...selected]);
      });
      panel.appendChild(row);
    });
  }

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    wrap.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) wrap.classList.remove('open');
  });

  render();
  container.appendChild(wrap);

  return {
    getSelected: () => [...selected],
    setSelected: (values) => {
      selected = new Set(values);
      render();
    },
    isAllSelected: () => selected.size === options.length,
  };
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
