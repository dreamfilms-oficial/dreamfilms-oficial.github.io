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
    $$(".galeria button", contenido).forEach((b) => b.addEventListener("click", () => {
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
    const fotos = (Array.isArray(P.imagenes) ? P.imagenes : []).filter((f) => f && lleno(f.src));
    const creditos = (Array.isArray(P.creditos) ? P.creditos : []).filter((g) => g && lleno(g.titulo) && Array.isArray(g.lineas) && g.lineas.some(lleno));
    const fotosHtml = fotos.map((f) => '<img src="' + esc(f.src) + '" alt="' + esc(f.alt || "") + '" loading="lazy">').join("");
    const creditosHtml = creditos.map((g) => '<div><h3 class="etiqueta">' + esc(g.titulo) + '</h3><ul>' + g.lineas.filter(lleno).map((l) => '<li>' + esc(l) + '</li>').join("") + '</ul></div>').join("");
    el.innerHTML = `
      <div class="proximo__claqueta" aria-hidden="true">
        <span class="claqueta__tapa"></span>
        <span class="claqueta__cuerpo">
        <span class="claqueta__fila"><small>PROD.</small><strong>DREAM FILMS</strong></span><span class="claqueta__fila"><small>ESCENA</small><strong>CORTOMETRAJE</strong></span><span class="claqueta__fila claqueta__fila--rec"><small>TOMA</small><strong><i></i>REC</strong></span></span>
      </div>
      <div class="proximo__texto">
        <p class="etiqueta revelar">${esc(P.etiqueta || "Próximamente")}</p>
        <h2 class="proximo__titulo revelar" id="tituloProximo">${esc(P.titulo)}${fotos.length ? "" : ' <span class="proximo__pregunta" aria-label="(próximamente)">?</span>'}</h2>
        ${lleno(P.proyecto) ? `<p class="proximo__proyecto revelar">${esc(P.proyecto)}</p>` : ""}
      ${lleno(P.texto) ? `<p class="proximo__frase revelar">${esc(P.texto)}</p>` : ""}
      ${fotosHtml ? `<div class="proximo__fotos revelar">${fotosHtml}</div>` : ""}
      ${creditosHtml ? `<div class="proximo__creditos revelar">${creditosHtml}</div>` : ""}
        ${lleno(C.logo) ? `<img class="proximo__logo revelar" src="${esc(C.logo)}" alt="${esc(C.productora || "")}" width="200" height="90" loading="lazy">` : ""}
      <a class="proximo__bajar" href="#proyectos" aria-label="Seguir bajando a Proyectos"><span aria-hidden="true">↓</span></a>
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
    let x = -200, y = -200, dentro = false, revisando = false;
    // Activa el círculo solo si lo que hay bajo el puntero es una foto o vídeo
    const activar = (nodo) => {
      const t = dentro && nodo && nodo.closest ? nodo.closest("[data-cursor]") : null;
      c.classList.toggle("cursor--activo", !!t);
      if (t && txt.textContent !== t.dataset.cursor) txt.textContent = t.dataset.cursor;
    };
    // Sigue al ratón exactamente, sin retardo ni inercia
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY; dentro = true;
      c.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      activar(e.target);
    }, { passive: true });
    // Al desplazar con la rueda o con dos dedos en el touchpad, lo que hay bajo
    // el puntero cambia sin mover el ratón: se vuelve a comprobar
    const revisar = () => {
      if (revisando) return;
      revisando = true;
      requestAnimationFrame(() => { revisando = false; activar(document.elementFromPoint(x, y)); });
    };
    window.addEventListener("scroll", revisar, { passive: true, capture: true });
    window.addEventListener("wheel", revisar, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { dentro = false; c.classList.remove("cursor--activo"); });
    window.addEventListener("blur", () => c.classList.remove("cursor--activo"));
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
    $$(".revelar, .tarjeta").forEach((el) => io.observe(el));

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

  // Tira de película antes de los proyectos: corre sola de izquierda a derecha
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
    // Velocidad constante (px por segundo) y en bucle continuo
    const pista = $(".tira__pista", tira);
    const ajustar = () => { pista.style.setProperty("--duracion", `${(pista.scrollWidth / 3) / 80}s`); };
    ajustar();
    document.fonts && document.fonts.ready.then(ajustar);
    tira.classList.add("tira--bucle");
  }


  /* ---------- Sonido de la intro (sintetizado, sin archivos) -------- */
  // Golpe grave al aparecer el logo, brillo, subida de tensión al acercarnos,
  // impacto al atravesarlo, acorde bajo el nombre, tics al descifrar y salida.
  function sonidoIntro() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    let ctx;
    try { ctx = new Ctx(); } catch (_) { return null; }
    const master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    // Reverberación de sala grande generada al vuelo
    const sala = ctx.createConvolver();
    const largo = Math.floor(ctx.sampleRate * 3.2);
    const ir = ctx.createBuffer(2, largo, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 2.6);
    }
    sala.buffer = ir;
    const humedo = ctx.createGain(); humedo.gain.value = 0.35;
    sala.connect(humedo).connect(master);
    const ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const rd = ruidoBuf.getChannelData(0);
    for (let i = 0; i < rd.length; i++) rd[i] = Math.random() * 2 - 1;

    const salida = (nodo, rev = 0.5) => { nodo.connect(master); const r = ctx.createGain(); r.gain.value = rev; nodo.connect(r).connect(sala); };
    const env = (g, t, ataque, pico, caida) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(pico, t + ataque);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
    };
    const ruido = (t, dur) => { const n = ctx.createBufferSource(); n.buffer = ruidoBuf; n.loop = true; n.start(t); n.stop(t + dur); return n; };
    const tono = (t, dur, tipo, f0, f1) => {
      const o = ctx.createOscillator(); o.type = tipo;
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.start(t); o.stop(t + dur + 0.05); return o;
    };

    const sonidos = {
      // Golpe grave y profundo (sub + cuerpo filtrado)
      golpe(t, fuerza = 1) {
        const g = ctx.createGain(); env(g, t, 0.01, 0.9 * fuerza, 2.6); salida(g, 0.6);
        tono(t, 2.6, "sine", 72, 28).connect(g);
        const gn = ctx.createGain(); env(gn, t, 0.005, 0.5 * fuerza, 0.9);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(80, t + 0.9);
        ruido(t, 1).connect(lp).connect(gn); salida(gn, 0.8);
      },
      // Brillo metálico que recorre el logo
      brillo(t) {
        const g = ctx.createGain(); env(g, t, 0.25, 0.12, 1.2); salida(g, 1);
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 6;
        bp.frequency.setValueAtTime(2500, t); bp.frequency.exponentialRampToValueAtTime(9000, t + 1.1);
        ruido(t, 1.5).connect(bp).connect(g);
        [1318.5, 1975.5].forEach((f) => { const gt = ctx.createGain(); env(gt, t + 0.15, 0.05, 0.03, 1.6); tono(t + 0.15, 1.8, "sine", f).connect(gt); salida(gt, 1); });
      },
      // Subida de tensión mientras volamos hacia el logo
      subida(t, dur) {
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + dur); g.gain.setValueAtTime(0.0001, t + dur + 0.02); salida(g, 0.4);
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2;
        bp.frequency.setValueAtTime(220, t); bp.frequency.exponentialRampToValueAtTime(5200, t + dur);
        ruido(t, dur + 0.05).connect(bp).connect(g);
        const gt = ctx.createGain(); gt.gain.setValueAtTime(0.0001, t); gt.gain.exponentialRampToValueAtTime(0.09, t + dur); gt.gain.setValueAtTime(0.0001, t + dur + 0.02);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800;
        [0, 7, -5].forEach((d) => { const o = tono(t, dur, "sawtooth", 55, 220); o.detune.value = d; o.connect(lp); });
        lp.connect(gt); salida(gt, 0.4);
      },
      // Impacto al atravesar el logo
      impacto(t) {
        sonidos.golpe(t, 1.15);
        const g = ctx.createGain(); env(g, t, 0.004, 0.35, 0.5); salida(g, 1);
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1200;
        ruido(t, 0.6).connect(hp).connect(g);
      },
      // Acorde suave y oscuro bajo el nombre (La menor con novena)
      acorde(t, dur) {
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 1.2); g.gain.setValueAtTime(0.07, t + dur - 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); salida(g, 0.9);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; lp.connect(g);
        [110, 164.8, 220, 261.6, 493.9].forEach((f, k) => { const o = tono(t, dur, k % 2 ? "triangle" : "sine", f); o.detune.value = (k - 2) * 4; o.connect(lp); });
      },
      // Tic de cámara (descifrado de letras)
      tic(t) {
        const g = ctx.createGain(); env(g, t, 0.001, 0.05, 0.03); salida(g, 0.2);
        const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 3500 + Math.random() * 2500; hp.Q.value = 8;
        ruido(t, 0.05).connect(hp).connect(g);
      },
      // Campana suave para «Córdoba»
      campana(t) {
        [[659.3, 0.05], [1318.5, 0.02], [987.8, 0.025]].forEach(([f, v]) => { const g = ctx.createGain(); env(g, t, 0.01, v, 2.4); tono(t, 2.5, "sine", f).connect(g); salida(g, 1); });
      },
      // Soplo de salida hacia la web
      soplo(t) {
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); salida(g, 0.8);
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.5;
        bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(3500, t + 0.8); bp.frequency.exponentialRampToValueAtTime(300, t + 1.4);
        ruido(t, 1.5).connect(bp).connect(g);
      }
    };

    // Guion: segundo exacto de la intro en que suena cada cosa
    const guion = [[0, (t) => sonidos.golpe(t)], [0.7, (t) => sonidos.brillo(t)], [1.7, (t) => sonidos.subida(t, 1.38)],
      [3.08, (t) => sonidos.impacto(t)], [3.3, (t) => sonidos.acorde(t, 4.4)], [4.95, (t) => sonidos.campana(t)], [6.4, (t) => sonidos.soplo(t)]];
    for (let k = 0; k < 16; k++) guion.push([4.2 + k * 0.045, (t) => sonidos.tic(t)]);
    for (let k = 0; k < 12; k++) guion.push([4.95 + k * 0.05, (t) => sonidos.tic(t)]);

    let empezado = false;
    return {
      estado: () => ctx.state,
      // desde = segundos de intro ya transcurridos (por si el sonido se activa tarde)
      empezar(desde = 0) {
        if (empezado) return Promise.resolve(true);
        return ctx.resume().then(() => {
          if (ctx.state !== "running" || empezado) return ctx.state === "running";
          empezado = true;
          const base = ctx.currentTime + 0.03 - desde;
          guion.forEach(([seg, f]) => { if (seg >= desde - 0.05) f(base + seg); });
          return true;
        }).catch(() => false);
      },
      silenciar(si) { master.gain.setTargetAtTime(si ? 0 : 0.9, ctx.currentTime, 0.05); },
      cerrar(rapido) {
        master.gain.setTargetAtTime(0, ctx.currentTime, rapido ? 0.12 : 0.6);
        setTimeout(() => ctx.close().catch(() => {}), rapido ? 900 : 3500);
      }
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
      <button type="button" class="intro__sonido" aria-pressed="false"><span class="intro__ondas" aria-hidden="true"><i></i><i></i><i></i></span><span class="intro__sonido-txt">Activar sonido</span></button>
      <button type="button" class="intro__saltar">Saltar intro</button>
      <div class="intro__puerta">
        <img class="intro__puerta-logo" src="${esc(C.logo)}" alt="Dream Films" width="881" height="394">
        <button type="button" class="intro__entrar"><span>Entrar</span></button>
        <p class="intro__aviso"><span class="intro__ondas" aria-hidden="true"><i></i><i></i><i></i></span>Mejor con sonido</p>
      </div>`;
    document.body.appendChild(el);
    document.body.classList.add("bloqueado");
    const animPortada = $$(".portada *").flatMap((n) => n.getAnimations());
    animPortada.forEach((a) => { a.pause(); a.currentTime = 0; });

    const logo = $(".intro__logo", el);
    const escena = $(".intro__escena", el);
    // Puerta: la intro (con sonido) empieza al pulsar «Entrar», así el navegador deja sonar el audio
    const puerta = $(".intro__puerta", el);
    let arrancado = false;
    const saltarPuerta = () => {
      if (arrancado) return;
      arrancado = true;
      document.removeEventListener("keydown", teclasPuerta);
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out", fill: "both" }).onfinish = () => {
        el.remove();
        if ($("#ventanaProyecto").hidden) document.body.classList.remove("bloqueado");
        animPortada.forEach((a) => { a.currentTime = 0; a.play(); });
      };
    };
    const teclasPuerta = (e) => { if (e.key === "Escape") saltarPuerta(); };
    document.addEventListener("keydown", teclasPuerta);
    $(".intro__saltar", el).addEventListener("click", saltarPuerta);
    $(".intro__entrar", el).addEventListener("click", () => {
      if (arrancado) return;
      arrancado = true;
      document.removeEventListener("keydown", teclasPuerta);
      el.classList.add("intro--en-marcha");
      puerta.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: "ease-out", fill: "forwards" }).onfinish = () => puerta.remove();
      arrancar();
    });
    requestAnimationFrame(() => $(".intro__entrar", el).focus({ preventScroll: true }));

    const arrancar = () => {
      // Sonido: intenta sonar solo; si el navegador lo bloquea, se activa con el botón o al tocar
      const audio = sonidoIntro();
      const inicioIntro = performance.now();
      const botonSonido = $(".intro__sonido", el);
      const textoSonido = $(".intro__sonido-txt", el);
      let silencio = false;
      const marcarSonando = () => { el.classList.add("intro--sonando"); botonSonido.setAttribute("aria-pressed", "true"); textoSonido.textContent = "Silenciar"; };
      if (!audio) botonSonido.hidden = true;
      else {
        audio.empezar(0).then((ok) => { if (ok) marcarSonando(); });
        const activar = (e) => {
          if (e && e.target.closest(".intro__saltar")) return;
          if (audio.estado() === "running" && el.classList.contains("intro--sonando")) {
            if (e && e.target.closest(".intro__sonido")) { silencio = !silencio; audio.silenciar(silencio); textoSonido.textContent = silencio ? "Activar sonido" : "Silenciar"; botonSonido.setAttribute("aria-pressed", String(!silencio)); }
            return;
          }
          audio.empezar((performance.now() - inicioIntro) / 1000).then((ok) => { if (ok) marcarSonando(); });
        };
        el.addEventListener("pointerdown", activar);
      }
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
        if (audio) audio.cerrar(rapido);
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
    };
  }

  /* ---------- Arranque --------------------------------------------- */
  const tituloOriginal = document.title;
  pintarTextos();
  pintarPortada();
  pintarProyectos();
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
  if (location.hash.startsWith("#proyecto/")) segunHash();
  /* intro anterior sustituida por introV2 */
})();
/* Intro anterior (meteoritos, puerta «Entrar» y sonido) sustituida el 26 dic por la intro automática sin sonido de index.html. */
  function introV2() { const $ = (s, r) => (r || document).querySelector(s);
    const forzada = new URLSearchParams(location.search).has("intro");
    if (!forzada && (sessionStorage.getItem("introVista") || location.hash.startsWith("#proyecto/") || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    const FOTOS = [
      "img/esad/01-800.webp","img/esad/02-800.webp","img/esad/03-800.webp","img/esad/04-800.webp","img/esad/05-800.webp","img/esad/06-800.webp",
      "img/bodas/01-800.webp","img/bodas/02-800.webp","img/bodas/03-800.webp","img/bodas/04-800.webp","img/bodas/05-800.webp",
      "img/la-celestina/01-800.webp","img/la-celestina/02-800.webp","img/la-celestina/03-800.webp",
      "img/gala/01-800.webp","img/gala/02-800.webp","img/gala/03-800.webp",
      "img/parejas/01-800.webp","img/parejas/02-800.webp","img/parejas/03-800.webp","img/parejas/04-800.webp",
      "img/personajes/01-800.webp","img/personajes/02-800.webp","img/personajes/03-800.webp","img/personajes/04-800.webp",
      "img/circo-y-danza/01-800.webp","img/circo-y-danza/02-800.webp","img/circo-y-danza/03-800.webp",
      "img/asfixia/01-800.webp","img/asfixia/02-800.webp","img/asfixia/03-800.webp",
      "img/pobreza/01-800.webp","img/pobreza/02-800.webp","img/pobreza/03-800.webp",
      "img/gervasio-sanchez/01-800.webp","img/gervasio-sanchez/02-800.webp","img/gervasio-sanchez/03-800.webp",
      "img/retrato-bicolor/01-800.webp",
      "fotos/cortometrajes/rodaje-1-web.jpg","fotos/cortometrajes/rodaje-2-web.jpg",
      "fotos/cortometrajes/cartel-feliz-ano.jpg","fotos/cortometrajes/cartel-feliz-ano-manos.png",
      "img/_web/portada-800.webp","img/_web/sobre-mi-800.webp"
    ];
    const el = document.createElement("div");
    el.className = "intro2";
    el.id = "intro";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Intro de Dream Films");
    el.innerHTML =
      '<canvas aria-hidden="true"></canvas>' +
      '<div class="intro2__final"><img src="img/logo-dream-films-sin-fondo.png" alt="Dream Films">' +
      "<h1>DREAM FILMS</h1><p>Cine \u00b7 Bodas \u00b7 Eventos \u00b7 Corporativo</p>" +
      "<small>\u00c1NGEL P\u00c9REZ CASTILLO \u2014 C\u00d3RDOBA</small></div>" +
      '<div class="intro2__puerta"><img src="img/logo-dream-films-sin-fondo.png" alt="Dream Films">' +
      '<button class="intro2__entrar" type="button">ENTRAR</button><span>Mejor con sonido</span></div>' +
      '<button class="intro2__sonido" type="button" aria-label="Silenciar la intro">\uD83D\uDD0A</button>' +
      '<button class="intro2__saltar" type="button">SALTAR INTRO</button>';
    document.body.appendChild(el);
    document.body.classList.add("bloqueado");
    // La animación de apertura de la portada espera en su fotograma 0 tras la
    // intro: si corriera por detrás, al desvanecerse la intro se vería la
    // página ya abierta y un segundo después la animación se repetiría.
    const animApertura = [];
    document.querySelectorAll(".portada, .portada *, #menu, #menu *").forEach((n) => {
      if (n.getAnimations) n.getAnimations().forEach((a) => {
        animApertura.push(a);
        try { a.pause(); a.currentTime = 0; } catch (e) {}
      });
    });
    const canvas = $("canvas", el), ctx = canvas.getContext("2d");
    const puerta = $(".intro2__puerta", el), finalEl = $(".intro2__final", el);
    const btnSaltar = $(".intro2__saltar", el), btnSonido = $(".intro2__sonido", el);
    let W = 0, H = 0, meteoros = [], estrellas = [], inicio = 0, raf = 0, audio = null, master = null, silenciado = false, cerrado = false;
    const DUR = { vuelo: 1150, escalon: 52, formado: 3400, fusion: 900, total: 5200 };
    const imagenes = FOTOS.map((n) => { const im = new Image(); im.src = n; return im; });
    const suave = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const limitar = (x) => Math.max(0, Math.min(1, x));
    function medir() {
      const DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * DPR; canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      estrellas = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .3, a: Math.random() * .55 + .15 }));
    }
    function puntoInfinito(t, cx, cy, a) { const s = Math.sin(t), c = Math.cos(t), d = 1 + s * s; return { x: cx + a * c / d, y: cy + a * s * c / d }; }
    function preparar() {
      const cx = W / 2, cy = H * 0.46;
      const a = Math.min(W * 0.41, H * 0.62, 560);
      const base = Math.max(40, Math.min(84, Math.min(W, H) * 0.115));
      meteoros = FOTOS.map((nombre, i) => {
        const t = (i / FOTOS.length) * Math.PI * 2;
        const destino = puntoInfinito(t, cx, cy, a);
        const sig = puntoInfinito(t + 0.02, cx, cy, a);
        const angulo = Math.atan2(sig.y - destino.y, sig.x - destino.x);
        const dir = Math.atan2(destino.y - cy, destino.x - cx) + (Math.random() - .5) * 0.9;
        const dist = Math.max(W, H) * 0.85 + Math.random() * 220;
        return { img: imagenes[i], destino, anguloFinal: angulo * 0.35, origen: { x: cx + Math.cos(dir) * dist, y: cy + Math.sin(dir) * dist }, retraso: i * DUR.escalon + Math.random() * 90, tam: base * (0.82 + Math.random() * 0.42), giro: (Math.random() - .5) * 1.6, estela: [] };
      });
    }
    function dibujarFoto(m, x, y, tam, rot, alfa) {
      const im = m.img;
      if (!im.complete || !im.naturalWidth) return;
      const w = tam, h = tam * 0.74, r = 7;
      ctx.save(); ctx.globalAlpha = alfa; ctx.translate(x, y); ctx.rotate(rot);
      ctx.shadowColor = "rgba(255,70,50,.75)"; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.clip();
      const esc = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      ctx.drawImage(im, -im.naturalWidth * esc / 2, -im.naturalHeight * esc / 2, im.naturalWidth * esc, im.naturalHeight * esc);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = alfa; ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.stroke(); ctx.restore();
    }
    function fotograma(ahora) {
      const t = ahora - inicio;
      ctx.clearRect(0, 0, W, H);
      for (const e of estrellas) { ctx.globalAlpha = e.a; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      const fusion = limitar((t - DUR.formado) / DUR.fusion);
      for (const m of meteoros) {
        const p = limitar((t - m.retraso) / DUR.vuelo);
        if (p <= 0) continue;
        const e = suave(p);
        const x = m.origen.x + (m.destino.x - m.origen.x) * e;
        const y = m.origen.y + (m.destino.y - m.origen.y) * e - Math.sin(e * Math.PI) * 36;
        if (p < 1) {
          m.estela.push({ x, y }); if (m.estela.length > 14) m.estela.shift();
          for (let i = 1; i < m.estela.length; i++) {
            const q = i / m.estela.length;
            ctx.strokeStyle = "rgba(255," + (90 + Math.round(120 * q)) + ",60," + (q * 0.55) + ")";
            ctx.lineWidth = q * 5; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(m.estela[i - 1].x, m.estela[i - 1].y); ctx.lineTo(m.estela[i].x, m.estela[i].y); ctx.stroke();
          }
        } else m.estela.length = 0;
        const rot = m.giro * (1 - e) + m.anguloFinal * e;
        const tam = m.tam * (1.25 - 0.25 * e) * (1 - fusion * 0.55);
        dibujarFoto(m, x, y, tam, rot, (0.25 + 0.75 * p) * (1 - fusion));
      }
      if (t > DUR.formado - 160 && t < DUR.formado + 520) {
        const q = 1 - Math.abs(t - (DUR.formado + 160)) / 360;
        const g = ctx.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.min(W, H) * 0.55);
        g.addColorStop(0, "rgba(255,210,190," + (0.5 * Math.max(0, q)) + ")");
        g.addColorStop(1, "rgba(255,60,40,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      const pf = suave(limitar((t - DUR.formado - 250) / 750));
      finalEl.style.opacity = pf;
      finalEl.style.transform = "translate(-50%,-50%) scale(" + (0.92 + 0.08 * pf) + ")";
      if (t < DUR.total) raf = requestAnimationFrame(fotograma); else salir();
    }
    function sonido() {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        master = audio.createGain(); master.gain.value = silenciado ? 0 : 0.9; master.connect(audio.destination);
        const ruido = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
        const datos = ruido.getChannelData(0);
        for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
        function whoosh(cuando, tono, vol) {
          const src = audio.createBufferSource(); src.buffer = ruido;
          const f = audio.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.4;
          f.frequency.setValueAtTime(tono, audio.currentTime + cuando);
          f.frequency.exponentialRampToValueAtTime(tono * 4.2, audio.currentTime + cuando + 0.42);
          const g = audio.createGain();
          g.gain.setValueAtTime(0, audio.currentTime + cuando);
          g.gain.linearRampToValueAtTime(vol, audio.currentTime + cuando + 0.16);
          g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + cuando + 0.55);
          src.connect(f); f.connect(g); g.connect(master);
          src.start(audio.currentTime + cuando); src.stop(audio.currentTime + cuando + 0.6);
        }
        for (let i = 0; i < 16; i++) whoosh(0.12 + i * 0.17, 300 + Math.random() * 700, 0.05 + Math.random() * 0.05);
        whoosh(2.55, 180, 0.16); whoosh(2.95, 140, 0.2);
        const t0 = audio.currentTime + DUR.formado / 1000;
        const osc = audio.createOscillator(), g = audio.createGain();
        osc.frequency.setValueAtTime(120, t0); osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.7);
        g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.9);
        osc.connect(g); g.connect(master); osc.start(t0); osc.stop(t0 + 1);
        [220, 277.18, 329.63, 440].forEach((fr, i) => {
          const o = audio.createOscillator(), og = audio.createGain();
          o.type = "triangle"; o.frequency.value = fr;
          og.gain.setValueAtTime(0, t0 + i * 0.07);
          og.gain.linearRampToValueAtTime(0.07, t0 + i * 0.07 + 0.25);
          og.gain.exponentialRampToValueAtTime(0.001, t0 + 2.1);
          o.connect(og); og.connect(master); o.start(t0 + i * 0.07); o.stop(t0 + 2.2);
        });
      } catch (e) { audio = null; }
    }
    function salir() {
      if (cerrado) return; cerrado = true;
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", teclas);
      window.removeEventListener("resize", alRedimensionar);
      if (audio) { try { audio.close(); } catch (e) {} }
      sessionStorage.setItem("introVista", "1");
      // La apertura arranca en el mismo instante en que la intro empieza a
      // desvanecerse, no al terminar el fundido: nada de ver la página
      // abierta un segundo y luego la animación repetida.
      animApertura.forEach((a) => { try { a.currentTime = 0; a.play(); } catch (e) {} });
      el.classList.add("intro2--fuera");
      setTimeout(() => {
        el.remove();
        const ventana = $("#ventanaProyecto");
        if (!ventana || ventana.hidden) document.body.classList.remove("bloqueado");
      }, 720);
    }
    function teclas(e) { if (e.key === "Escape") salir(); }
    function alRedimensionar() { medir(); if (meteoros.length) preparar(); }
    medir();
    window.addEventListener("resize", alRedimensionar);
    document.addEventListener("keydown", teclas);
    btnSaltar.addEventListener("click", salir);
    btnSonido.addEventListener("click", () => {
      silenciado = !silenciado;
      if (master) master.gain.value = silenciado ? 0 : 0.9;
      btnSonido.textContent = silenciado ? "\uD83D\uDD07" : "\uD83D\uDD0A";
      btnSonido.setAttribute("aria-label", silenciado ? "Activar el sonido de la intro" : "Silenciar la intro");
    });
    $(".intro2__entrar", el).addEventListener("click", () => {
      puerta.classList.add("oculta");
      el.classList.add("intro2--en-marcha");
      finalEl.style.opacity = 0;
      preparar(); sonido();
      inicio = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fotograma);
    });
  }
