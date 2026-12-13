/** Aviso breve accesible (role=status). */
let timer = 0;
export function showToast(text, ms = 2600) {
  const el = document.querySelector('[data-toast]');
  if (!el) return;
  el.textContent = text;
  el.classList.add('is-visible');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('is-visible'), ms);
}
