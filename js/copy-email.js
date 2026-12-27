// The "Copy email" button.

/** Copy `data-email` on click and say "Copied"; if that is impossible, show the address to copy by hand. */
export function initCopyEmail(button) {
  const { email } = button.dataset;
  const label = button.querySelector('.label-long');
  const text = label.textContent;
  const name = button.getAttribute('aria-label');
  let timer;

  button.addEventListener('click', async () => {
    try {
      // Throws when there is no Clipboard API (insecure context) or the browser refuses.
      await navigator.clipboard.writeText(email);
    } catch {
      showAddress(button, email);
      return;
    }
    label.textContent = 'Copied';
    button.setAttribute('aria-label', 'Copied');
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = text;
      button.setAttribute('aria-label', name);
    }, 1800);
  });
  button.hidden = false; // shipped hidden: it does nothing without this module
}

// Swap the button for the address itself, already selected so Ctrl+C works.
function showAddress(button, email) {
  const link = document.createElement('a');
  link.id = button.id;
  link.className = button.className;
  link.href = `mailto:${email}`;
  link.draggable = false; // so dragging across it selects the text
  link.textContent = email;
  button.replaceWith(link);
  link.focus();
  getSelection().selectAllChildren(link);
}
