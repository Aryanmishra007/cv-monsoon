for (const input of document.querySelectorAll('input[type="password"][name="password"]')) {
  const label = input.closest('label');
  const box = document.createElement('div');
  box.className = 'password-field';
  if (label) {
    input.id ||= 'account-password';
    label.htmlFor = input.id;
    label.after(box);
    label.classList.add('password-caption');
  } else input.before(box);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'password-toggle';
  toggle.setAttribute('aria-controls', input.id);
  toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3L21 21"/></svg>';
  function show(visible) {
    input.type = visible ? 'text' : 'password';
    toggle.title = visible ? 'Hide password' : 'Show password';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.classList.toggle('revealed',visible);
  }
  show(false);
  toggle.onclick = () => show(input.type === 'password');
  box.append(input,toggle);
  input.form.addEventListener('submit',()=>show(false));
  window.addEventListener('pagehide',()=>show(false));
}
