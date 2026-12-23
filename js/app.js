/* ==========================================================================
   CHEN XINGCAN — PURE WORKS EXHIBITION & SILKY FLIP VIEWER
   Editorial Gallery · Magnetic Cursor · Smooth FLIP Expand/Close · Glide Flip
   ========================================================================== */
(function () {
  const DATA = window.PORTFOLIO_DATA;
  if (!DATA) {
    console.error("PORTFOLIO_DATA missing.");
    return;
  }

  const itemById = new Map(DATA.items.map((it) => [it.id, it]));
  const seriesById = new Map(DATA.series.map((s) => [s.seriesId, s]));
  const videoById = new Map(DATA.videos.map((v) => [v.id, v]));

  const state = {
    activeCat: "all",       // "all" | "motion" | "product-3c" | "brand-kv" | "automotive"
    activeSeries: "all",
    viewMode: "series",     // "series" | "masonry"
    expandedSeries: new Set(),

    heroIndex: 0,
    heroTimer: null,

    // Lightbox FLIP & Glide state
    lbOpen: false,
    lbAnimating: false,
    lbList: [],
    lbIndex: 0,
    lbSourceEl: null,
    lbZoom: 1,
    lbPanX: 0,
    lbPanY: 0,
    lbDragging: false,
    lbDragStartX: 0,
    lbDragStartY: 0,

    // Cinema state
    cmOpen: false,
    cmIndex: 0,
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Short clean series titles (minimal editorial voice)
  function cleanSeriesTitle(s) {
    return s.title.split("·")[0].trim();
  }

  // =========================================================================
  // 1. MAGNETIC OPTICAL CURSOR
  // =========================================================================
  function initMagneticCursor() {
    const cursor = $("#gallery-cursor");
    const labelEl = $("#cursor-label");
    if (!cursor || window.matchMedia("(hover: none)").matches) return;

    let cx = -120, cy = -120;
    let tx = -120, ty = -120;
    let active = false;

    window.addEventListener("mousemove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (state.lbOpen || state.cmOpen) {
        active = false;
        cursor.classList.remove("visible");
        return;
      }
      const target = e.target.closest("[data-cursor]");
      if (target) {
        labelEl.textContent = target.dataset.cursor || "展开";
        active = true;
        cursor.classList.add("visible");
      } else {
        active = false;
        cursor.classList.remove("visible");
      }
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      active = false;
      cursor.classList.remove("visible");
    });

    function tick() {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      const scale = active ? 1 : 0.45;
      cursor.style.transform = `translate3d(${cx - 36}px, ${cy - 36}px, 0) scale(${scale})`;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // =========================================================================
  // 2. SCROLL REVEAL OBSERVER
  // =========================================================================
  let revealObserver = null;
  function setupRevealObserver() {
    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "140px 0px 140px 0px", threshold: 0.01 }
    );

    $$(".reveal-item").forEach((el, idx) => {
      el.style.transitionDelay = `${Math.min((idx % 4) * 55, 180)}ms`;
      revealObserver.observe(el);
    });
  }

  // =========================================================================
  // 3. OPENING CINEMATIC STAGE
  // =========================================================================
  function initOpeningStage() {
    const slides = DATA.heroSlides || [];
    const slidesEl = $("#hero-slides");
    const dotsEl = $("#hero-dots");
    const heroCanvas = $("#hero-canvas");

    slidesEl.innerHTML = slides.map((s, i) => `
      <div class="hero-slide ${i === 0 ? "active" : ""}" data-hero-idx="${i}">
        <img src="${s.image}" alt="${s.title}" />
      </div>
    `).join("");

    dotsEl.innerHTML = slides.map((_, i) => `
      <button type="button" class="hero-dot ${i === 0 ? "active" : ""}" data-dot="${i}" aria-label="切换作品 ${i + 1}"></button>
    `).join("");

    function setHero(idx) {
      if (!slides.length) return;
      state.heroIndex = (idx + slides.length) % slides.length;
      const cur = slides[state.heroIndex];
      $$(".hero-slide", slidesEl).forEach((el, i) => el.classList.toggle("active", i === state.heroIndex));
      $$(".hero-dot", dotsEl).forEach((el, i) => el.classList.toggle("active", i === state.heroIndex));
      $("#hero-work-name").textContent = cur.title;
    }

    setHero(0);

    function startTimer() {
      clearInterval(state.heroTimer);
      state.heroTimer = setInterval(() => {
        if (!state.lbOpen && !state.cmOpen) setHero(state.heroIndex + 1);
      }, 5200);
    }
    startTimer();

    dotsEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".hero-dot");
      if (!btn) return;
      e.stopPropagation();
      setHero(Number(btn.dataset.dot));
      startTimer();
    });

    heroCanvas.addEventListener("click", (e) => {
      if (e.target.closest(".hero-progress-dots")) return;
      const ids = slides.map((s) => s.id);
      const activeImg = $(".hero-slide.active img", slidesEl);
      openLightbox(ids, state.heroIndex, activeImg);
    });
  }

  // =========================================================================
  // 4. DYNAMIC MOTION FILMS CHAPTER (4 VIDEOS)
  // =========================================================================
  function renderMotionChapter() {
    const grid = $("#cinema-grid");
    $("#motion-count").textContent = String(DATA.videos.length).padStart(2, "0");

    grid.innerHTML = DATA.videos.map((v, idx) => `
      <article class="motion-card reveal-item" data-vid-idx="${idx}" data-cursor="播放" tabindex="0" role="button" aria-label="播放：${v.title}">
        <div class="motion-frame">
          <img class="motion-poster" src="${v.poster}" alt="${v.title}" loading="lazy" />
          <video class="motion-preview" muted loop playsinline preload="none" data-src="${v.preview}"></video>
          <div class="motion-veil">
            <span class="motion-play-cue" aria-hidden="true">
              <svg viewBox="0 0 20 20"><polygon points="6,4 16,10 6,16"/></svg>
            </span>
          </div>
        </div>
        <div class="motion-meta">
          <h3>${v.title.split("·")[0].trim()}</h3>
          <span class="motion-duration">${v.durationText}</span>
        </div>
      </article>
    `).join("");

    $$(".motion-card", grid).forEach((card) => {
      const idx = Number(card.dataset.vidIdx);
      const preview = $(".motion-preview", card);

      function startPrev() {
        if (!preview.getAttribute("src")) preview.src = preview.dataset.src;
        card.classList.add("previewing");
        preview.play().catch(() => {});
      }
      function stopPrev() {
        card.classList.remove("previewing");
        preview.pause();
      }

      card.addEventListener("mouseenter", startPrev);
      card.addEventListener("mouseleave", stopPrev);
      card.addEventListener("click", () => {
        stopPrev();
        openCinemaModal(idx);
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCinemaModal(idx);
        }
      });
    });
  }

  // =========================================================================
  // 5. STILLS GALLERY (CURATED SERIES CHAPTERS & SEAMLESS MASONRY)
  // =========================================================================
  function syncSubfilterRail() {
    const bar = $("#series-chip-bar");
    const railWrap = $("#subfilter-rail-wrap");
    const track = $("#subfilter-rail-track");
    const thumb = $("#subfilter-rail-thumb");
    const prevBtn = $("#subfilter-prev");
    const nextBtn = $("#subfilter-next");
    if (!bar || !railWrap || !track || !thumb) return;

    const maxScroll = bar.scrollWidth - bar.clientWidth;
    const hasOverflow = maxScroll > 4;
    railWrap.classList.toggle("hidden", !hasOverflow);
    if (prevBtn) prevBtn.classList.toggle("hidden", !hasOverflow);
    if (nextBtn) nextBtn.classList.toggle("hidden", !hasOverflow);
    bar.classList.remove("fade-left", "fade-right", "fade-both");
    if (!hasOverflow) return;

    const canLeft = bar.scrollLeft > 4;
    const canRight = bar.scrollLeft < maxScroll - 4;
    if (canLeft && canRight) bar.classList.add("fade-both");
    else if (canRight) bar.classList.add("fade-right");
    else if (canLeft) bar.classList.add("fade-left");

    const ratio = bar.clientWidth / Math.max(1, bar.scrollWidth);
    const trackW = track.clientWidth;
    const thumbW = Math.max(48, Math.round(trackW * ratio));
    const progress = Math.min(1, Math.max(0, bar.scrollLeft / maxScroll));
    const leftPx = Math.round(progress * (trackW - thumbW));

    thumb.style.width = `${thumbW}px`;
    thumb.style.transform = `translate3d(${leftPx}px, 0, 0)`;
    track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));

    if (prevBtn) prevBtn.disabled = !canLeft;
    if (nextBtn) nextBtn.disabled = !canRight;
  }

  function initSubfilterRail() {
    const bar = $("#series-chip-bar");
    const track = $("#subfilter-rail-track");
    const thumb = $("#subfilter-rail-thumb");
    const prevBtn = $("#subfilter-prev");
    const nextBtn = $("#subfilter-next");
    if (!bar || !track || !thumb) return;

    bar.addEventListener("scroll", syncSubfilterRail, { passive: true });
    window.addEventListener("resize", syncSubfilterRail);

    // Wheel inside subfilter bar scrolls horizontally smoothly
    bar.addEventListener("wheel", (e) => {
      if (bar.scrollWidth <= bar.clientWidth + 4) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        bar.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    // Left / right buttons
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        bar.scrollBy({ left: -320, behavior: "smooth" });
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        bar.scrollBy({ left: 320, behavior: "smooth" });
      });
    }

    // Drag the slider thumb OR click/drag anywhere along the rail track
    let railDragging = false;
    let dragStartX = 0;
    let dragStartScroll = 0;

    function scrollToClientX(clientX) {
      const rect = track.getBoundingClientRect();
      const thumbW = thumb.offsetWidth || 60;
      const usable = Math.max(1, rect.width - thumbW);
      const frac = Math.min(1, Math.max(0, (clientX - rect.left - thumbW / 2) / usable));
      bar.scrollLeft = frac * (bar.scrollWidth - bar.clientWidth);
    }

    // Drag directly on the chip strip itself for effortless horizontal swiping
    let barDrag = false;
    let barMoved = false;
    let barStartX = 0;
    let barStartLeft = 0;
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || bar.scrollWidth <= bar.clientWidth + 4) return;
      barDrag = true;
      barMoved = false;
      barStartX = e.clientX;
      barStartLeft = bar.scrollLeft;
    });
    window.addEventListener("pointermove", (e) => {
      if (!barDrag) return;
      const dx = e.clientX - barStartX;
      if (Math.abs(dx) > 5) {
        barMoved = true;
        bar.classList.add("dragging");
      }
      if (barMoved) bar.scrollLeft = barStartLeft - dx;
    });
    window.addEventListener("pointerup", () => {
      if (!barDrag) return;
      barDrag = false;
      setTimeout(() => bar.classList.remove("dragging"), 0);
    });
    bar.addEventListener("click", (e) => {
      if (barMoved) {
        e.stopPropagation();
        e.preventDefault();
        barMoved = false;
      }
    }, true);

    thumb.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      railDragging = true;
      dragStartX = e.clientX;
      dragStartScroll = bar.scrollLeft;
      thumb.classList.add("dragging");
      track.classList.add("active-drag");
      thumb.setPointerCapture(e.pointerId);
    });

    thumb.addEventListener("pointermove", (e) => {
      if (!railDragging) return;
      const trackW = track.clientWidth;
      const thumbW = thumb.offsetWidth || 60;
      const usable = Math.max(1, trackW - thumbW);
      const maxScroll = Math.max(1, bar.scrollWidth - bar.clientWidth);
      const dx = e.clientX - dragStartX;
      bar.scrollLeft = dragStartScroll + (dx / usable) * maxScroll;
    });

    const endRailDrag = () => {
      if (!railDragging) return;
      railDragging = false;
      thumb.classList.remove("dragging");
      track.classList.remove("active-drag");
    };
    thumb.addEventListener("pointerup", endRailDrag);
    thumb.addEventListener("pointercancel", endRailDrag);

    track.addEventListener("pointerdown", (e) => {
      if (e.target === thumb) return;
      scrollToClientX(e.clientX);
      railDragging = true;
      dragStartX = e.clientX;
      dragStartScroll = bar.scrollLeft;
      thumb.classList.add("dragging");
      track.classList.add("active-drag");
      track.setPointerCapture(e.pointerId);
    });
    track.addEventListener("pointermove", (e) => {
      if (!railDragging) return;
      scrollToClientX(e.clientX);
    });
    track.addEventListener("pointerup", endRailDrag);
    track.addEventListener("pointercancel", endRailDrag);

    // Keyboard support on slider
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") bar.scrollBy({ left: 180, behavior: "smooth" });
      else if (e.key === "ArrowLeft") bar.scrollBy({ left: -180, behavior: "smooth" });
    });
  }

  function renderSeriesChips() {
    const shell = $("#subfilter-shell");
    const bar = $("#series-chip-bar");
    if (state.activeCat === "motion") {
      bar.innerHTML = "";
      if (shell) shell.classList.add("empty");
      return;
    }

    const matching = DATA.series.filter(
      (s) => state.activeCat === "all" || s.category === state.activeCat
    );
    if (matching.length <= 1) {
      bar.innerHTML = "";
      if (shell) shell.classList.add("empty");
      return;
    }

    if (shell) shell.classList.remove("empty");
    bar.innerHTML = [
      `<button type="button" class="series-chip ${state.activeSeries === "all" ? "active" : ""}" data-series="all">全部专题</button>`,
      ...matching.map((s) => `
        <button type="button" class="series-chip ${state.activeSeries === s.seriesId ? "active" : ""}" data-series="${s.seriesId}">
          ${cleanSeriesTitle(s)}
        </button>
      `),
    ].join("");
    requestAnimationFrame(syncSubfilterRail);
  }

  function artCardHtml(it, extraClass = "", eager = false) {
    return `
      <figure class="art-card reveal-item ${extraClass}" data-item-id="${it.id}" data-cursor="展开" tabindex="0" role="button" aria-label="${it.title}">
        <img class="art-card-img" src="${it.thumb}" alt="${it.title}" ${eager ? "" : 'loading="lazy"'} decoding="async" />
        <figcaption class="art-caption"><span>${it.title}</span></figcaption>
      </figure>
    `;
  }

  function buildBrandBentoCards(items) {
    const order = [
      { match: "活动主视觉_KV", cls: "span-8" },
      { match: "BIWIN_X570PRO_爆炸拆解展示", cls: "span-4" },
      { match: "产品包装_3D样机", cls: "span-4" },
      { match: "BIWIN_活动KV多端延展", cls: "span-6" },
      { match: "展会空间_CES展台", cls: "span-6" },
      { match: "BIWIN_CES展馆多视角展示板", cls: "span-6" },
      { match: "BIWIN_3D_AIGC工作流拆解", cls: "span-6" },
    ];
    const ordered = [];
    order.forEach((cfg) => {
      const found = items.find((it) => it.filename.includes(cfg.match));
      if (found) ordered.push({ item: found, cls: cfg.cls });
    });
    // Fallback if any extra unmapped
    items.forEach((it) => {
      if (!ordered.some((o) => o.item.id === it.id)) {
        ordered.push({ item: it, cls: "span-6" });
      }
    });
    return ordered;
  }

  function renderAllSections() {
    const motionChapter = $("#motion-chapter");
    const stillsStage = $("#gallery-stage");

    // Toggle motion chapter visibility
    const showMotion = (state.activeCat === "all" && state.activeSeries === "all") || state.activeCat === "motion";
    motionChapter.classList.toggle("hidden", !showMotion);

    renderSeriesChips();

    if (state.activeCat === "motion") {
      stillsStage.innerHTML = "";
      setupRevealObserver();
      return;
    }

    const filteredSeries = DATA.series.filter((s) => {
      if (state.activeCat !== "all" && s.category !== state.activeCat) return false;
      if (state.activeSeries !== "all" && s.seriesId !== state.activeSeries) return false;
      return true;
    });

    if (state.viewMode === "masonry") {
      const items = filteredSeries.flatMap((s) => s.items.map((id) => itemById.get(id)).filter(Boolean));
      const ids = items.map((i) => i.id);
      stillsStage.innerHTML = `
        <div class="masonry-shell acrylic-panel flow-border">
          <div class="masonry-wall">
            ${items.map((it, idx) => `<div class="masonry-item">${artCardHtml(it, "", idx < 8)}</div>`).join("")}
          </div>
        </div>
      `;

      $$(".art-card", stillsStage).forEach((card, idx) => {
        const trigger = () => openLightbox(ids, idx, $(".art-card-img", card));
        card.addEventListener("click", trigger);
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); trigger(); }
        });
      });
      setupRevealObserver();
      return;
    }

    // SERIES EXHIBITION MODE
    stillsStage.innerHTML = `
      <div class="series-stack">
        ${filteredSeries.map((s, sIdx) => {
          const items = s.items.map((id) => itemById.get(id)).filter(Boolean);
          const isBrandKv = s.seriesId === "brand-biwin-kv";

          if (isBrandKv) {
            const bento = buildBrandBentoCards(items);
            return `
              <section class="series-chapter acrylic-panel flow-border" data-series-id="${s.seriesId}">
                <div class="chapter-header">
                  <div class="chapter-title-wrap">
                    <h2 class="chapter-title">${cleanSeriesTitle(s)}</h2>
                    <span class="chapter-en">${s.titleEn}</span>
                  </div>
                  <span class="chapter-count">${String(items.length).padStart(2, "0")}</span>
                </div>
                <div class="series-grid bento-brand">
                  ${bento.map(({ item, cls }) => artCardHtml(item, cls, sIdx < 2)).join("")}
                </div>
              </section>
            `;
          }

          const avgAspect = items.reduce((a, b) => a + b.aspect, 0) / Math.max(1, items.length);
          const isPortrait = avgAspect < 0.92;
          const isAuto = s.category === "automotive";
          const ratioCls = isPortrait ? "ratio-portrait" : "ratio-wide";
          const limit = isAuto ? 3 : (isPortrait ? 4 : 6);
          const isExpanded = state.expandedSeries.has(s.seriesId) || state.activeSeries !== "all" || items.length <= limit;
          const visible = isExpanded ? items : items.slice(0, limit);
          const rest = items.length - visible.length;
          const colsCls = (visible.length === 2 || (!isPortrait && visible.length === 4)) ? "cols-2" : (isPortrait && visible.length >= 4 ? "cols-4" : "");

          return `
            <section class="series-chapter acrylic-panel flow-border" data-series-id="${s.seriesId}">
              <div class="chapter-header">
                <div class="chapter-title-wrap">
                  <h2 class="chapter-title">${cleanSeriesTitle(s)}</h2>
                  <span class="chapter-en">${s.titleEn}</span>
                </div>
                <span class="chapter-count">${String(items.length).padStart(2, "0")}</span>
              </div>
              <div class="series-grid ${colsCls}">
                ${visible.map((it) => artCardHtml(it, ratioCls, sIdx < 2)).join("")}
              </div>
              ${rest > 0 ? `
                <div class="series-more-row">
                  <button type="button" class="series-more-btn" data-expand="${s.seriesId}">
                    <span>展开全部</span>
                    <span class="more-count">${items.length} 张</span>
                    <svg class="more-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8l5 5 5-5"/></svg>
                  </button>
                </div>
              ` : (items.length > limit && state.activeSeries === "all" ? `
                <div class="series-more-row">
                  <button type="button" class="series-more-btn is-collapse" data-collapse="${s.seriesId}">
                    <span>收起系列</span>
                    <svg class="more-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 12l5-5 5 5"/></svg>
                  </button>
                </div>
              ` : "")}
            </section>
          `;
        }).join("")}
      </div>
    `;

    // Bind clicks per series chapter -> FLIP opens Lightbox scoped to the entire chapter!
    $$(".series-chapter", stillsStage).forEach((sec) => {
      const sid = sec.dataset.seriesId;
      const series = seriesById.get(sid);
      if (!series) return;

      // For brand bento, keep visual bento order in lightbox too
      const seriesItems = series.items.map((id) => itemById.get(id)).filter(Boolean);
      const idList = sid === "brand-biwin-kv"
        ? buildBrandBentoCards(seriesItems).map((o) => o.item.id)
        : series.items;

      $$(".art-card", sec).forEach((card) => {
        const id = card.dataset.itemId;
        const idx = idList.indexOf(id);
        const trigger = () => openLightbox(idList, Math.max(0, idx), $(".art-card-img", card));
        card.addEventListener("click", trigger);
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); trigger(); }
        });
      });

      const expBtn = $("[data-expand]", sec);
      if (expBtn) {
        expBtn.addEventListener("click", () => {
          state.expandedSeries.add(sid);
          renderAllSections();
        });
      }
      const colBtn = $("[data-collapse]", sec);
      if (colBtn) {
        colBtn.addEventListener("click", () => {
          state.expandedSeries.delete(sid);
          renderAllSections();
        });
      }
    });

    setupRevealObserver();
  }

  // =========================================================================
  // 6. SILKY FLIP-EXPANDING & GLIDE-FLIPPING FULLSCREEN LIGHTBOX
  // =========================================================================
  const lbEl = $("#lightbox");
  const lbImg = $("#lb-img");
  const lbViewport = $("#lb-img-viewport");
  const lbFilmstrip = $("#lb-filmstrip");
  const flipLayer = $("#flip-layer");

  function computeFittedRect(aspectRatio) {
    const padX = window.innerWidth <= 820 ? 28 : 152;
    const padTop = 76;
    const padBottom = 88;
    const availW = Math.max(200, window.innerWidth - padX);
    const availH = Math.max(200, window.innerHeight - padTop - padBottom);
    let targetW = availW;
    let targetH = targetW / aspectRatio;
    if (targetH > availH) {
      targetH = availH;
      targetW = targetH * aspectRatio;
    }
    const left = (window.innerWidth - targetW) / 2;
    const top = padTop + (availH - targetH) / 2;
    return { left, top, width: targetW, height: targetH };
  }

  function resetZoom() {
    state.lbZoom = 1;
    state.lbPanX = 0;
    state.lbPanY = 0;
    applyZoomTransform();
  }

  function applyZoomTransform() {
    lbImg.style.transform = `translate3d(${state.lbPanX}px, ${state.lbPanY}px, 0) scale(${state.lbZoom})`;
    lbViewport.classList.toggle("zoomed", state.lbZoom > 1.02);
    $("#lb-zoom-btn").textContent = `${Math.round(state.lbZoom * 100)}%`;
  }

  function syncLightboxMeta(it) {
    $("#lb-series").textContent = it.seriesTitle.split("·")[0].trim();
    $("#lb-title").textContent = it.title;
    $("#lb-counter").textContent = `${String(state.lbIndex + 1).padStart(2, "0")} / ${String(state.lbList.length).padStart(2, "0")}`;

    $$(".film-thumb", lbFilmstrip).forEach((th, i) => {
      const act = i === state.lbIndex;
      th.classList.toggle("active", act);
      if (act) th.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    });

    // Preload neighbors for instant gliding
    [-1, 1].forEach((offset) => {
      const adj = itemById.get(state.lbList[(state.lbIndex + offset + state.lbList.length) % state.lbList.length]);
      if (adj) {
        const pre = new Image();
        pre.src = adj.full;
      }
    });
  }

  function openLightbox(idList, startIndex = 0, sourceImgEl = null) {
    if (!idList || !idList.length || state.lbAnimating) return;
    state.lbList = idList;
    state.lbIndex = Math.max(0, Math.min(startIndex, idList.length - 1));
    state.lbSourceEl = sourceImgEl;
    state.lbOpen = true;

    const it = itemById.get(idList[state.lbIndex]);
    if (!it) return;

    // Build filmstrip
    lbFilmstrip.innerHTML = idList.map((id, i) => {
      const item = itemById.get(id);
      return `<button type="button" class="film-thumb ${i === state.lbIndex ? "active" : ""}" data-fi="${i}" title="${item ? item.title : ""}"><img src="${item ? item.thumb : ""}" alt="" /></button>`;
    }).join("");
    lbFilmstrip.classList.toggle("overflowing", idList.length > 10);

    resetZoom();
    syncLightboxMeta(it);

    // Hide magnetic cursor
    const cursor = $("#gallery-cursor");
    if (cursor) cursor.classList.remove("visible");

    document.body.classList.add("modal-open");
    lbEl.setAttribute("aria-hidden", "false");

    // Pre-assign high-res image to real lightbox img
    lbImg.src = it.full;
    lbImg.alt = it.title;

    // SILKY FLIP EXPAND ANIMATION
    const rect = sourceImgEl ? sourceImgEl.getBoundingClientRect() : null;
    const canFlip = rect && rect.width > 20 && rect.height > 20 && rect.bottom > 0 && rect.top < window.innerHeight;

    if (canFlip) {
      state.lbAnimating = true;
      const target = computeFittedRect(it.aspect || 1.5);

      const clone = document.createElement("img");
      clone.className = "flip-clone";
      clone.src = sourceImgEl.currentSrc || it.thumb;
      clone.style.left = `${rect.left}px`;
      clone.style.top = `${rect.top}px`;
      clone.style.width = `${rect.width}px`;
      clone.style.height = `${rect.height}px`;
      clone.style.borderRadius = "6px";
      flipLayer.innerHTML = "";
      flipLayer.appendChild(clone);

      // Start fading backdrop in immediately
      lbEl.classList.add("open");

      // Trigger smooth spring FLIP on next frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          clone.style.transition = "all 0.56s cubic-bezier(0.19, 1, 0.22, 1)";
          clone.style.left = `${target.left}px`;
          clone.style.top = `${target.top}px`;
          clone.style.width = `${target.width}px`;
          clone.style.height = `${target.height}px`;
          clone.style.borderRadius = "4px";
        });
      });

      const finishOpen = () => {
        lbEl.classList.add("ready");
        setTimeout(() => {
          flipLayer.innerHTML = "";
          state.lbAnimating = false;
        }, 90);
      };
      setTimeout(finishOpen, 520);
    } else {
      lbEl.classList.add("open", "ready");
    }
  }

  function closeLightbox() {
    if (!state.lbOpen || state.lbAnimating) return;
    state.lbOpen = false;

    const currentId = state.lbList[state.lbIndex];
    const currentItem = itemById.get(currentId);
    const matchingCardImg = document.querySelector(`.art-card[data-item-id="${currentId}"] .art-card-img`);
    const destRect = matchingCardImg ? matchingCardImg.getBoundingClientRect() : null;
    const curRect = lbImg.getBoundingClientRect();

    const canFlipBack =
      destRect &&
      destRect.width > 20 &&
      destRect.top > -80 &&
      destRect.bottom < window.innerHeight + 80 &&
      curRect.width > 20 &&
      state.lbZoom <= 1.05;

    if (canFlipBack && currentItem) {
      state.lbAnimating = true;
      const clone = document.createElement("img");
      clone.className = "flip-clone";
      clone.src = lbImg.currentSrc || currentItem.thumb;
      clone.style.left = `${curRect.left}px`;
      clone.style.top = `${curRect.top}px`;
      clone.style.width = `${curRect.width}px`;
      clone.style.height = `${curRect.height}px`;
      clone.style.borderRadius = "4px";
      flipLayer.innerHTML = "";
      flipLayer.appendChild(clone);

      lbEl.classList.remove("ready");
      lbEl.classList.remove("open");

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          clone.style.transition = "all 0.48s cubic-bezier(0.19, 1, 0.22, 1)";
          clone.style.left = `${destRect.left}px`;
          clone.style.top = `${destRect.top}px`;
          clone.style.width = `${destRect.width}px`;
          clone.style.height = `${destRect.height}px`;
          clone.style.borderRadius = "6px";
          clone.style.opacity = "0.85";
        });
      });

      setTimeout(() => {
        flipLayer.innerHTML = "";
        lbEl.setAttribute("aria-hidden", "true");
        if (!state.cmOpen) document.body.classList.remove("modal-open");
        state.lbAnimating = false;
      }, 490);
    } else {
      lbEl.classList.remove("ready", "open");
      lbEl.setAttribute("aria-hidden", "true");
      if (!state.cmOpen) document.body.classList.remove("modal-open");
    }
  }

  // Silky directional glide when flipping left/right!
  let glideLock = false;
  function stepLightbox(delta, targetIdx = null) {
    if (!state.lbList.length || glideLock) return;
    const nextIndex = targetIdx !== null
      ? targetIdx
      : (state.lbIndex + delta + state.lbList.length) % state.lbList.length;
    if (nextIndex === state.lbIndex) return;

    const dir = targetIdx !== null ? (targetIdx > state.lbIndex ? 1 : -1) : (delta > 0 ? 1 : -1);
    const nextItem = itemById.get(state.lbList[nextIndex]);
    if (!nextItem) return;

    glideLock = true;
    resetZoom();

    lbImg.classList.add(dir > 0 ? "glide-out-left" : "glide-out-right");

    setTimeout(() => {
      state.lbIndex = nextIndex;
      syncLightboxMeta(nextItem);

      lbImg.classList.remove("glide-out-left", "glide-out-right");
      lbImg.classList.add(dir > 0 ? "glide-enter-from-right" : "glide-enter-from-left");
      lbImg.src = nextItem.full;
      lbImg.alt = nextItem.title;

      // Force reflow then glide softly to center
      void lbImg.offsetWidth;
      requestAnimationFrame(() => {
        lbImg.classList.remove("glide-enter-from-right", "glide-enter-from-left");
        glideLock = false;
      });
    }, 185);
  }

  function initLightboxEvents() {
    $("#lb-close").addEventListener("click", closeLightbox);
    $("#lightbox-backdrop").addEventListener("click", closeLightbox);
    $("#lb-prev").addEventListener("click", () => stepLightbox(-1));
    $("#lb-next").addEventListener("click", () => stepLightbox(1));

    lbFilmstrip.addEventListener("click", (e) => {
      const btn = e.target.closest(".film-thumb");
      if (!btn) return;
      stepLightbox(0, Number(btn.dataset.fi));
    });

    $("#lb-zoom-btn").addEventListener("click", () => {
      if (state.lbZoom > 1.05) resetZoom();
      else {
        state.lbZoom = 2.2;
        applyZoomTransform();
      }
    });

    // Drag to pan when zoomed, OR horizontal swipe when 100%
    let pointerDown = false;
    let startX = 0, startY = 0;
    let moved = false;

    lbViewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      pointerDown = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      if (state.lbZoom > 1.02) {
        state.lbDragging = true;
        state.lbDragStartX = e.clientX - state.lbPanX;
        state.lbDragStartY = e.clientY - state.lbPanY;
        lbViewport.classList.add("dragging");
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (!pointerDown) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 6) moved = true;
      if (state.lbDragging) {
        state.lbPanX = e.clientX - state.lbDragStartX;
        state.lbPanY = e.clientY - state.lbDragStartY;
        applyZoomTransform();
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (!pointerDown) return;
      pointerDown = false;
      if (state.lbDragging) {
        state.lbDragging = false;
        lbViewport.classList.remove("dragging");
        return;
      }
      // Horizontal drag swipe to flip when at 100%
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 54 && state.lbZoom <= 1.02) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    });

    // Touch swipe for mobile/tablet
    let touchStartX = 0;
    lbViewport.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    lbViewport.addEventListener("touchend", (e) => {
      if (state.lbZoom > 1.05 || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 45) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });

    // Click image toggles 100% <-> 220% zoom; clicking dark margin closes
    lbViewport.addEventListener("click", (e) => {
      if (moved) { moved = false; return; }
      if (e.target === lbViewport) {
        closeLightbox();
        return;
      }
      if (e.target === lbImg) {
        if (state.lbZoom > 1.05) resetZoom();
        else {
          state.lbZoom = 2.2;
          applyZoomTransform();
        }
      }
    });

    // Mouse wheel: horizontal trackpad flips, vertical wheel zooms gently
    let wheelFlipCool = 0;
    lbViewport.addEventListener("wheel", (e) => {
      if (!state.lbOpen) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 22 && state.lbZoom <= 1.02) {
        const now = Date.now();
        if (now - wheelFlipCool > 360) {
          wheelFlipCool = now;
          stepLightbox(e.deltaX > 0 ? 1 : -1);
        }
        return;
      }
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      state.lbZoom = Math.min(3.4, Math.max(1, state.lbZoom + delta));
      if (state.lbZoom <= 1.02) {
        state.lbPanX = 0;
        state.lbPanY = 0;
      }
      applyZoomTransform();
    }, { passive: false });
  }

  // =========================================================================
  // 7. CINEMA VIDEO THEATER (SILKY EXPAND & 4-FILM FLIP)
  // =========================================================================
  const cmEl = $("#cinema-modal");
  const cmVideo = $("#cm-video");
  const cmSoundBtn = $("#cm-sound-btn");
  const cmSoundLabel = $("#cm-sound-label");

  function syncSoundUI() {
    if (!cmSoundBtn || !cmSoundLabel) return;
    const muted = cmVideo.muted || cmVideo.volume === 0;
    cmSoundBtn.classList.toggle("is-muted", muted);
    cmSoundLabel.textContent = muted ? "已静音" : "声音已开";
  }

  function loadCinemaAt(idx) {
    const total = DATA.videos.length;
    if (!total) return;
    state.cmIndex = (idx + total) % total;
    const v = DATA.videos[state.cmIndex];

    $("#cm-cat").textContent = v.categoryLabel;
    $("#cm-title").textContent = v.title.split("·")[0].trim();
    $("#cm-counter").textContent = `${String(state.cmIndex + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

    cmVideo.pause();
    cmVideo.defaultMuted = false;
    cmVideo.muted = false;
    cmVideo.volume = 1;
    cmVideo.poster = v.poster;
    cmVideo.src = v.src;
    cmVideo.load();
    syncSoundUI();

    const playPromise = cmVideo.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Fallback if browser blocks unmuted autoplay: start muted so user sees video + clear unmute toggle
        cmVideo.muted = true;
        syncSoundUI();
        cmVideo.play().catch(() => {});
      });
    }

    $$(".cm-pill").forEach((b, i) => b.classList.toggle("active", i === state.cmIndex));
  }

  function openCinemaModal(index = 0) {
    state.cmOpen = true;
    const cursor = $("#gallery-cursor");
    if (cursor) cursor.classList.remove("visible");

    const switcher = $("#cm-switcher");
    switcher.innerHTML = DATA.videos.map((v, i) => `
      <button type="button" class="cm-pill ${i === index ? "active" : ""}" data-ci="${i}">
        <img src="${v.poster}" alt="${v.title}" />
        <span>${v.title.split("·")[0].trim()}</span>
      </button>
    `).join("");

    $$(".cm-pill", switcher).forEach((btn) => {
      btn.addEventListener("click", () => loadCinemaAt(Number(btn.dataset.ci)));
    });

    cmEl.classList.add("open");
    cmEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    loadCinemaAt(index);
  }

  function closeCinemaModal() {
    state.cmOpen = false;
    cmVideo.pause();
    cmEl.classList.remove("open");
    cmEl.setAttribute("aria-hidden", "true");
    if (!state.lbOpen) document.body.classList.remove("modal-open");
  }

  function initCinemaEvents() {
    $("#cm-close").addEventListener("click", closeCinemaModal);
    $("#cinema-modal-backdrop").addEventListener("click", closeCinemaModal);
    $("#cm-prev").addEventListener("click", () => loadCinemaAt(state.cmIndex - 1));
    $("#cm-next").addEventListener("click", () => loadCinemaAt(state.cmIndex + 1));

    if (cmSoundBtn) {
      cmSoundBtn.addEventListener("click", () => {
        if (cmVideo.muted || cmVideo.volume === 0) {
          cmVideo.muted = false;
          cmVideo.volume = 1;
          cmVideo.play().catch(() => {});
        } else {
          cmVideo.muted = true;
        }
        syncSoundUI();
      });
    }
    cmVideo.addEventListener("volumechange", syncSoundUI);
  }

  // =========================================================================
  // 8. NAVIGATION, FILTERS & KEYBOARD CONTROLS
  // =========================================================================
  function setCategory(cat) {
    state.activeCat = cat;
    state.activeSeries = "all";
    $$(".filter-link").forEach((b) => b.classList.toggle("active", b.dataset.cat === cat));
    $$(".mobile-cat-btn").forEach((b) => b.classList.toggle("active", b.dataset.cat === cat));
    renderAllSections();
    if (cat !== "all") {
      $("#works").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function initControls() {
    $("#cat-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-link");
      if (!btn) return;
      setCategory(btn.dataset.cat);
    });

    $("#series-chip-bar").addEventListener("click", (e) => {
      const chip = e.target.closest(".series-chip");
      if (!chip) return;
      state.activeSeries = chip.dataset.series;
      renderAllSections();
    });

    // Mobile drawer
    const drawer = $("#mobile-drawer");
    $("#mobile-menu-btn").addEventListener("click", () => {
      const open = drawer.classList.toggle("open");
      drawer.setAttribute("aria-hidden", String(!open));
    });
    $$(".mobile-cat-btn", drawer).forEach((btn) => {
      btn.addEventListener("click", () => {
        drawer.classList.remove("open");
        drawer.setAttribute("aria-hidden", "true");
        setCategory(btn.dataset.cat);
      });
    });

    $("#back-to-top").addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Header glass on scroll + Microsoft Fluent Reveal pointer sheen on acrylic panels
    const header = $("#site-header");
    window.addEventListener("scroll", () => {
      header.classList.toggle("scrolled", window.scrollY > 24);
    }, { passive: true });

    document.addEventListener("mousemove", (e) => {
      const panel = e.target.closest && e.target.closest(".acrylic-panel");
      if (!panel) return;
      const r = panel.getBoundingClientRect();
      panel.style.setProperty("--mx", `${e.clientX - r.left}px`);
      panel.style.setProperty("--my", `${e.clientY - r.top}px`);
    }, { passive: true });

    // Keyboard controls
    window.addEventListener("keydown", (e) => {
      if (state.lbOpen) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") stepLightbox(-1);
        else if (e.key === "ArrowRight") stepLightbox(1);
        else if (e.key === "z" || e.key === "Z") {
          if (state.lbZoom > 1.05) resetZoom();
          else { state.lbZoom = 2.2; applyZoomTransform(); }
        }
      } else if (state.cmOpen) {
        if (e.key === "Escape") closeCinemaModal();
        else if (e.key === "ArrowLeft") loadCinemaAt(state.cmIndex - 1);
        else if (e.key === "ArrowRight") loadCinemaAt(state.cmIndex + 1);
      }
    });
  }

  // =========================================================================
  // BOOT
  // =========================================================================
  initMagneticCursor();
  initOpeningStage();
  renderMotionChapter();
  initLightboxEvents();
  initCinemaEvents();
  initSubfilterRail();
  initControls();
  renderAllSections();
})();
