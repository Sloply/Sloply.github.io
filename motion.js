/* ============================================================================
   PREMIUM LANDING KIT · motion.js
   Motor de animaciones de Otter Systems PR. Sin dependencias (~3 KB).
   --------------------------------------------------------------------------
   Activa las utilidades de motion.css:
   - Revela elementos [data-anim] al entrar en pantalla (IntersectionObserver).
   - Reparte el delay en cascada a los hijos de [data-stagger].
   - Cuenta números [data-count].
   - Dibuja trazos SVG (.stroke-draw) calculando su longitud real.
   - Botones/tarjetas magnéticas (.magnetic) y tilt 3D (.tilt).
   - Parallax ([data-parallax]) y barra de progreso de lectura (.scroll-progress).

   Respeta prefers-reduced-motion: si está activo, muestra todo y no anima.
   Uso: <script src="motion.js" defer></script>
   ========================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("DOMContentLoaded", function () {

    /* --- 1. Cascada (stagger): asigna --i a los hijos antes de revelar --- */
    document.querySelectorAll("[data-stagger]").forEach(function (group) {
      group.querySelectorAll("[data-anim]").forEach(function (child, i) {
        child.style.setProperty("--i", i);
      });
    });

    /* --- 2. Trazos SVG: medir longitud real para dibujarlos --- */
    document.querySelectorAll(".stroke-draw").forEach(function (svg) {
      svg.querySelectorAll("path,line,circle,rect,polyline,polygon").forEach(function (el) {
        try {
          var len = el.getTotalLength ? el.getTotalLength() : 1000;
          el.style.setProperty("--len", Math.ceil(len));
        } catch (e) { /* elementos sin getTotalLength */ }
      });
    });

    if (reduce) {
      // Mostrar todo en estado final y contar los números al valor objetivo.
      document.querySelectorAll("[data-anim], .stroke-draw").forEach(function (el) {
        el.classList.add("is-visible");
      });
      document.querySelectorAll("[data-count]").forEach(function (el) {
        el.textContent = formatNumber(parseFloat(el.getAttribute("data-count")), el);
      });
      return; // sin observadores ni efectos de cursor
    }

    /* --- 3. Reveal al hacer scroll (una sola vez por elemento) ---
       Para los "mask reveal" observamos el CONTENEDOR .mask-reveal, no el hijo:
       el hijo está desplazado 110% fuera del overflow:hidden del contenedor, así
       que el IntersectionObserver (que respeta el recorte del ancestro) lo vería
       siempre con 0% visible y nunca lo revelaría. */
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.classList.add("is-visible");
        if (el.classList.contains("mask-reveal")) {
          el.querySelectorAll('[data-anim="mask"]').forEach(function (c) {
            c.classList.add("is-visible");
          });
        }
        if (el.hasAttribute("data-count")) animateCount(el);
        io.unobserve(el);
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });

    document.querySelectorAll('[data-anim]:not([data-anim="mask"]), .mask-reveal, .stroke-draw, [data-count]')
      .forEach(function (el) { io.observe(el); });

    /* --- 4. Conteo de números --- */
    function animateCount(el) {
      var target = parseFloat(el.getAttribute("data-count"));
      if (isNaN(target)) return;
      var dur = 2200, start = performance.now();
      function tick(now) {
        var p = Math.min((now - start) / dur, 1);
        // easeInOutCubic: subida suave y visible (se nota el conteo, no "salta")
        var eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        el.textContent = formatNumber(target * eased, el, p < 1);
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = formatNumber(target, el);
      }
      requestAnimationFrame(tick);
    }

    /* --- 5. Botones/tarjetas magnéticas (siguen el cursor con límite) --- */
    document.querySelectorAll(".magnetic").forEach(function (el) {
      var strength = parseFloat(el.getAttribute("data-magnetic")) || 0.3;
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * strength;
        var y = (e.clientY - r.top - r.height / 2) * strength;
        el.style.transform = "translate(" + x + "px," + y + "px)";
      });
      el.addEventListener("mouseleave", function () { el.style.transform = ""; });
    });

    /* --- 6. Tilt 3D sutil al cursor --- */
    document.querySelectorAll(".tilt").forEach(function (el) {
      var max = parseFloat(el.getAttribute("data-tilt")) || 8; // grados
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", (px * max) + "deg");
        el.style.setProperty("--rx", (-py * max) + "deg");
      });
      el.addEventListener("mouseleave", function () {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    });

    /* --- 7. Parallax + barra de progreso (un solo listener de scroll) --- */
    var parallaxEls = document.querySelectorAll("[data-parallax]");
    var progressBar = document.querySelector(".scroll-progress");
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        parallaxEls.forEach(function (el) {
          var speed = parseFloat(el.getAttribute("data-parallax")) || 0.2;
          el.style.setProperty("--py", (y * speed * -1) + "px");
        });
        if (progressBar) {
          var h = document.documentElement.scrollHeight - window.innerHeight;
          progressBar.style.setProperty("--progress", h > 0 ? (y / h) : 0);
        }
        ticking = false;
      });
    }
    if (parallaxEls.length || progressBar) {
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }
  });

  /* --- Utilidad: formatear número respetando sufijo/decimales del dato --- */
  function formatNumber(value, el, inProgress) {
    var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
    var prefix = el.getAttribute("data-prefix") || "";
    var suffix = el.getAttribute("data-suffix") || "";
    var n = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
    return prefix + n + suffix;
  }
})();
