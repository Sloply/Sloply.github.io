/* Portafolio · Rubén Russell Caraballo Oliveras
   Interacciones propias (sin librerías). Las animaciones de scroll las hace motion.js. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Menú móvil ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.getElementById("nav-links");
  toggle.addEventListener("click", function () {
    var open = links.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  });
  links.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { links.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); }
  });

  /* ---------- RRCO = volver al inicio ---------- */
  document.querySelector(".brand").addEventListener("click", function (e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    history.replaceState(null, "", location.pathname + location.search);
  });

  /* ---------- Otter Knight dentro de la página ---------- */
  var gameDlg = document.getElementById("game");
  var gameFrame = document.getElementById("game-frame");
  document.querySelectorAll("[data-play]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (window.matchMedia("(max-width: 760px)").matches) return; // en móvil abre la página del juego
      e.preventDefault();
      gameFrame.src = "otter-knight/index.html";
      gameDlg.showModal();
      setTimeout(function () { gameFrame.focus(); }, 300);
    });
  });
  function closeGame() { gameDlg.close(); }
  document.getElementById("game-close").addEventListener("click", closeGame);
  gameDlg.addEventListener("close", function () { gameFrame.src = "about:blank"; });

  /* ---------- Enlace activo según la sección visible ---------- */
  var navMap = {};
  links.querySelectorAll("a[href^='#']").forEach(function (a) { navMap[a.getAttribute("href").slice(1)] = a; });
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting && navMap[en.target.id]) {
        Object.keys(navMap).forEach(function (k) { navMap[k].classList.remove("is-active"); });
        navMap[en.target.id].classList.add("is-active");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("main section[id]").forEach(function (s) { spy.observe(s); });

  /* ---------- Russell ⇄ Sloply ---------- */
  var nameEl = document.getElementById("name-swap");
  var imgR = document.getElementById("img-russell");
  var imgS = document.getElementById("img-sloply");
  var isRussell = true, typing = null;
  function typeName(text) {
    clearTimeout(typing);
    if (reduce) { nameEl.textContent = text; return; }
    nameEl.textContent = "";
    var i = 0;
    (function step() {
      if (i < text.length) { nameEl.textContent += text[i++]; typing = setTimeout(step, 90); }
    })();
  }
  function swap() {
    isRussell = !isRussell;
    imgR.classList.toggle("is-on", isRussell);
    imgS.classList.toggle("is-on", !isRussell);
    nameEl.classList.toggle("is-sloply", !isRussell);
    typeName(isRussell ? "Russell" : "Sloply");
  }
  document.getElementById("avatar").addEventListener("click", swap);
  var auto = reduce ? null : setInterval(swap, 6000);
  document.getElementById("avatar").addEventListener("mouseenter", function () { clearInterval(auto); });

  /* ---------- Rol que se reescribe (efecto terminal) ---------- */
  var roleEl = document.getElementById("role-type");
  var roles = [
    "Infraestructura · Automatización con IA · Ciberseguridad",
    "Linux · Docker · Monitoreo",
    "n8n · APIs · IA local con Ollama",
    "Profesor universitario de ciberseguridad"
  ];
  if (!reduce && roleEl) {
    var r = 0;
    setInterval(function () {
      r = (r + 1) % roles.length;
      var txt = roles[r], cur = roleEl.textContent;
      var del = setInterval(function () {
        cur = cur.slice(0, -2); roleEl.textContent = cur;
        if (!cur.length) {
          clearInterval(del);
          var j = 0;
          var add = setInterval(function () {
            roleEl.textContent = txt.slice(0, ++j);
            if (j >= txt.length) clearInterval(add);
          }, 28);
        }
      }, 14);
    }, 5200);
  }

  /* ---------- Videos de YouTube (carga al hacer clic) ---------- */
  document.querySelectorAll(".video").forEach(function (box) {
    var id = (box.getAttribute("data-youtube") || "").trim();
    var title = box.getAttribute("data-title") || "Video";
    if (!id) {
      box.innerHTML = '<div class="video-ph"><span class="ph-icon">▶</span><strong>Demo próximamente</strong><span>video en preparación</span></div>';
      return;
    }
    var watch = "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
    box.innerHTML =
      '<button class="video-play" type="button" aria-label="Reproducir: ' + title + '">' +
      '<img src="https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/hqdefault.jpg" alt="" loading="lazy">' +
      '<span class="play-btn" aria-hidden="true">▶</span></button>' +
      '<a class="video-yt" href="' + watch + '" target="_blank" rel="noopener noreferrer">Ver en YouTube ↗</a>';
    box.querySelector(".video-play").addEventListener("click", function () {
      box.innerHTML =
        '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0" title="' + title + '" ' +
        'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' +
        '<a class="video-yt" href="' + watch + '" target="_blank" rel="noopener noreferrer">Ver en YouTube ↗</a>';
    });
  });

  /* ---------- Filtro de certificaciones ---------- */
  var chips = document.querySelectorAll(".chip");
  var certGrid = document.querySelector(".certs");
  var certCount = document.querySelector(".certs-count");
  function updateCertCount() {
    if (!certCount) return;
    var n = document.querySelectorAll(".cert:not([hidden])").length;
    certCount.textContent = n + (n === 1 ? " certificado" : " certificados");
  }
  updateCertCount();
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.classList.toggle("is-on", c === chip); c.setAttribute("aria-selected", c === chip); });
      document.querySelectorAll(".cert").forEach(function (card) {
        card.hidden = !(f === "todas" || card.getAttribute("data-cat") === f);
      });
      if (certGrid) certGrid.scrollLeft = 0;
      updateCertCount();
    });
  });

  /* ---------- Visor de certificados ---------- */
  var lb = document.getElementById("lightbox");
  var lbImg = document.getElementById("lightbox-img");
  document.querySelectorAll(".cert-thumb[data-full]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      lbImg.src = btn.getAttribute("data-full");
      lbImg.alt = btn.getAttribute("aria-label").replace("Ampliar ", "");
      lb.showModal();
    });
  });
  document.getElementById("lightbox-close").addEventListener("click", function () { lb.close(); });
  lb.addEventListener("click", function (e) { if (e.target === lb) lb.close(); });

  /* ---------- Terminal que se escribe sola (datos de ejemplo, sin IPs) ---------- */
  var term = document.getElementById("term");
  var lines = [
    ["cmd", "docker ps --format '{{.Names}}  {{.Status}}'"],
    ["out", "otter-responde  Up"],
    ["out", "n8n             Up"],
    ["cmd", "systemctl is-active tailscaled ollama"],
    ["ok", "active\nactive"],
    ["cmd", "curl -s -o /dev/null -w \"%{http_code}\\n\" https://ottersystemspr.com"],
    ["ok", "200"]
  ];
  function renderAll() {
    term.innerHTML = lines.map(function (l) {
      return l[0] === "cmd" ? '<span class="t-p">$</span> ' + l[1] : '<span class="t-' + l[0] + '">' + l[1] + "</span>";
    }).join("\n");
  }
  if (term) {
    if (reduce) { renderAll(); }
    else {
      var started = false;
      new IntersectionObserver(function (en, obs) {
        if (!en[0].isIntersecting || started) return;
        started = true; obs.disconnect();
        var li = 0, html = "";
        (function nextLine() {
          if (li >= lines.length) { term.innerHTML = html + '\n<span class="t-p">$</span> <span class="caret"></span>'; return; }
          var l = lines[li++];
          if (l[0] === "cmd") {
            var k = 0, prefix = html + (html ? "\n" : "") + '<span class="t-p">$</span> ';
            (function typeCmd() {
              term.innerHTML = prefix + l[1].slice(0, k) + '<span class="caret"></span>';
              if (k++ < l[1].length) setTimeout(typeCmd, 38);
              else { html = prefix + l[1]; setTimeout(nextLine, 260); }
            })();
          } else {
            html += "\n" + '<span class="t-' + l[0] + '">' + l[1] + "</span>";
            term.innerHTML = html;
            setTimeout(nextLine, 320);
          }
        })();
      }, { threshold: 0.4 }).observe(term);
    }
  }

  /* ---------- Mascota: la nutria Sloply (pixel art) ----------
     Mira hacia donde está el cursor, saluda si te acercas, se asusta si haces clic
     y se duerme si no haces nada. ?nutria=vector muestra la versión dibujada en SVG. */
  if (/[?&]nutria=vector/.test(location.search)) { vectorPet(); } else { pixelPet(); }

  function pixelPet() {
    var base = "Imagenes/nutria/";
    var poses = ["sonriendo", "saludando", "sorprendida", "dormido"];
    poses.forEach(function (n) { var i = new Image(); i.src = base + n + ".png"; });
    var pet = document.createElement("button");
    pet.className = "otter-pet otter-pixel";
    pet.type = "button";
    pet.setAttribute("aria-label", "Nutria Sloply: volver arriba");
    pet.innerHTML = '<span class="otter-bubble" aria-hidden="true">¡Hola! 👋</span>' +
      '<span class="otter-sprite"><img src="' + base + 'sonriendo.png" alt=""></span>';
    document.body.appendChild(pet);
    var img = pet.querySelector("img"), sprite = pet.querySelector(".otter-sprite");
    var pose = "sonriendo", locked = 0, idleTimer = 0;
    function setPose(n) { if (n !== pose) { pose = n; img.src = base + n + ".png"; } }
    function rest() { if (Date.now() > locked) setPose("sonriendo"); }
    function wake() {
      clearTimeout(idleTimer);
      if (pose === "dormido") { setPose("sorprendida"); locked = Date.now() + 600; setTimeout(rest, 650); }
      idleTimer = setTimeout(function () { setPose("dormido"); }, 15000);
    }
    var lastX = 0, lastT = 0;
    window.addEventListener("mousemove", function (e) {
      wake();
      var r = pet.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      sprite.classList.toggle("is-flipped", e.clientX < cx - 10);   // la nutria mira hacia el cursor
      var near = Math.hypot(e.clientX - cx, e.clientY - cy) < 170;
      var now = performance.now(), speed = Math.abs(e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
      if (Date.now() < locked) return;
      if (speed > 4.5) { setPose("sorprendida"); locked = Date.now() + 500; setTimeout(rest, 550); return; }
      setPose(near ? "saludando" : "sonriendo");
    }, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("touchstart", function () { wake(); setPose("saludando"); locked = Date.now() + 900; setTimeout(rest, 950); }, { passive: true });
    pet.addEventListener("click", function () {
      setPose("sorprendida"); locked = Date.now() + 700; setTimeout(rest, 750);
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    function showPet() { pet.classList.toggle("is-shown", scrollY > 400); }
    window.addEventListener("scroll", showPet, { passive: true }); showPet();
    wake();
  }

  function vectorPet() {
    var pet = document.createElement("button");
    pet.className = "otter-pet";
    pet.type = "button";
    pet.setAttribute("aria-label", "Nutria Sloply: volver arriba");
    pet.innerHTML =
      '<span class="otter-bubble" aria-hidden="true">¡Hola! 👋</span>' +
      '<svg viewBox="0 0 140 124" aria-hidden="true">' +
        /* cuerpo y hombros (se asoma desde abajo) */
        '<path d="M22 124 C22 92 40 82 70 82 C100 82 118 92 118 124 Z" fill="#b65a22"/>' +
        '<path d="M46 124 C46 102 56 94 70 94 C84 94 94 102 94 124 Z" fill="#f0cf9f"/>' +
        /* orejitas bajas a los lados (las nutrias casi no tienen oreja) */
        '<ellipse cx="25" cy="52" rx="8" ry="7" fill="#8c3f15"/><ellipse cx="25" cy="52" rx="3.5" ry="3" fill="#5a240a"/>' +
        '<ellipse cx="115" cy="52" rx="8" ry="7" fill="#8c3f15"/><ellipse cx="115" cy="52" rx="3.5" ry="3" fill="#5a240a"/>' +
        /* cabeza ancha y aplanada */
        '<path d="M22 62 C22 34 44 22 70 22 C96 22 118 34 118 62 C118 86 98 98 70 98 C42 98 22 86 22 62 Z" fill="#c4682a"/>' +
        /* hocico y cachetes claros, grandes */
        '<path d="M34 74 C34 62 48 58 58 62 C64 64 76 64 82 62 C92 58 106 62 106 74 C106 90 90 98 70 98 C50 98 34 90 34 74 Z" fill="#f2d3a4"/>' +
        /* lentes rojos subidos en la frente (marca Sloply) */
        '<g><rect x="36" y="28" width="28" height="13" rx="4" fill="#1d1d22" stroke="#e63946" stroke-width="3"/>' +
        '<rect x="76" y="28" width="28" height="13" rx="4" fill="#1d1d22" stroke="#e63946" stroke-width="3"/>' +
        '<path d="M64 33 h12" stroke="#e63946" stroke-width="3"/><path d="M41 32 h7" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/><path d="M81 32 h7" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/></g>' +
        /* ojos */
        '<ellipse class="eye-white" data-cx="52" data-cy="55" cx="52" cy="55" rx="8.5" ry="9" fill="#fff"/>' +
        '<ellipse class="eye-white" data-cx="88" data-cy="55" cx="88" cy="55" rx="8.5" ry="9" fill="#fff"/>' +
        '<circle class="pupil" data-cx="52" data-cy="55" cx="52" cy="55" r="4.8" fill="#1a1410"/>' +
        '<circle class="pupil" data-cx="88" data-cy="55" cx="88" cy="55" r="4.8" fill="#1a1410"/>' +
        /* nariz ancha, boca y bigotes */
        '<path d="M61 68 C61 64 79 64 79 68 C79 73 74 76 70 76 C66 76 61 73 61 68 Z" fill="#3b1b0a"/>' +
        '<path d="M70 76 v4 M62 82 q8 6 16 0" stroke="#3b1b0a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<g fill="#a66a3a"><circle cx="54" cy="76" r="1.4"/><circle cx="50" cy="80" r="1.4"/><circle cx="56" cy="81" r="1.4"/><circle cx="86" cy="76" r="1.4"/><circle cx="90" cy="80" r="1.4"/><circle cx="84" cy="81" r="1.4"/></g>' +
        '<path d="M46 77 l-20 -4 M46 82 l-21 1 M94 77 l20 -4 M94 82 l21 1" stroke="#e9dcc8" stroke-width="1.3" stroke-linecap="round"/>' +
        /* patitas apoyadas en el borde */
        '<ellipse cx="44" cy="118" rx="13" ry="8" fill="#9c4a1a"/><ellipse cx="96" cy="118" rx="13" ry="8" fill="#9c4a1a"/>' +
        '<path d="M38 114 v5 M44 113 v6 M50 114 v5 M90 114 v5 M96 113 v6 M102 114 v5" stroke="#6e300e" stroke-width="1.6" stroke-linecap="round"/>' +
      "</svg>";
    document.body.appendChild(pet);
    var pupils = pet.querySelectorAll(".pupil");
    var whites = pet.querySelectorAll(".eye-white");
    var mx = innerWidth / 2, my = innerHeight / 2, raf = 0;
    function look() {
      raf = 0;
      var box = pet.querySelector("svg").getBoundingClientRect();
      if (!box.width) return;
      var sx = box.width / 140, sy = box.height / 124;
      pupils.forEach(function (p) {
        var cx = +p.getAttribute("data-cx"), cy = +p.getAttribute("data-cy");
        var ex = box.left + cx * sx, ey = box.top + cy * sy;
        var ang = Math.atan2(my - ey, mx - ex);
        var dist = Math.min(3.6, Math.hypot(mx - ex, my - ey) / 45);
        p.setAttribute("cx", (cx + Math.cos(ang) * dist).toFixed(2));
        p.setAttribute("cy", (cy + Math.sin(ang) * dist).toFixed(2));
      });
    }
    function onMove(x, y) { mx = x; my = y; if (!raf) raf = requestAnimationFrame(look); }
    window.addEventListener("mousemove", function (e) { onMove(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener("touchstart", function (e) { var t = e.touches[0]; onMove(t.clientX, t.clientY); }, { passive: true });
    pet.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
    // Se asoma después de la portada
    function showPet() { pet.classList.toggle("is-shown", scrollY > 400); }
    window.addEventListener("scroll", showPet, { passive: true }); showPet();
    pet.addEventListener("transitionend", look);
    // Parpadeo: se cierran los ojos en su sitio (sin animar transformaciones)
    function blink() {
      whites.forEach(function (w) { w.setAttribute("ry", "1"); });
      pupils.forEach(function (p) { p.setAttribute("r", "0"); });
      setTimeout(function () {
        whites.forEach(function (w) { w.setAttribute("ry", "9"); });
        pupils.forEach(function (p) { p.setAttribute("r", "4.8"); });
      }, 140);
    }
    if (!reduce) setInterval(blink, 4200);
  }
})();
