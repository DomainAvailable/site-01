// Architecture diagram: each component button opens a dialog with its explanation.
for (const root of document.querySelectorAll('[data-arch]')) {
  const dialog = root.parentElement.querySelector('[data-arch-dialog]');
  if (!dialog) continue;
  const title = dialog.querySelector('[data-dialog-title]');
  const text = dialog.querySelector('[data-dialog-text]');
  let opener = null;

  for (const node of root.querySelectorAll('[data-node]')) {
    node.setAttribute('aria-haspopup', 'dialog');
    node.addEventListener('click', () => {
      opener = node;
      title.textContent = node.querySelector('.team-name')?.textContent ?? node.textContent.trim();
      text.textContent = node.dataset.text ?? '';
      node.setAttribute('aria-expanded', 'true');
      dialog.showModal();
    });
  }

  dialog.querySelector('[data-dialog-close]').addEventListener('click', () => dialog.close());
  // Click on the backdrop closes the dialog.
  dialog.addEventListener('click', (e) => {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    opener?.setAttribute('aria-expanded', 'false');
    opener?.focus();
  });
}
