/* Dream Films · Interacciones del rediseño futurista (negro y rojo) */
(function () {
  'use strict';
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raton = window.matchMedia('(pointer: fine)').matches;

  /* Logo Dream Films animado dentro de cada sección */
  document.querySelectorAll('#cortometrajes, #proyectos, #sobre-mi, #contacto').forEach(function (seccion) {
    if (seccion.querySelector('.df-logo')) return;
    var logo = document.createElement('div');
    logo.className = 'df-logo';
    logo.setAttribute('aria-hidden', 'true');
    logo.innerHTML = '<img src="imagenes/logo-dreamfilms.png" alt="" loading="lazy">';
    seccion.appendChild(logo);
  });

  /* Aparición al entrar en pantalla: logos y fotos de galería */
  if ('IntersectionObserver' in window && !reducido) {
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add(entrada.target.classList.contains('df-logo') ? 'en-pantalla' : 'df-en-pantalla');
        observador.unobserve(entrada.target);
      });
    }, { threshold: 0.18 });
    var vigilar = function (raiz) {
      raiz.querySelectorAll('.df-logo:not(.df-vigilado), .foto:not(.df-vigilado)').forEach(function (el) {
        el.classList.add('df-vigilado');
        observador.observe(el);
      });
    };
    vigilar(document);
    new MutationObserver(function () { vigilar(document); }).observe(document.body, { childList: true, subtree: true });
  } else {
    document.querySelectorAll('.df-logo').forEach(function (el) { el.classList.add('en-pantalla'); });
  }

  if (reducido || !raton) return; /* En móvil y con movimiento reducido: nada más */

  /* Cursor personalizado negro/rojo, solo con ratón */
  var anillo = document.createElement('div');
  anillo.className = 'df-cursor';
  var punto = document.createElement('div');
  punto.className = 'df-punto';
  document.body.appendChild(anillo);
  document.body.appendChild(punto);
  var mx = -100, my = -100, rx = -100, ry = -100;
  document.addEventListener('pointermove', function (e) {
    mx = e.clientX; my = e.clientY;
    punto.style.left = mx + 'px';
    punto.style.top = my + 'px';
    document.documentElement.style.setProperty('--px', (mx / window.innerWidth - 0.5).toFixed(3));
    document.documentElement.style.setProperty('--py', (my / window.innerHeight - 0.5).toFixed(3));
  }, { passive: true });
  (function seguir() {
    rx += (mx - rx) * 0.16;
    ry += (my - ry) * 0.16;
    anillo.style.left = rx + 'px';
    anillo.style.top = ry + 'px';
    requestAnimationFrame(seguir);
  })();
  document.addEventListener('pointerover', function (e) {
    anillo.classList.toggle('df-sobre', !!e.target.closest('a, button, .tarjeta, .foto, .filtro'));
  }, { passive: true });

  /* Inclinación 3D suave de las tarjetas-pantalla */
  var pendiente = false;
  document.addEventListener('pointermove', function (e) {
    var tarjeta = e.target.closest ? e.target.closest('.tarjeta') : null;
    if (!tarjeta || pendiente) return;
    pendiente = true;
    requestAnimationFrame(function () {
      pendiente = false;
      var marco = tarjeta.querySelector('.tarjeta__imagen');
      if (!marco) return;
      var r = tarjeta.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      marco.style.transform = 'translateY(-6px) rotateX(' + (-y * 7).toFixed(2) + 'deg) rotateY(' + (x * 9).toFixed(2) + 'deg)';
    });
  }, { passive: true });
  document.addEventListener('pointerout', function (e) {
    var tarjeta = e.target.closest ? e.target.closest('.tarjeta') : null;
    if (tarjeta && !tarjeta.contains(e.relatedTarget)) {
      var marco = tarjeta.querySelector('.tarjeta__imagen');
      if (marco) marco.style.transform = '';
    }
  }, { passive: true });
})();
