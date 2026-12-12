/*
 * Portal da Transparência Solidária — aplicação antecipada do tema.
 * Carregado no <head> (sem defer) para definir o tema antes da primeira pintura
 * e evitar que a página "pisque" ao abrir. Arquivo externo para respeitar a CSP.
 */
(function () {
  var root = document.documentElement;
  var theme = null;
  root.classList.add('js');
  try {
    theme = window.localStorage.getItem('portal-transparencia:tema');
  } catch (error) {
    theme = null; // armazenamento bloqueado: segue a preferência do sistema
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', theme);
})();
