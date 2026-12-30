// Movimiento de la página. Se carga después de app.js; si falla o el sistema pide reducir movimiento, todo queda visible y quieto.
const PAPELES = { cc: ['#ffffff', '#111111', '#9aa0a6'], udech: ['#1f45b8', '#d3202b', '#ffffff'], uc: ['#3aa0ee', '#ffffff', '#0c3c86'] };

/* ---------- letrero LED: lleva a cada tipo de producto ---------- */
const tipos = [...new Set(TF.PRODUCTOS.map((p) => p.tipo))];
const letrero = (copia) => `<div class="led-tira" ${copia ? 'aria-hidden="true" inert' : ''}>${tipos.map((t) => `<button data-tipo="${t}">${t}</button>`).join('')}</div>`;
$('#led').innerHTML = letrero(false) + (quieto ? '' : letrero(true));
$('#led').addEventListener('click', (e) => {
  const t = e.target.dataset.tipo;
  if (!t) return;
  filtrar({ ...SIN_FILTROS, tipo: t });
  $('#catalogo').scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' });
});

if (!quieto) {
  const hero = $('.hero');

  /* ---------- portada ---------- */
  // Papelitos con los colores del club elegido, como en la salida a la cancha.
  $$('.elige button').forEach((b) => b.addEventListener('click', () => confeti(document.body, PAPELES[b.dataset.club], 60)));

  // El bolso se balancea siguiendo el mouse.
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(2));
    hero.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(2));
  });

  // Dominadas: cada toque eleva el balón; si cae al pasto, se acaba la cuenta.
  const balon = $('#balon'), marca = $('#dominadas');
  const G = 1900; // gravedad en px/s²
  let x = 0, y = 0, vx = 0, vy = 0, giro = 0, n = 0, antes = 0, enJuego = false;
  let record = +localStorage.getItem('tf-dominadas') || 0;
  const cuadro = (t) => {
    const dt = Math.min(.032, (t - antes) / 1000); antes = t;
    vy += G * dt; y += vy * dt; x += vx * dt; giro += vx * dt * 2.4;
    const tope = $('.hero-bolso').offsetWidth;
    if (x > 40 || x < -tope * .8) { x = Math.max(-tope * .8, Math.min(40, x)); vx *= -.7; }
    if (y >= 0 && vy > 0) {
      y = 0;
      if (n) {
        if (n > record) { record = n; localStorage.setItem('tf-dominadas', record); marca.textContent = `¡Nuevo récord: ${n}!`; confeti(document.body, PAPELES[hero.dataset.club], 40); }
        else marca.textContent = `${n} ${n === 1 ? 'dominada' : 'dominadas'}. Tu récord: ${record}`;
        n = 0;
      }
      vy *= -.45; vx *= .8;
      if (Math.abs(vy) < 90) vy = 0;
    }
    // En el pasto vuelve rodando a su lugar.
    if (!vy && y === 0) { vx = 0; const paso = x * Math.min(1, dt * 5); x -= paso; giro -= paso * 1.4; if (Math.abs(x) < .5) { x = 0; enJuego = false; } }
    balon.style.translate = `${x}px ${y}px`; balon.style.rotate = `${giro}deg`;
    if (enJuego) requestAnimationFrame(cuadro);
  };
  const patear = (e) => {
    const r = balon.getBoundingClientRect();
    n++; marca.textContent = String(n);
    vy = -(820 + Math.random() * 120);
    vx = e.clientX ? (r.left + r.width / 2 - e.clientX) * 7 : (Math.random() - .5) * 200; // se va al lado contrario del toque
    if (!enJuego) { enJuego = true; antes = performance.now(); requestAnimationFrame(cuadro); }
  };
  balon.addEventListener('pointerdown', patear);
  balon.addEventListener('click', (e) => { if (e.detail === 0) patear(e); }); // teclado

  /* ---------- catálogo ---------- */
  const alVer = new IntersectionObserver((es) => {
    es.filter((e) => e.isIntersecting).forEach((e, i) => {
      alVer.unobserve(e.target);
      e.target.style.setProperty('--d', `${Math.min(i, 8) * 70}ms`);
      e.target.classList.replace('espera', 'entra');
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  const preparar = () => {
    if (document.activeElement === $('#buscar')) return; // al escribir, los resultados cambian sin baile
    $$('#grilla .banda-cabeza, #grilla .lamina').forEach((el, i) => { el.style.setProperty('--r', `${i % 2 ? 5 : -5}deg`); el.classList.add('espera'); alVer.observe(el); });
  };
  new MutationObserver(preparar).observe($('#grilla'), { childList: true });
  preparar();

  // La lámina se inclina hacia el mouse, como si la tuvieras en la mano.
  if (matchMedia('(hover: hover)').matches) {
    let ultima = null;
    const soltar = () => { if (ultima) ultima.style.transform = ''; ultima = null; };
    $('#grilla').addEventListener('pointermove', (e) => {
      const l = e.target.closest('.lamina');
      if (l !== ultima) soltar();
      if (!l || e.pointerType !== 'mouse') return;
      ultima = l;
      const r = l.getBoundingClientRect(), g = l.classList.contains('lamina-grande') ? 4 : 8;
      l.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - .5) * g}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * g}deg)`;
    });
    $('#grilla').addEventListener('pointerleave', soltar);
  }

  /* ---------- la jugada: el balón pasa del 1 al 3 ---------- */
  const jugada = $('.jugada'), pase = $('#pase');
  jugada.classList.add('por-jugar');
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  new IntersectionObserver(async ([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const base = $('.comprar').getBoundingClientRect();
    const puntos = $$('li', jugada).map((li) => { const r = li.getBoundingClientRect(); return [r.left - base.left + 36, r.top - base.top + 36]; });
    pase.hidden = false;
    let [x0, y0] = [-60, puntos[0][1]], vuelta = 0;
    for (const [i, [x1, y1]] of puntos.entries()) {
      const alto = i ? 90 : 0, dur = i ? 750 : 600;
      const lados = Math.abs(x1 - x0) > 60 ? [0, -alto] : [alto * .8, 0]; // en móvil los pasos van en vertical y la curva sale al lado
      pase.animate([
        { transform: `translate(${x0}px, ${y0}px) rotate(${vuelta}deg)` },
        { transform: `translate(${(x0 + x1) / 2 + lados[0]}px, ${(y0 + y1) / 2 + lados[1]}px) rotate(${vuelta + 200}deg)` },
        { transform: `translate(${x1}px, ${y1}px) rotate(${vuelta += 400}deg)` },
      ], { duration: dur, easing: 'cubic-bezier(.35,.1,.4,1)', fill: 'forwards' });
      await espera(dur);
      jugada.children[i].classList.add('toque');
      [x0, y0] = [x1, y1];
      await espera(120);
    }
    // Remate: sale disparado por la derecha.
    pase.animate([{ transform: `translate(${x0}px, ${y0}px) rotate(${vuelta}deg)` }, { transform: `translate(${base.width + 80}px, ${y0 - 220}px) rotate(${vuelta + 900}deg)` }], { duration: 520, easing: 'ease-in', fill: 'forwards' });
    await espera(480);
    pase.hidden = true;
  }, { threshold: .45 }).observe(jugada);

  /* ---------- ubicación ---------- */
  $('.ubicacion').classList.add('espera');
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); e.target.classList.replace('espera', 'entra'); } }, { threshold: .25 }).observe($('.ubicacion'));
}
