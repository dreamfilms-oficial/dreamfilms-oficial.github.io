/* =====================================================================
   Lógica de la web. No hace falta tocar este archivo para cambiar
   textos o proyectos: eso se hace en contenido.js
   ===================================================================== */
(function () {
  "use strict";

  const C = window.CONTENIDO || {};
  const FOTOS = window.FOTOS || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Utilidades ------------------------------------------- */
  const esc = (t) => String(t == null ? "" : t)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const lleno = (v) => v != null && String(v).trim() !== "";
  const slug = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
  const dos = (n) => String(n).padStart(2, "0");
  const pendiente = (texto, etiqueta = "span") => `<${etiqueta} class="pendiente">${esc(texto)}</${etiqueta}>`;

  // Entiende enlaces de YouTube y Vimeo tal cual se copian del navegador
  // También acepta { enlace: "...", vertical: true } para vídeos 9:16
  function leerVideo(entrada) {
    if (entrada && typeof entrada === "object") {
      const v = leerVideo(entrada.enlace);
      if (v && entrada.vertical) v.vertical = true;
      return v;
    }
    let url = entrada;
    if (!lleno(url)) return null;
    url = String(url).trim();
    let m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?(?:.*&)?id=)([\w-]{20,})/i);
    if (m) return { tipo: "drive", id: m[1] };
    m = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
    if (m) return { tipo: "youtube", id: m[1] };
    m = url.match(/vimeo\.com\/(?:.*?\/)?(?:video\/)?(\d+)(?:\/([\da-f]+))?(?:.*?[?&]h=([\da-f]+))?/i);
    if (m) return { tipo: "vimeo", id: m[1], hash: m[2] || m[3] || "" };
    return null;
  }
  function urlInsertado(v, { fondo = false } = {}) {
    if (v.tipo === "drive") return `https://drive.google.com/file/d/${v.id}/preview`;
    if (v.tipo === "youtube") {
      const p = fondo
        ? `autoplay=1&mute=1&loop=1&playlist=${v.id}&controls=0&disablekb=1&playsinline=1&rel=0&iv_load_policy=3&modestbranding=1`
        : `autoplay=1&playsinline=1&rel=0&modestbranding=1`;
      return `https://www.youtube-nocookie.com/embed/${v.id}?${p}`;
    }
    const h = v.hash ? `h=${v.hash}&` : "";
    const p = fondo ? "background=1&autoplay=1&muted=1&loop=1" : "autoplay=1&title=0&byline=0&portrait=0";
    return `https://player.vimeo.com/video/${v.id}?${h}${p}&dnt=1`;
  }
  const miniaturaYoutube = (id, calidad = "maxresdefault") => `https://i.ytimg.com/vi/${id}/${calidad}.jpg`;
  const cacheVimeo = {};
  function miniaturaVimeo(v) {
    const url = `https://vimeo.com/${v.id}${v.hash ? "/" + v.hash : ""}`;
    return cacheVimeo[url] || (cacheVimeo[url] = fetch(`https://vimeo.com/api/oembed.json?width=1920&url=${encodeURIComponent(url)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d && d.thumbnail_url) || null)
      .catch(() => null));
  }
  // Rellena los huecos marcados con data-vimeo con la miniatura del vídeo
  function rellenarVimeo(raiz) {
    $$("[data-vimeo]", raiz).forEach((el) => {
      miniaturaVimeo(JSON.parse(el.dataset.vimeo)).then((src) => {
        if (!src || !el.isConnected) return;
        const img = document.createElement("img");
        img.src = src; img.alt = ""; img.loading = "lazy";
        el.replaceWith(img);
      });
    });
  }

  // Fotos ya preparadas (fotos.js) de una carpeta
  const fotosDe = (carpeta) => (lleno(carpeta) && FOTOS[carpeta]) || [];
  function imagen(foto, { sizes = "100vw", alt = "", perezosa = true, clase = "" } = {}) {
    const srcset = foto.src.map(([f, w]) => `${f} ${w}w`).join(", ");
    const media = foto.src[Math.min(1, foto.src.length - 1)][0];
    return `<img src="${esc(media)}" srcset="${esc(srcset)}" sizes="${sizes}" width="${foto.w}" height="${foto.h}"` +
      ` alt="${esc(alt)}"${perezosa ? ' loading="lazy"' : ""} decoding="async"${clase ? ` class="${clase}"` : ""}>`;
  }
  function fotoRuta(ruta) {
    const [c, a] = String(ruta || "").split("/");
    return fotosDe(c).find((f) => f.archivo === a) || null;
  }
  function fotoWeb(nombre) {
    return fotosDe("_web").find((f) => slug(f.archivo.replace(/\.[^.]+$/, "")) === nombre) || null;
  }

  /* ---------- Datos: proyectos numerados --------------------------- */
  const secciones = (C.secciones || []).map((s, i) => ({ ...s, slug: "seccion-" + slug(s.titulo || "seccion-" + (i + 1)) }));
  const proyectos = [];
  const usados = {};
  secciones.forEach((s) => {
    s.lista = (s.proyectos || []).map((p) => {
      let id = slug(p.titulo || "proyecto");
      if (usados[id]) id += "-" + (++usados[id]); else usados[id] = 1;
      const fotos = fotosDe(p.carpeta);
      const videos = (p.videos || []).map(leerVideo).filter(Boolean);
      let portada = fotos[0] || null;
      if (lleno(p.portada)) portada = fotos.find((f) => f.archivo === p.portada) || portada;
      const item = { ...p, id, seccion: s, fotos, videos, portada, n: proyectos.length + 1 };
      proyectos.push(item);
      return item;
    });
  });

  /* ---------- Aviso de huecos pendientes --------------------------- */
  function avisoBorrador() {
    const faltan = [];
    if (!(C.sobreMi || []).some(lleno)) faltan.push("texto de «Sobre mí»");
    if (!fotoWeb("sobre-mi")) faltan.push("foto de «Sobre mí»");
    if (!lleno(C.correo)) faltan.push("correo");
    if (!lleno(C.instagram)) faltan.push("Instagram");
    if (!fotoWeb("compartir") && !fotoWeb("portada")) faltan.push("imagen para compartir");
    if (!proyectos.length) faltan.push("secciones y proyectos");
    const incompletos = proyectos.filter((p) => !lleno(p.titulo) || !lleno(p.papel) || (!p.fotos.length && !p.videos.length));
    if (incompletos.length) faltan.push(`datos en ${incompletos.length} proyecto(s)`);
    const sinFotos = proyectos.filter((p) => lleno(p.carpeta) && !p.fotos.length);
    if (sinFotos.length) faltan.push(`fotos de: ${sinFotos.map((p) => p.carpeta).join(", ")} (¿falta ejecutar preparar-fotos?)`);
    if (!faltan.length) return;
    const el = $("#borrador");
    el.innerHTML = `<button type="button" aria-label="Ocultar aviso">×</button><strong>BORRADOR</strong> · Falta: ${esc(faltan.join(" · "))}`;
    el.hidden = false;
    $("button", el).addEventListener("click", () => (el.hidden = true));
  }

  /* ---------- Cabecera, portada y textos fijos --------------------- */
  function pintarTextos() {
    const nombre = lleno(C.nombre) ? C.nombre : "";
    const marca = lleno(C.marca) ? C.marca : nombre;
    $$("[data-marca]").forEach((el) => (el.textContent = marca));
    $$("[data-nombre]").forEach((el) => (el.textContent = nombre));
    $$("[data-profesion]").forEach((el) => (el.textContent = C.profesion || ""));
    $("#anio").textContent = new Date().getFullYear();
    if (lleno(C.productora)) {
      $$("[data-productora]").forEach((el) => { el.textContent = " · " + C.productora; });
      if (lleno(C.logo)) {
        const marcaCab = $(".cabecera__marca");
        marcaCab.insertAdjacentHTML("afterbegin", `<img class="cabecera__logo" src="${esc(C.logo)}" alt="${esc(C.productora)}" width="72" height="32">`);
      }
    }

    // Título de la portada, letra a letra
    const titulo = $("#portadaTitulo");
    let retraso = 0.9;
    titulo.innerHTML = marca.split(" ").map((palabra) =>
      `<span class="palabra">${Array.from(palabra).map((l) => {
        retraso += 0.045;
        return `<span class="letra" style="animation-delay:${retraso.toFixed(3)}s">${esc(l)}</span>`;
      }).join("")}</span>`).join(" ");
    titulo.setAttribute("aria-label", marca);
    const subtitulo = lleno(C.marca) && C.marca !== nombre ? nombre : (C.productora || "");
    if (lleno(subtitulo)) {
      const sub = $("#portadaSubtitulo");
      sub.textContent = subtitulo;
      sub.hidden = false;
    }
  }

  function pintarPortada() {
    const fondo = $("#portadaFondo");
    const poster = fotoWeb("portada");
    const secuencia = (C.portadaSecuencia || []).map(fotoRuta).filter(Boolean);
    if (secuencia.length > 1) {
      fondo.innerHTML = `<div class="secuencia" aria-hidden="true">${secuencia.map((f, i) =>
        `<div class="secuencia__diapo${i === 0 ? " activa" : ""}">${imagen(f, { perezosa: i > 0, alt: "" })}</div>`).join("")}</div>`;
      if (!movimientoReducido) {
        const diapos = $$(".secuencia__diapo", fondo);
        let n = 0;
        let portadaVisible = true;
        new IntersectionObserver((e) => { portadaVisible = e[0].isIntersecting; }).observe(fondo);
        setInterval(() => {
          if (document.hidden || !portadaVisible) return;
          diapos[n].classList.remove("activa");
          n = (n + 1) % diapos.length;
          diapos[n].classList.add("activa");
        }, 6500);
      }
    } else if (poster) fondo.innerHTML = imagen(poster, { perezosa: false, alt: "" });
    // Collage solo para móvil en vertical (fotos de fotos/_portada-movil/)
    const collage = fotosDe("_portada-movil");
    if (collage.length) {
      fondo.insertAdjacentHTML("beforeend", `<div class="collage" aria-hidden="true">${collage.map((f, i) =>
        `<div class="collage__pieza" style="--i:${i}">${imagen(f, { sizes: i === 0 ? "100vw" : "50vw", alt: "", perezosa: false })}</div>`).join("")}</div>`);
    }

    const reel = leerVideo(C.showreel);
    const boton = $("#botonReel");
    if (!reel) {
      // Sin showreel: la portada invita directamente a bajar a las fotos
      boton.remove();
      return;
    }
    boton.addEventListener("click", () => abrirVisor([{ video: reel }], 0, boton));

    const ahorro = navigator.connection && navigator.connection.saveData;
    if (movimientoReducido || ahorro || reel.tipo === "drive") return;
    const iframe = document.createElement("iframe");
    iframe.src = urlInsertado(reel, { fondo: true });
    iframe.title = "Showreel";
    iframe.setAttribute("allow", "autoplay; fullscreen; picture-in-picture");
    iframe.setAttribute("tabindex", "-1");
    iframe.setAttribute("aria-hidden", "true");
    // Esperamos un poco tras cargar para que no se vean los rótulos del reproductor
    iframe.addEventListener("load", () => setTimeout(() => iframe.classList.add("visible"), 2200));
    fondo.appendChild(iframe);
  }

  /* ---------- Proyectos -------------------------------------------- */
  // Portada propia para los vídeos (en vez de la miniatura de YouTube)
  // Estilo «visor de cámara»: fotograma del vídeo en blanco/negro y rojo,
  // esquinas de encuadre, REC parpadeando y código de tiempo.
  function cartel(p, k = 0, video = null) {
    const v = video || p.videos[0];
    const etiqueta = p.cliente || (p.seccion && p.seccion.titulo) || "Vídeo";
    const semilla = (p.n || 1) * 7 + k * 13;
    const tc = `${dos(semilla % 3)}:${dos((semilla * 5) % 60)}:${dos((semilla * 11) % 60)}:${dos((semilla * 3) % 25)}`;
    // Fondo: una foto propia si el proyecto la indica (fondo: "carpeta/archivo"),
    // si no, el fotograma de YouTube
    const [fc, fa] = lleno(p.fondo) ? String(p.fondo).split("/") : [];
    const propia = fc && fotosDe(fc).find((f) => f.archivo === fa);
    const fondo = propia
      ? imagen(propia, { sizes: "(max-width: 760px) 100vw, 40vw", alt: "", clase: "cartel__fondo cartel__fondo--propia" })
      : v && v.tipo === "youtube"
        ? `<img class="cartel__fondo" src="${miniaturaYoutube(v.id)}" alt="" loading="lazy" data-yt="${v.id}">` : "";
    return `<div class="cartel" aria-hidden="true">${fondo}
      <span class="cartel__velo"></span>
      <span class="cartel__esquinas"><i></i><i></i><i></i><i></i></span>
      <span class="cartel__barrido"></span>
      <span class="cartel__arriba"><span class="cartel__rec">REC</span><span class="cartel__tc">${tc}</span></span>
      <span class="cartel__centro">
        <span class="cartel__etiqueta">${esc(etiqueta)}</span>
        <span class="cartel__titulo">${esc(p.titulo || "")}</span>
      </span>
      <span class="cartel__abajo"><span>4K · 25 FPS</span><span class="cartel__play"></span></span></div>`;
  }
  function portadaTarjeta(p, k = 0) {
    if (p.portada) {
      const foto = imagen(p.portada, { sizes: "(max-width: 760px) 100vw, 60vw", alt: p.titulo || "" });
      const q = p.portadilla;
      if (!q) return foto;
      return foto + `<div class="revista" aria-hidden="true">
        <span class="revista__etiqueta">${esc(q.etiqueta || "")}</span>
        <span class="revista__titulo">${esc(q.titulo || p.titulo || "")}</span>
        <span class="revista__sub">${esc(q.sub || "")}</span></div>`;
    }
    if (p.videos.length) return cartel(p, k);
    return `<div class="sin-foto">${pendiente("fotos o vídeo del proyecto")}</div>`;
  }
  // La tarjeta toma la forma de su foto, así no se recorta nada
  function formaTarjeta(p) {
    if (!p.portada) return { estilo: "", clase: "" };
    const { w, h } = p.portada;
    return { estilo: ` style="aspect-ratio:${w} / ${h}"`, clase: h > w ? " tarjeta--vertical" : " tarjeta--horizontal" };
  }

  /* ---------- Selección: lo mejor, justo debajo de la portada ------- */
  function pintarSeleccion() {
    const el = $("#seleccion");
    const lista = (C.seleccion || []).map((r) => {
      const f = fotoRuta(r);
      if (!f) return null;
      const carpeta = String(r).split("/")[0];
      const p = proyectos.find((x) => x.carpeta === carpeta);
      return { foto: f, proyecto: p, alt: p ? p.titulo : "" };
    }).filter(Boolean);
    if (!lista.length || !el) return;
    el.innerHTML = `
      <header class="seleccion__cabecera">
        <div>
          <p class="etiqueta revelar">Lo mejor</p>
          <h2 class="bloque__titulo revelar" id="tituloSeleccion">Selección</h2>
        </div>
        <div class="seleccion__flechas">
          <button type="button" class="seleccion__flecha" data-sel="-1" aria-label="Fotos anteriores">←</button>
          <button type="button" class="seleccion__flecha" data-sel="1" aria-label="Fotos siguientes">→</button>
        </div>
      </header>
      <div class="seleccion__pista" tabindex="0" aria-label="Selección de fotografías">
        ${lista.map((x, i) => `
          <figure class="seleccion__item" style="--i:${i}; aspect-ratio:${x.foto.w} / ${x.foto.h}">
            <button type="button" data-cursor="Ver" data-sel-foto="${i}" aria-label="Ampliar: ${esc(x.alt)}">
              ${imagen(x.foto, { sizes: "(max-width: 760px) 80vw, 45vw", alt: esc(x.alt) })}
            </button>
            <figcaption>${x.proyecto ? `<a href="#proyecto/${x.proyecto.id}">${esc(x.proyecto.titulo)} →</a>` : ""}</figcaption>
          </figure>`).join("")}
      </div>
      <div class="seleccion__pie">
        <span class="seleccion__ayuda"><span>Desliza para ver más</span><i aria-hidden="true">→</i></span>
        <div class="seleccion__progreso" aria-hidden="true"><span></span></div>
        <span class="seleccion__cuenta" aria-hidden="true">01 / ${dos(lista.length)}</span>
      </div>`;
    el.hidden = false;
    const pista = $(".seleccion__pista", el);
    const barra = $(".seleccion__progreso span", el);
    const cuenta = $(".seleccion__cuenta", el);
    const ayuda = $(".seleccion__ayuda", el);
    const items = $$(".seleccion__item", el);
    let pend = false;
    const progreso = () => {
      pend = false;
      const max = pista.scrollWidth - pista.clientWidth;
      const f = max > 0 ? pista.scrollLeft / max : 1;
      barra.style.transform = `scaleX(${Math.max(0.06, f)})`;
      const borde = pista.getBoundingClientRect().left;
      let n = 0;
      items.forEach((it, k) => { if (it.getBoundingClientRect().left - borde < pista.clientWidth * 0.5) n = k; });
      cuenta.textContent = `${dos(n + 1)} / ${dos(items.length)}`;
      if (pista.scrollLeft > 30) ayuda.classList.add("seleccion__ayuda--oculta");
    };
    pista.addEventListener("scroll", () => { if (!pend) { pend = true; requestAnimationFrame(progreso); } }, { passive: true });
    progreso();
    // Pequeño «empujón» la primera vez que se ve, para insinuar que se desliza
    if (!movimientoReducido) {
      const io = new IntersectionObserver((e) => {
        if (!e[0].isIntersecting) return;
        io.disconnect();
        setTimeout(() => {
          if (pista.scrollLeft > 0) return;
          pista.scrollTo({ left: 90, behavior: "smooth" });
          setTimeout(() => { if (pista.scrollLeft <= 95) pista.scrollTo({ left: 0, behavior: "smooth" }); }, 700);
        }, 900);
      }, { threshold: 0.5 });
      io.observe(pista);
    }
    $$("[data-sel]", el).forEach((b) => b.addEventListener("click", () => {
      pista.scrollBy({ left: Number(b.dataset.sel) * pista.clientWidth * 0.8, behavior: movimientoReducido ? "auto" : "smooth" });
    }));
    $$("[data-sel-foto]", el).forEach((b) => b.addEventListener("click", () => {
      abrirVisor(lista.map((x) => ({ foto: x.foto, alt: x.alt })), Number(b.dataset.selFoto), b);
    }));
  }

  function pintarProyectos() {
    const lista = $("#listaSecciones");
    const filtros = $("#filtros");

    if (!secciones.length) {
      lista.innerHTML = `
        <div class="seccion">
          <div class="seccion__cabecera"><span class="seccion__numero">01</span>
            <h3 class="seccion__titulo">${pendiente("nombre de la sección")}</h3></div>
          <div class="rejilla">${[1, 2, 3, 4].map(() => `
            <article class="tarjeta tarjeta--vacia">
              <div class="tarjeta__imagen">${pendiente("proyecto: título, cliente, año, tu papel y fotos o vídeo", "p")}</div>
            </article>`).join("")}
          </div>
        </div>`;
      return;
    }

    if (secciones.length > 1) {
      filtros.innerHTML = secciones.map((s) => `<a href="#${s.slug}">${esc(s.titulo || "Sección")}</a>`).join("");
    }

    lista.innerHTML = secciones.map((s, i) => `
      <section class="seccion" id="${s.slug}" aria-labelledby="${s.slug}-t">
        <header class="seccion__cabecera revelar">
          <span class="seccion__numero">${dos(i + 1)}</span>
          <h3 class="seccion__titulo" id="${s.slug}-t">${lleno(s.titulo) ? esc(s.titulo) : pendiente("nombre de la sección")}</h3>
          <span class="seccion__cuenta">${s.lista.length} ${s.lista.length === 1 ? "proyecto" : "proyectos"}</span>
        </header>
        <div class="rejilla${s.tipo === "videos" ? " rejilla--videos" : ""}">
          ${s.lista.map((p, k) => { const f = s.tipo === "videos" ? { estilo: "", clase: "" } : formaTarjeta(p); return `
            <article class="tarjeta${f.clase}${p.portadilla ? " tarjeta--revista" : ""}">
              <a class="tarjeta__enlace" href="#proyecto/${p.id}" data-cursor="${s.tipo === "videos" ? "Play" : "Ver"}">
                <div class="tarjeta__imagen"${f.estilo}>
                  ${portadaTarjeta(p, k)}
                  <span class="tarjeta__ver">Ver proyecto</span>
                  ${p.videos.length ? `<span class="tarjeta__icono-video">▶ Vídeo</span>` : ""}
                </div>
                <div class="tarjeta__info">
                  <span class="tarjeta__num">${dos(p.n)}</span>
                  <div>
                    <h4 class="tarjeta__titulo">${lleno(p.titulo) ? esc(p.titulo) : pendiente("título")}</h4>
                    <p class="tarjeta__meta">${[p.cliente, p.año, p.fotos.length && p.fotos.every((f) => f.bn) ? "Blanco y negro" : ""].filter(lleno).map(esc).join(" · ")}</p>
                  </div>
                </div>
              </a>
            </article>`; }).join("")}
        </div>
      </section>`).join("");
    rellenarVimeo(lista);
    arreglarYt(lista);
  }

  /* ---------- Ventana de proyecto ---------------------------------- */
  const ventana = $("#ventanaProyecto");
  const panel = $("#proyectoPanel");
  let abiertoConClic = false;
  let focoPrevio = null;
  let cierreVentana = null;

  function htmlVideo(v, poster, p, k = 0) {
    let fondo = "";
    if (poster) {
      fondo = imagen(poster, { alt: "" });
    } else if (p) {
      const copia = { ...p, titulo: p.videos.length > 1 ? `${p.titulo} · ${k + 1}` : p.titulo };
      fondo = cartel(copia, k, v);
    } else if (v.tipo === "youtube") {
      fondo = `<img src="${miniaturaYoutube(v.id)}" alt="" loading="lazy" data-yt="${v.id}">`;
    } else {
      fondo = `<span data-vimeo="${esc(JSON.stringify(v))}"></span>`;
    }
    return `<div class="video${v.vertical ? " video--vertical" : ""}" role="button" tabindex="0" aria-label="Reproducir vídeo" data-video="${esc(JSON.stringify(v))}">
      ${fondo}<span class="video__play" aria-hidden="true"></span></div>`;
  }

  function htmlFicha(p) {
    const i = proyectos.indexOf(p);
    const ant = proyectos[(i - 1 + proyectos.length) % proyectos.length];
    const sig = proyectos[(i + 1) % proyectos.length];
    const dato = (titulo, valor, opcional = false) => lleno(valor)
      ? `<div><dt>${titulo}</dt><dd>${esc(valor)}</dd></div>`
      : (opcional ? "" : `<div><dt>${titulo}</dt><dd>${pendiente(titulo.toLowerCase())}</dd></div>`);
    const color = p.fotos.filter((f) => !f.bn), bn = p.fotos.filter((f) => f.bn);
    const mezcla = color.length > 0 && bn.length > 0;
    p.orden = mezcla ? [...color, ...bn] : p.fotos;
    const galeria = (lista, desde) => {
      const columnas = lista.length === 1 ? 1 : lista.length >= 5 ? 3 : 2;
      const sizes = columnas === 1 ? "100vw" : columnas === 3 ? "(min-width: 1100px) 33vw, (min-width: 560px) 50vw, 100vw" : "(min-width: 560px) 50vw, 100vw";
      return `<div class="galeria galeria--${columnas}">${lista.map((f, k) =>
        `<button type="button" data-cursor="Ver" data-foto="${desde + k}" aria-label="Ampliar foto ${desde + k + 1} de ${p.orden.length}">${imagen(f, { sizes, alt: `${p.titulo || ""} — foto ${desde + k + 1}` })}</button>`).join("")}</div>`;
    };
    return `
      <article class="ficha">
        ${p.portada ? `<button type="button" class="ficha__portada" data-cursor="Ver" data-foto="${Math.max(0, p.orden.indexOf(p.portada))}" aria-label="Ampliar la foto principal">
          ${imagen(p.portada, { sizes: "100vw", alt: p.titulo || "", perezosa: false })}</button>` : ""}
        <p class="etiqueta ficha__seccion">${esc(p.seccion.titulo || "")} · ${dos(p.n)}</p>
        <h2 class="ficha__titulo" id="proyectoTitulo">${lleno(p.titulo) ? esc(p.titulo) : pendiente("título")}</h2>
        <dl class="ficha__datos">${dato("Cliente", p.cliente, true)}${dato("Año", p.año, true)}${dato("Papel", p.papel)}</dl>
        ${lleno(p.descripcion) ? `<p class="ficha__descripcion">${esc(p.descripcion)}</p>` : ""}
        ${p.videos.length ? `<div class="ficha__videos">${p.videos.map((v, k) => htmlVideo(v, p.portada, p, k)).join("")}</div>` : ""}
        ${p.fotos.length ? (mezcla
          ? `${galeria(color, 0)}
             <div class="bn">
               <div class="bn__cabecera"><span class="bn__muestra" aria-hidden="true"></span><h3 class="bn__titulo">En blanco y negro</h3><span class="bn__cuenta">${dos(bn.length)}</span></div>
               ${galeria(bn, color.length)}
             </div>`
          : galeria(p.fotos, 0)) : ""}
        ${!p.fotos.length && !p.videos.length ? pendiente("fotos o vídeo del proyecto", "p") : ""}
        ${proyectos.length > 1 ? `
        <a class="ficha__siguiente" href="#proyecto/${sig.id}" data-cursor="Siguiente">
          <span class="etiqueta">Siguiente proyecto</span>
          ${sig.portada ? `<span class="ficha__siguiente-foto">${imagen(sig.portada, { sizes: "(max-width: 760px) 100vw, 70vw", alt: "" })}</span>` : ""}
          <span class="ficha__siguiente-titulo">${esc(sig.titulo || "Proyecto")} →</span>
        </a>
        <nav class="ficha__navegacion" aria-label="Otros proyectos">
          <a href="#proyecto/${ant.id}"><small>← Anterior</small><span>${esc(ant.titulo || "Proyecto")}</span></a>
          <a href="#proyecto/${sig.id}"><small>Siguiente →</small><span>${esc(sig.titulo || "Proyecto")}</span></a>
        </nav>` : ""}
      </article>`;
  }

  function activarVideo(el) {
    const v = JSON.parse(el.dataset.video);
    el.innerHTML = `<iframe src="${urlInsertado(v)}" title="Vídeo" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    el.removeAttribute("role");
    el.removeAttribute("tabindex");
  }
  function arreglarYt(raiz) {
    $$("[data-yt]", raiz).forEach((img) => {
      // YouTube devuelve una imagen gris de 120 px si no hay miniatura grande
      const revisar = () => {
        if (img.naturalWidth && img.naturalWidth <= 120) { img.src = miniaturaYoutube(img.dataset.yt, "sddefault"); img.classList.add("baja"); }
      };
      if (img.complete) revisar();
      img.addEventListener("load", revisar);
      img.addEventListener("error", () => (img.src = miniaturaYoutube(img.dataset.yt, "hqdefault")));
    });
  }
  function prepararVideos(raiz) {
    rellenarVimeo(raiz);
    arreglarYt(raiz);
    $$(".video[data-video]", raiz).forEach((el) => {
      el.addEventListener("click", () => activarVideo(el), { once: true });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activarVideo(el); } });
    });
  }

  function abrirProyecto(p) {
    clearTimeout(cierreVentana);
    const contenido = $("#proyectoContenido");
    contenido.innerHTML = htmlFicha(p);
    prepararVideos(contenido);
    $$(".galeria img", contenido).forEach((img) => {
      if (img.complete) img.classList.add("cargada");
      else img.addEventListener("load", () => img.classList.add("cargada"));
    });
    $$(".galeria button, .ficha__portada", contenido).forEach((b) => b.addEventListener("click", () => {
      abrirVisor(p.orden.map((f) => ({ foto: f, alt: p.titulo })), Number(b.dataset.foto), b);
    }));
    panel.scrollTop = 0;
    if (ventana.hidden) {
      focoPrevio = document.activeElement;
      ventana.hidden = false;
      document.body.classList.add("bloqueado");
      requestAnimationFrame(() => requestAnimationFrame(() => ventana.classList.add("abierto")));
    }
    document.title = `${p.titulo || "Proyecto"} · ${C.nombre || ""}`;
    panel.focus({ preventScroll: true });
  }

  function cerrarProyecto() {
    if (ventana.hidden) return;
    ventana.classList.remove("abierto");
    document.body.classList.remove("bloqueado");
    document.title = tituloOriginal;
    cierreVentana = setTimeout(() => {
      ventana.hidden = true;
      $("#proyectoContenido").innerHTML = "";
    }, 550);
    if (focoPrevio) focoPrevio.focus({ preventScroll: true });
  }

  function pedirCierre() {
    if (abiertoConClic) { history.back(); return; }
    history.replaceState(null, "", location.pathname + location.search + "#proyectos");
    cerrarProyecto();
  }

  function segunHash() {
    const m = location.hash.match(/^#proyecto\/(.+)$/);
    const p = m && proyectos.find((x) => x.id === decodeURIComponent(m[1]));
    if (p) abrirProyecto(p);
    else { cerrarProyecto(); abiertoConClic = false; }
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#proyecto/"]');
    if (!a || e.metaKey || e.ctrlKey) return;
    if (a.closest(".ficha")) {
      // Anterior/siguiente: sustituye la entrada del historial
      e.preventDefault();
      history.replaceState(null, "", a.getAttribute("href"));
      segunHash();
    } else {
      abiertoConClic = true;
    }
  });
  $("[data-cerrar]", ventana).addEventListener("click", pedirCierre);
  window.addEventListener("hashchange", segunHash);

  /* ---------- Visor a pantalla completa ---------------------------- */
  const visor = $("#visor");
  const escena = $("#visorEscena");
  let elementos = [];
  let actual = 0;
  let focoVisor = null;

  function mostrar(i, dir = 0) {
    actual = (i + elementos.length) % elementos.length;
    escena.classList.remove("desde-izq", "sin-dir");
    if (dir < 0) escena.classList.add("desde-izq");
    else if (dir === 0) escena.classList.add("sin-dir");
    const e = elementos[actual];
    if (e.video) {
      escena.innerHTML = `<div class="video${e.video.vertical ? " video--vertical" : ""}"><iframe src="${urlInsertado(e.video)}" title="Vídeo" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
    } else {
      escena.innerHTML = imagen(e.foto, { sizes: "100vw", alt: e.alt || "", perezosa: false });
    }
    const varios = elementos.length > 1;
    $("[data-visor-ant]", visor).hidden = !varios;
    $("[data-visor-sig]", visor).hidden = !varios;
    $("#visorContador").textContent = varios ? `${actual + 1} / ${elementos.length}` : "";
    // Precarga de la siguiente
    const sig = elementos[(actual + 1) % elementos.length];
    if (varios && sig.foto) { const im = new Image(); im.sizes = "100vw"; im.srcset = sig.foto.src.map(([f, w]) => `${f} ${w}w`).join(", "); }
  }
  let cierreVisor = null;
  function abrirVisor(lista, i, desde) {
    clearTimeout(cierreVisor); // si se reabre justo al cerrar, que no se vacíe
    elementos = lista;
    focoVisor = desde || document.activeElement;
    visor.hidden = false;
    document.body.classList.add("bloqueado");
    mostrar(i);
    requestAnimationFrame(() => requestAnimationFrame(() => visor.classList.add("abierto")));
    $("[data-cerrar-visor]", visor).focus({ preventScroll: true });
  }
  function cerrarVisor() {
    visor.classList.remove("abierto");
    cierreVisor = setTimeout(() => { visor.hidden = true; escena.innerHTML = ""; }, 350);
    if (ventana.hidden) document.body.classList.remove("bloqueado");
    if (focoVisor) focoVisor.focus({ preventScroll: true });
  }
  $("[data-cerrar-visor]", visor).addEventListener("click", cerrarVisor);
  $("[data-visor-ant]", visor).addEventListener("click", () => mostrar(actual - 1, -1));
  $("[data-visor-sig]", visor).addEventListener("click", () => mostrar(actual + 1, 1));
  visor.addEventListener("click", (e) => { if (e.target === visor || e.target === escena) cerrarVisor(); });
  let toqueX = null;
  visor.addEventListener("touchstart", (e) => { toqueX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  visor.addEventListener("touchend", (e) => {
    if (toqueX == null || elementos.length < 2) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    toqueX = null;
  });

  /* ---------- Teclado y foco --------------------------------------- */
  function atraparFoco(e, raiz) {
    const f = $$('a[href], button:not([hidden]), iframe, [tabindex]:not([tabindex="-1"])', raiz).filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!f.length) return;
    const primero = f[0], ultimo = f[f.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  }
  document.addEventListener("keydown", (e) => {
    if (!visor.hidden) {
      if (e.key === "Escape") cerrarVisor();
      else if (e.key === "ArrowRight") mostrar(actual + 1, 1);
      else if (e.key === "ArrowLeft") mostrar(actual - 1, -1);
      else if (e.key === "Tab") atraparFoco(e, visor);
    } else if (!ventana.hidden) {
      if (e.key === "Escape") pedirCierre();
      else if (e.key === "Tab") atraparFoco(e, ventana);
    }
  });

  /* ---------- Próximamente: cortometrajes -------------------------- */
  function pintarProximamente() {
    const P = C.proximamente;
    const el = $("#cortometrajes");
    if (!P || !lleno(P.titulo)) return;
    el.innerHTML = `
      <div class="proximo__lider" aria-hidden="true">
        <span class="proximo__aguja"></span>
        <span class="proximo__cruz"></span>
        <span class="proximo__num">3</span><span class="proximo__num">2</span><span class="proximo__num">1</span><span class="proximo__num">?</span>
      </div>
      <div class="proximo__texto">
        <p class="etiqueta revelar">${esc(P.etiqueta || "Próximamente")}</p>
        <h2 class="proximo__titulo revelar" id="tituloProximo">${esc(P.titulo)} <span class="proximo__pregunta" aria-label="(próximamente)">¿?</span></h2>
        ${lleno(P.texto) ? `<p class="proximo__frase revelar">${esc(P.texto)}</p>` : ""}
        ${lleno(C.logo) ? `<img class="proximo__logo revelar" src="${esc(C.logo)}" alt="${esc(C.productora || "")}" width="200" height="90" loading="lazy">` : ""}
      </div>`;
    el.hidden = false;
  }

  /* ---------- Cursor de cineasta: círculo rojo «Ver» ----------------- */
  function cursorVer() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || movimientoReducido) return;
    const c = document.createElement("div");
    c.className = "cursor";
    c.setAttribute("aria-hidden", "true");
    c.innerHTML = "<span></span>";
    document.body.appendChild(c);
    const txt = c.firstChild;
    let x = 0, y = 0, cx = 0, cy = 0, pintando = false;
    const bucle = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      c.style.transform = `translate(${cx}px, ${cy}px)`;
      if (Math.abs(x - cx) + Math.abs(y - cy) > 0.3) requestAnimationFrame(bucle); else pintando = false;
    };
    document.addEventListener("pointermove", (e) => {
      x = e.clientX; y = e.clientY;
      const t = e.target.closest("[data-cursor]");
      c.classList.toggle("cursor--activo", !!t);
      if (t) txt.textContent = t.dataset.cursor;
      if (!pintando) { pintando = true; requestAnimationFrame(bucle); }
    }, { passive: true });
    document.addEventListener("pointerleave", () => c.classList.remove("cursor--activo"));
  }

  /* ---------- Animación al pulsar ---------------------------------- */
  function ondasAlPulsar() {
    if (movimientoReducido) return;
    document.addEventListener("pointerdown", (e) => {
      const t = e.target.closest("a, button, .video[data-video], .galeria button");
      if (!t) return;
      const o = document.createElement("span");
      o.className = "onda";
      o.style.left = e.clientX + "px";
      o.style.top = e.clientY + "px";
      document.body.appendChild(o);
      o.addEventListener("animationend", () => o.remove());
    }, { passive: true });
  }

  /* ---------- Sobre mí y contacto ---------------------------------- */
  function pintarSobreMi() {
    const foto = fotoWeb("sobre-mi");
    $("#sobreFoto").innerHTML = foto
      ? imagen(foto, { sizes: "(max-width: 860px) 90vw, 40vw", alt: C.nombre || "" })
      : pendiente("tu foto (fotos/_web/sobre-mi.jpg)", "div");
    const parrafos = (C.sobreMi || []).filter(lleno);
    $("#sobreTexto").innerHTML = parrafos.length
      ? parrafos.map((p) => `<p>${esc(p)}</p>`).join("")
      : pendiente("texto de «Sobre mí»", "p");
    const f = C.formacion;
    if (f && (f.titulos || []).some(lleno)) {
      $("#sobreTexto").insertAdjacentHTML("beforeend", `
        <div class="formacion">
          <div class="etiqueta">Formación${lleno(f.centro) ? " · " + esc(f.centro) : ""}</div>
          <ul>${f.titulos.filter(lleno).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        </div>`);
    }
  }

  function pintarContacto() {
    const partes = [];
    partes.push(lleno(C.correo)
      ? `<a class="contacto__correo" href="mailto:${esc(C.correo)}">${esc(C.correo)}</a>`
      : pendiente("correo de contacto", "p"));
    const ig = lleno(C.instagram) ? String(C.instagram).trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "") : "";
    partes.push(ig
      ? `<a class="contacto__red" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg>
          @${esc(ig)}</a>`
      : pendiente("usuario de Instagram", "p"));
    if (lleno(C.youtube)) {
      partes.push(`<a class="contacto__red" href="${esc(C.youtube)}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>
          YouTube</a>`);
    }
    $("#contactoEnlaces").innerHTML = `<div class="contacto__principal">${partes[0]}</div><div class="contacto__redes">${partes.slice(1).join("")}</div>`;

    // Datos estructurados para buscadores
    const datos = { "@context": "https://schema.org", "@type": "Person", name: C.nombre, jobTitle: C.profesion, url: location.origin + "/" };
    if (lleno(C.correo)) datos.email = "mailto:" + C.correo;
    datos.sameAs = [ig && "https://www.instagram.com/" + ig + "/", lleno(C.youtube) && C.youtube].filter(Boolean);
    const marcaDatos = C.marca || C.productora;
    if (lleno(marcaDatos)) datos.brand = { "@type": "Brand", name: marcaDatos };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(datos);
    document.head.appendChild(s);
  }

  /* ---------- Scroll: aparición, cabecera y menú ------------------- */
  function animacionesScroll() {
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("visible"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    $$(".revelar, .tarjeta, .seleccion__item").forEach((el) => io.observe(el));

    const cabecera = $("#cabecera");
    const alHacerScroll = () => cabecera.classList.toggle("cabecera--solida", window.scrollY > window.innerHeight * 0.6);
    window.addEventListener("scroll", alHacerScroll, { passive: true });
    alHacerScroll();

    // Marca en el menú y en los filtros la parte que se está viendo
    const vigilar = (selector, enlaces) => {
      const o = new IntersectionObserver((entradas) => {
        entradas.forEach((en) => {
          if (!en.isIntersecting) return;
          enlaces().forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + en.target.id ? "true" : "false"));
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      $$(selector).forEach((z) => o.observe(z));
    };
    vigilar("main > section[id]", () => $$("#menu a"));
    vigilar(".seccion[id]", () => $$("#filtros a"));
  }

  function menuMovil() {
    const boton = $("#botonMenu");
    const menu = $("#menu");
    const poner = (abierto) => {
      boton.setAttribute("aria-expanded", String(abierto));
      menu.classList.toggle("menu--abierto", abierto);
      document.body.classList.toggle("bloqueado", abierto);
      document.body.classList.toggle("menu-abierto", abierto);
    };
    // Numeración y pie del menú (solo se ve en móvil)
    $$("a", menu).forEach((a, i) => a.insertAdjacentHTML("afterbegin", `<span class="menu__num">${dos(i + 1)}</span>`));
    const ig = lleno(C.instagram) ? String(C.instagram).replace(/^@/, "") : "";
    menu.insertAdjacentHTML("beforeend", `<div class="menu__pie">
      ${lleno(C.correo) ? `<a class="menu__dato" href="mailto:${esc(C.correo)}">${esc(C.correo)}</a>` : ""}
      ${ig ? `<a class="menu__dato" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">@${esc(ig)}</a>` : ""}
      ${lleno(C.logo) ? `<img class="menu__logo" src="${esc(C.logo)}" alt="" width="90" height="40">` : ""}
    </div>`);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("menu--abierto")) poner(false); });
    boton.addEventListener("click", () => poner(boton.getAttribute("aria-expanded") !== "true"));
    $$("a", menu).forEach((a) => a.addEventListener("click", () => poner(false)));
  }



  /* ---------- Toques creativos para explorar ------------------------ */
  // Descifra un texto como un código de cámara (letras al azar que se van fijando)
  function descifrar(nodo, duracion = 700) {
    if (movimientoReducido || nodo.dataset.descifrado) return;
    nodo.dataset.descifrado = "1";
    const final = nodo.textContent;
    const signos = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/";
    const pasos = Math.max(8, Math.round(duracion / 40));
    let paso = 0;
    nodo.setAttribute("aria-label", final);
    const t = setInterval(() => {
      paso++;
      const fijas = Math.floor((paso / pasos) * final.length);
      nodo.textContent = Array.from(final).map((c, i) => (c === " " || i < fijas ? c : signos[Math.floor(Math.random() * signos.length)])).join("");
      if (paso >= pasos) { clearInterval(t); nodo.textContent = final; }
    }, 40);
  }
  function titulosDescifrados() {
    const io = new IntersectionObserver((entradas) => entradas.forEach((en) => {
      if (en.isIntersecting) { descifrar(en.target); io.unobserve(en.target); }
    }), { threshold: 0.6 });
    $$(".seccion__titulo, .bloque__titulo, .proximo__titulo").forEach((t) => {
      if (t.children.length === 0) io.observe(t);
    });
  }

  // Código de tiempo que avanza con el scroll, como en el visor de una cámara
  function codigoDeTiempo() {
    const tc = document.createElement("div");
    tc.className = "tc";
    tc.setAttribute("aria-hidden", "true");
    tc.innerHTML = `<span class="tc__rec">REC</span><span class="tc__valor">00:00:00:00</span>`;
    document.body.appendChild(tc);
    const valor = $(".tc__valor", tc);
    const DURACION = 3 * 60 * 25; // 3 minutos a 25 fotogramas por segundo
    let pendiente = false;
    const pintar = () => {
      pendiente = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const f = Math.round((max > 0 ? scrollY / max : 0) * DURACION);
      const fps = f % 25, sec = Math.floor(f / 25) % 60, min = Math.floor(f / 1500) % 60;
      valor.textContent = `00:${dos(min)}:${dos(sec)}:${dos(fps)}`;
      tc.classList.toggle("tc--visible", scrollY > innerHeight * 0.5);
    };
    window.addEventListener("scroll", () => { if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } }, { passive: true });
    pintar();
  }

  // Tira de película entre la Selección y los proyectos: avanza con el scroll
  function tiraDePelicula() {
    const ancla = $("#proyectos");
    if (!ancla || !secciones.length) return;
    const palabras = secciones.map((s) => s.titulo).filter(lleno);
    const fila = palabras.map((p) => `<span>${esc(p)}</span><i aria-hidden="true">✦</i>`).join("");
    const tira = document.createElement("div");
    tira.className = "tira";
    tira.setAttribute("aria-hidden", "true");
    tira.innerHTML = `<div class="tira__pista">${fila}${fila}${fila}</div>`;
    ancla.parentNode.insertBefore(tira, ancla);
    if (movimientoReducido) return;
    const pista = $(".tira__pista", tira);
    let x = 0, ultimoY = scrollY, velocidad = 0, visible = false, corriendo = false;
    new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      if (visible && !corriendo) { corriendo = true; ultimoY = scrollY; requestAnimationFrame(bucle); }
    }).observe(tira);
    const bucle = () => {
      if (!visible || document.hidden) { corriendo = false; return; }
      const dy = scrollY - ultimoY; ultimoY = scrollY;
      velocidad += (dy * 0.25 - velocidad) * 0.1;
      if (visible) {
        x -= 0.6 + velocidad;
        const ancho = pista.scrollWidth / 3;
        if (x < -ancho) x += ancho;
        if (x > 0) x -= ancho;
        pista.style.transform = `translateX(${x}px) skewX(${Math.max(-12, Math.min(12, -velocidad * 0.6))}deg)`;
      }
      requestAnimationFrame(bucle);
    };
  }

  // Botones «magnéticos»: se acercan un poco al ratón
  function botonesMagneticos() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || movimientoReducido) return;
    let ultimo = null, pendiente = false;
    document.addEventListener("pointermove", (e) => {
      ultimo = e;
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => { pendiente = false; mover(ultimo); });
    }, { passive: true });
    const mover = (e) => {
      $$(".seleccion__flecha, .cerrar, .portada__bajar, .contacto__correo").forEach((b) => {
        const r = b.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy);
        const alcance = Math.max(r.width, r.height) * 1.2;
        const t = d < alcance ? `${dx * 0.25}px ${dy * 0.25}px` : "0px 0px";
        if (b.style.translate !== t) b.style.translate = t;
      });
    };
  }

  /* ---------- Intro: entrar a través del logo de Dream Films --------- */
  // Se ve una vez por visita (sesión). Se puede saltar con el botón o con Esc.
  // Para verla de nuevo: añade ?intro a la dirección.
  function intro() {
    const forzar = /[?&]intro\b/.test(location.search);
    let vista = false;
    try { vista = sessionStorage.getItem("introVista") === "1"; } catch (_) {}
    if (!forzar && (vista || movimientoReducido || location.hash.startsWith("#proyecto/"))) return;
    if (!lleno(C.logo)) return;
    try { sessionStorage.setItem("introVista", "1"); } catch (_) {}

    const foto = fotoWeb("sobre-mi");
    const palabras = String(C.nombre || "").split(" ").filter(Boolean);
    const el = document.createElement("div");
    el.className = "intro";
    el.setAttribute("role", "presentation");
    el.innerHTML = `
      <div class="intro__escena">
        ${foto ? `<div class="intro__foto">${imagen(foto, { sizes: "(max-width: 760px) 70vw, 34vw", alt: "", perezosa: false })}</div>` : ""}
        <div class="intro__texto">
          <p class="intro__nombre" aria-label="${esc(C.nombre || "")}">${palabras.map((p) =>
            `<span class="intro__palabra">${Array.from(p).map((l) => `<span class="intro__letra">${esc(l)}</span>`).join("")}</span>`).join(" ")}</p>
          <span class="intro__linea"></span>
          <p class="intro__rol">Filmmaker</p>
          <p class="intro__lugar">Córdoba</p>
        </div>
      </div>
      <div class="intro__haces" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="intro__logo">
        <img class="intro__ab intro__ab--r" src="${esc(C.logo)}" alt="" width="881" height="394">
        <img class="intro__ab intro__ab--c" src="${esc(C.logo)}" alt="" width="881" height="394">
        <img class="intro__logo-img" src="${esc(C.logo)}" alt="" width="881" height="394">
        <span class="intro__brillo"></span>
      </div>
      <div class="intro__destello" aria-hidden="true"></div>
      <div class="intro__vineta" aria-hidden="true"></div>
      <div class="intro__grano"></div>
      <button type="button" class="intro__saltar">Saltar intro</button>`;
    document.body.appendChild(el);
    document.body.classList.add("bloqueado");
    const animPortada = $$(".portada *").flatMap((n) => n.getAnimations());
    animPortada.forEach((a) => { a.pause(); a.currentTime = 0; });

    const logo = $(".intro__logo", el);
    const escena = $(".intro__escena", el);
    const brillo = $(".intro__brillo", el);
    const anims = [];
    const anima = (nodo, frames, opciones) => { const a = nodo.animate(frames, { fill: "both", ...opciones }); anims.push(a); return a; };

    // 1 · Aparece el logo y lo recorre un brillo
    anima(logo, [{ opacity: 0, transform: "scale(.88)" }, { opacity: 1, transform: "scale(1)" }],
      { duration: 1300, easing: "cubic-bezier(.16,1,.3,1)" });
    anima(brillo, [{ backgroundPosition: "160% 0" }, { backgroundPosition: "-60% 0" }],
      { duration: 1100, delay: 700, easing: "cubic-bezier(.4,0,.2,1)" });
    // Haces de luz detrás del logo (girando muy despacio)
    const haces = $(".intro__haces", el);
    anima(haces, [{ opacity: 0, transform: "rotate(-8deg) scale(.9)" }, { opacity: 1, transform: "rotate(4deg) scale(1)", offset: .6 }, { opacity: 0, transform: "rotate(10deg) scale(1.6)" }],
      { duration: 3300, delay: 200, easing: "cubic-bezier(.4,0,.2,1)" });
    // Aberración cromática (lente) que crece al acelerar hacia el logo
    $$(".intro__ab", el).forEach((ab, k) => {
      const d = k === 0 ? 1 : -1;
      anima(ab, [{ opacity: 0, transform: "translate(0,0)" }, { opacity: 0, transform: "translate(0,0)", offset: .35 },
                 { opacity: .75, transform: `translate(${d * 3}px, ${-d * 1}px)` }],
        { duration: 1700, delay: 1700, easing: "cubic-bezier(.7,0,.84,0)" });
    });
    // Destello al atravesar el logo
    anima($(".intro__destello", el), [{ opacity: 0, transform: "scale(.6)" }, { opacity: .85, transform: "scale(1)", offset: .35 }, { opacity: 0, transform: "scale(1.3)" }],
      { duration: 650, delay: 3050, easing: "ease-out" });
    // 2 · Viajamos hacia dentro del lazo izquierdo del infinito
    anima(logo, [{ transform: "scale(1)", opacity: 1 },
                 { transform: "scale(2.4)", opacity: 1, offset: .5 },
                 { transform: "scale(26)", opacity: 1, offset: .92 },
                 { transform: "scale(30)", opacity: 0 }],
      { duration: 1700, delay: 1700, easing: "cubic-bezier(.7,0,.84,0)", fill: "forwards" });
    // 3 · Al otro lado: tu foto y tu nombre
    anima(escena, [{ opacity: 0, transform: "scale(1.3)" }, { opacity: 1, transform: "scale(1)" }],
      { duration: 1400, delay: 3150, easing: "cubic-bezier(.16,1,.3,1)" });
    // El nombre entra letra a letra: de desenfocado a nítido
    $$(".intro__letra", el).forEach((l, i) => anima(l,
      [{ opacity: 0, transform: "translateY(.35em)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }],
      { duration: 800, delay: 3450 + i * 38, easing: "cubic-bezier(.16,1,.3,1)" }));
    anima($(".intro__linea", el), [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 4150, easing: "cubic-bezier(.16,1,.3,1)" });
    // «FILMMAKER» se descifra como un código de cámara
    const rol = $(".intro__rol", el);
    const palabraRol = rol.textContent;
    const signos = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/:";
    anima(rol, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 4200, easing: "ease-out" });
    const inicioRol = setTimeout(() => {
      let paso = 0;
      const total = 16;
      const cifra = setInterval(() => {
        paso++;
        rol.textContent = Array.from(palabraRol).map((c, i) => (i < (paso / total) * palabraRol.length ? c : signos[Math.floor(Math.random() * signos.length)])).join("");
        if (paso >= total) { clearInterval(cifra); rol.textContent = palabraRol; }
      }, 45);
      temporizadores.push(cifra);
    }, 4200);
    const temporizadores = [inicioRol];
    const lugar = $(".intro__lugar", el);
    anima(lugar, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 4950, easing: "cubic-bezier(.16,1,.3,1)" });
    temporizadores.push(setTimeout(() => descifrar(lugar, 650), 4950));
    // 4 · Nos adentramos en la foto y entramos en la web
    anima(escena, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(2.2)", opacity: 0 }],
      { duration: 1100, delay: 6400, easing: "cubic-bezier(.7,0,.84,0)", fill: "forwards" });
    const final = anima(el, [{ backgroundColor: "rgba(10,9,9,1)" }, { backgroundColor: "rgba(10,9,9,0)" }],
      { duration: 700, delay: 7000, easing: "ease-out" });

    let cerrado = false;
    const terminar = (rapido) => {
      if (cerrado) return;
      cerrado = true;
      document.removeEventListener("keydown", teclas);
      temporizadores.forEach((t) => { clearTimeout(t); clearInterval(t); });
      const quitar = () => {
        el.remove();
        if ($("#ventanaProyecto").hidden) document.body.classList.remove("bloqueado");
        // La portada se abre justo al terminar la intro, sin cortes
        animPortada.forEach((a) => { a.currentTime = 0; a.play(); });
      };
      if (rapido) {
        anims.forEach((a) => a.pause());
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out", fill: "both" }).onfinish = quitar;
      } else quitar();
    };
    const teclas = (e) => { if (e.key === "Escape" || e.key === "Enter") terminar(true); };
    document.addEventListener("keydown", teclas);
    $(".intro__saltar", el).addEventListener("click", () => terminar(true));
    final.onfinish = () => terminar(false);
    // Respaldo: si el navegador retrasa el evento (pestaña en segundo plano), cerramos igual
    temporizadores.push(setTimeout(() => terminar(false), 7900));
  }

  /* ---------- Arranque --------------------------------------------- */
  const tituloOriginal = document.title;
  pintarTextos();
  pintarPortada();
  pintarProyectos();
  pintarSeleccion();
  cursorVer();
  pintarProximamente();
  ondasAlPulsar();
  pintarSobreMi();
  pintarContacto();
  avisoBorrador();
  menuMovil();
  animacionesScroll();
  tiraDePelicula();
  titulosDescifrados();
  codigoDeTiempo();
  botonesMagneticos();
  if (location.hash.startsWith("#proyecto/")) segunHash();
  intro();
})();
