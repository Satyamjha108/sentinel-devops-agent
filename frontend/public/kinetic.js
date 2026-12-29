/**
 * Satyam Suite Canonical Kinetic Print Press & Quick-Peek Side Drawer Module
 * Zero external dependencies, zero innerHTML, zero eval, zero inline handlers.
 * Strictly respects CSP script-src 'self', prefers-reduced-motion, and fine-pointer gating.
 */
(function () {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  function getNavAnchors() {
    const links = Array.from(document.querySelectorAll("header nav a[href^='#'], header .primary-nav a[href^='#']"));
    const unique = [];
    const seen = new Set();
    links.forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (href.length < 2 || href === "#top" || href === "#main" || href === "#main-content") return;
      const target = document.getElementById(href.slice(1));
      if (!target || seen.has(href)) return;
      seen.add(href);
      unique.push({
        anchor: a,
        href,
        id: href.slice(1),
        label: a.textContent.trim(),
        target,
      });
    });
    return unique;
  }

  function extractSectionSnapshot(item) {
    const sec = item.target;
    const sectionRoot = sec.closest("section") || sec;
    const idxNode = sectionRoot.querySelector(".section-index, .eyebrow, .kicker, .hero-kicker");
    const headingNode =
      sectionRoot.querySelector(".section-title, h2, h1") || (sec.tagName.match(/^H[1-3]$/) ? sec : null);
    const leadNode = sectionRoot.querySelector(".section-lead, .lead, .hero-lead, p");
    const heroImg = sectionRoot.querySelector("img");

    const entries = [];

    // 1. Rich Doors snapshot (satyamkumar.me)
    const doors = sectionRoot.querySelectorAll(".door-bay");
    if (doors.length > 0) {
      doors.forEach((bay, i) => {
        const title = bay.querySelector(".door-interior-title, .door-label")?.textContent?.trim() || "";
        const desc = bay.querySelector(".door-interior-desc")?.textContent?.trim() || "";
        const img = bay.querySelector("img")?.getAttribute("src") || "";
        const links = Array.from(bay.querySelectorAll(".door-links a")).map((a) => ({
          label: a.querySelector("span")?.textContent?.trim() || a.textContent.trim(),
          href: a.getAttribute("href") || "#",
        }));
        if (title) entries.push({ idx: `0${i + 1}`, title, desc, img, links, meta: [`${links.length} plates`] });
      });
    }

    // 2. Timeline chapters snapshot
    if (entries.length === 0) {
      const timelineItems = sectionRoot.querySelectorAll(".timeline-entry");
      if (timelineItems.length > 0) {
        timelineItems.forEach((entry) => {
          const yr = entry.querySelector(".timeline-year-num")?.textContent?.trim() || "";
          const phase = entry.querySelector(".timeline-year-phase")?.textContent?.trim() || "";
          const title = entry.querySelector("h3")?.textContent?.trim() || "";
          const desc = entry.querySelector("p")?.textContent?.trim() || "";
          entries.push({
            idx: yr,
            title,
            desc,
            meta: phase ? [phase] : [],
            jump: entry.id ? `#${entry.id}` : "",
          });
        });
      }
    }

    // 3. Case-study plates snapshot
    if (entries.length === 0) {
      const plates = sectionRoot.querySelectorAll(".plate-row");
      if (plates.length > 0) {
        plates.forEach((plate, i) => {
          const title = plate.querySelector("h3")?.textContent?.trim() || "";
          const desc = plate.querySelector(".plate-copy p")?.textContent?.trim() || "";
          const img = plate.querySelector("img")?.getAttribute("src") || "";
          const meta = Array.from(plate.querySelectorAll(".plate-meta span")).map((s) => s.textContent.trim());
          const links = Array.from(plate.querySelectorAll(".plate-actions a")).map((a) => ({
            label: a.textContent.trim(),
            href: a.getAttribute("href") || "#",
            external: a.getAttribute("target") === "_blank",
          }));
          const fact = plate.querySelector(".plate-facts dd")?.textContent?.trim() || "";
          if (title) entries.push({ idx: `0${i + 1}`, title, desc, img, meta, links, fact });
        });
      }
    }

    // 4. Archive rows snapshot
    if (entries.length === 0) {
      const archRows = sectionRoot.querySelectorAll(".archive-row");
      if (archRows.length > 0) {
        archRows.forEach((row) => {
          const yr = row.querySelector(".archive-year")?.textContent?.trim() || "";
          const link = row.querySelector(".archive-title a");
          const title = link?.textContent?.trim() || "";
          const href = link?.getAttribute("href") || "";
          const external = link?.getAttribute("target") === "_blank";
          const desc = row.querySelector(".archive-desc")?.textContent?.trim() || "";
          const stack = row.querySelector(".archive-stack")?.textContent?.trim() || "";
          const disc = row.querySelector(".archive-disc")?.textContent?.trim() || "";
          if (title) {
            entries.push({
              idx: yr,
              title,
              desc,
              meta: [disc, stack].filter(Boolean),
              links: href ? [{ label: "Open", href, external }] : [],
            });
          }
        });
      }
    }

    // 5. Generic cards / articles / feature blocks (works cleanly on sibling sites!)
    if (entries.length === 0) {
      const cards = sectionRoot.querySelectorAll("article, .card, .mode-card, .feature-card, .pillar-card, .bench-row, .step-card, .step-row, .faq-item");
      Array.from(cards).slice(0, 6).forEach((card, i) => {
        const title = card.querySelector("h3, h4, summary, strong")?.textContent?.trim() || "";
        const desc = card.querySelector("p")?.textContent?.trim() || "";
        const img = card.querySelector("img")?.getAttribute("src") || "";
        const link = card.querySelector("a[href]");
        const links = link
          ? [{
              label: link.textContent.trim().slice(0, 24) || "Open",
              href: link.getAttribute("href") || "#",
              external: link.getAttribute("target") === "_blank",
            }]
          : [];
        if (title && title.length < 90) {
          entries.push({
            idx: String(i + 1).padStart(2, "0"),
            title,
            desc: desc.slice(0, 180),
            img,
            links,
            meta: [],
          });
        }
      });
    }

    return {
      eyebrow: idxNode?.textContent?.trim() || item.label,
      title: headingNode?.textContent?.replace(/\s+/g, " ").trim() || item.label,
      summary: leadNode?.textContent?.replace(/\s+/g, " ").trim().slice(0, 220) || "",
      heroImg: heroImg?.getAttribute("src") || "",
      entries,
    };
  }

  function buildProofWipe(entry) {
    const box = el("div", "k-proof-wipe");
    box.setAttribute("role", "slider");
    box.setAttribute("aria-label", `Drag to compare ${entry.title} outcome`);
    box.setAttribute("aria-valuemin", "10");
    box.setAttribute("aria-valuemax", "90");
    box.setAttribute("aria-valuenow", "68");
    box.tabIndex = 0;

    const under = el("div", "k-proof-under");
    under.appendChild(el("span", "k-proof-under-label", "Verified Proof"));
    under.appendChild(el("span", "k-proof-under-val", entry.fact || entry.title));
    if (entry.meta && entry.meta.length > 0) {
      under.appendChild(el("span", "k-drawer-eyebrow", entry.meta.join(" / ")));
    }

    const over = el("div", "k-proof-over");
    const img = el("img");
    img.src = entry.img;
    img.alt = entry.title;
    over.appendChild(img);

    const line = el("span", "k-proof-line");
    line.setAttribute("aria-hidden", "true");

    box.appendChild(under);
    box.appendChild(over);
    box.appendChild(line);

    let split = 68;
    function setSplit(val) {
      split = Math.max(8, Math.min(92, val));
      box.style.setProperty("--k-split", `${split}%`);
      box.setAttribute("aria-valuenow", String(Math.round(split)));
    }
    setSplit(68);

    let dragging = false;
    function updateFromClientX(cx) {
      const rect = box.getBoundingClientRect();
      if (!rect.width) return;
      setSplit(((cx - rect.left) / rect.width) * 100);
    }
    box.addEventListener("pointerdown", (ev) => {
      dragging = true;
      box.setPointerCapture(ev.pointerId);
      updateFromClientX(ev.clientX);
    });
    box.addEventListener("pointermove", (ev) => {
      if (dragging) updateFromClientX(ev.clientX);
    });
    const stop = () => {
      dragging = false;
    };
    box.addEventListener("pointerup", stop);
    box.addEventListener("pointercancel", stop);
    box.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        setSplit(split - 8);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        setSplit(split + 8);
      }
    });

    return box;
  }

  function initQuickPeekDrawer() {
    const items = getNavAnchors();
    if (items.length === 0) return;

    const dialog = el("dialog", "k-drawer");
    dialog.id = "k-quick-peek";
    dialog.setAttribute("aria-label", "Quick peek section preview");

    const head = el("div", "k-drawer-head");
    const status = el("div", "k-drawer-status");
    const dot = el("span", "k-drawer-dot");
    dot.setAttribute("aria-hidden", "true");
    const statusText = el("span", "", "Quick Peek 01 / 01");
    status.appendChild(dot);
    status.appendChild(statusText);

    const closeBtn = el("button", "k-drawer-close", "Close [Esc]");
    closeBtn.type = "button";
    head.appendChild(status);
    head.appendChild(closeBtn);

    const tabBar = el("div", "k-drawer-tabs");
    tabBar.setAttribute("role", "tablist");
    const tabButtons = [];

    const body = el("div", "k-drawer-body");
    const foot = el("div", "k-drawer-foot");
    const jumpBtn = el("button", "k-drawer-btn is-primary", "Jump to Section");
    jumpBtn.type = "button";
    const altBtn = el("a", "k-drawer-btn", "Open Full Page");
    altBtn.href = "#";
    foot.appendChild(jumpBtn);
    foot.appendChild(altBtn);

    dialog.appendChild(head);
    dialog.appendChild(tabBar);
    dialog.appendChild(body);
    dialog.appendChild(foot);
    document.body.appendChild(dialog);

    let activeIdx = 0;
    let lastTrigger = null;

    function renderTab(idx) {
      activeIdx = Math.max(0, Math.min(items.length - 1, idx));
      const item = items[activeIdx];
      statusText.textContent = `Quick Peek ${String(activeIdx + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;

      tabButtons.forEach((btn, i) => {
        btn.setAttribute("aria-selected", i === activeIdx ? "true" : "false");
      });

      const snap = extractSectionSnapshot(item);
      body.replaceChildren();
      body.scrollTop = 0;

      body.appendChild(el("p", "k-drawer-eyebrow", snap.eyebrow));
      body.appendChild(el("h2", "k-drawer-title", snap.title));
      if (snap.summary) {
        body.appendChild(el("p", "k-drawer-summary", snap.summary));
      }

      // Surprise WHOA Press-Proof Wipe for first featured case study plate with fact!
      const proofEntry = snap.entries.find((e) => e.fact && e.img);
      if (proofEntry) {
        body.appendChild(buildProofWipe(proofEntry));
        body.appendChild(el("p", "k-proof-hint", "Drag copper rule left or right to reveal proof"));
      } else if (snap.heroImg && snap.entries.length === 0) {
        const media = el("div", "k-drawer-media");
        const img = el("img");
        img.src = snap.heroImg;
        img.alt = snap.title;
        media.appendChild(img);
        body.appendChild(media);
      }

      if (snap.entries.length > 0) {
        const list = el("div", "k-drawer-list");
        snap.entries.forEach((entry) => {
          const card = el("div", "k-drawer-item");
          if (entry.img && entry !== proofEntry) {
            const img = el("img", "k-drawer-item-img");
            img.src = entry.img;
            img.alt = entry.title;
            img.loading = "lazy";
            card.appendChild(img);
          }
          const top = el("div", "k-drawer-item-top");
          top.appendChild(el("h3", "k-drawer-item-title", entry.title));
          if (entry.idx) top.appendChild(el("span", "k-drawer-item-idx", entry.idx));
          card.appendChild(top);

          if (entry.meta && entry.meta.length > 0) {
            const metaRow = el("div", "k-drawer-item-meta");
            entry.meta.forEach((m) => metaRow.appendChild(el("span", "", m)));
            card.appendChild(metaRow);
          }
          if (entry.desc) {
            card.appendChild(el("p", "k-drawer-item-desc", entry.desc));
          }

          if (entry.jump || (entry.links && entry.links.length > 0)) {
            const linkRow = el("div", "k-drawer-item-links");
            if (entry.jump) {
              const j = el("button", "k-drawer-pill", "Jump Here");
              j.type = "button";
              j.addEventListener("click", () => {
                closeDrawer();
                const t = document.querySelector(entry.jump);
                if (t) t.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
              });
              linkRow.appendChild(j);
            }
            (entry.links || []).forEach((lk) => {
              const a = el("a", "k-drawer-pill", lk.label);
              a.href = lk.href;
              if (lk.external) {
                a.target = "_blank";
                a.rel = "noopener noreferrer";
              }
              linkRow.appendChild(a);
            });
            card.appendChild(linkRow);
          }
          list.appendChild(card);
        });
        body.appendChild(list);
      }

      const primaryLink = snap.entries.flatMap((e) => e.links || []).find((l) => l.href && l.href !== "#");
      if (primaryLink) {
        altBtn.hidden = false;
        altBtn.textContent = primaryLink.label.length > 18 ? "Open Case Study" : primaryLink.label;
        altBtn.href = primaryLink.href;
        if (primaryLink.external) {
          altBtn.target = "_blank";
          altBtn.rel = "noopener noreferrer";
        } else {
          altBtn.removeAttribute("target");
          altBtn.removeAttribute("rel");
        }
      } else {
        altBtn.hidden = true;
      }
    }

    function openDrawer(idx, trigger) {
      lastTrigger = trigger || null;
      renderTab(idx);
      if (!dialog.open) {
        dialog.showModal();
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => dialog.classList.add("is-visible"));
        });
      }
      if (trigger) trigger.setAttribute("aria-expanded", "true");
    }

    function closeDrawer() {
      dialog.classList.remove("is-visible");
      const finish = () => {
        if (dialog.open) dialog.close();
        if (lastTrigger) {
          lastTrigger.setAttribute("aria-expanded", "false");
          lastTrigger.focus();
          lastTrigger = null;
        }
      };
      if (reducedMotion) finish();
      else window.setTimeout(finish, 260);
    }

    items.forEach((item, idx) => {
      const tb = el("button", "k-drawer-tab", item.label);
      tb.type = "button";
      tb.setAttribute("role", "tab");
      tb.setAttribute("aria-selected", "false");
      tb.addEventListener("click", () => renderTab(idx));
      tabBar.appendChild(tb);
      tabButtons.push(tb);

      item.anchor.setAttribute("aria-haspopup", "dialog");
      item.anchor.setAttribute("aria-controls", "k-quick-peek");
      item.anchor.setAttribute("aria-expanded", "false");
      item.anchor.addEventListener("click", (ev) => {
        // Respect middle-click, Cmd/Ctrl/Shift/Alt clicks, and non-primary clicks natively
        if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        openDrawer(idx, item.anchor);
      });
    });

    closeBtn.addEventListener("click", closeDrawer);
    dialog.addEventListener("cancel", (ev) => {
      ev.preventDefault();
      closeDrawer();
    });
    dialog.addEventListener("click", (ev) => {
      if (ev.target === dialog) closeDrawer();
    });
    dialog.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowRight" && document.activeElement?.closest(".k-drawer-tabs")) {
        ev.preventDefault();
        const next = (activeIdx + 1) % items.length;
        renderTab(next);
        tabButtons[next].focus();
      } else if (ev.key === "ArrowLeft" && document.activeElement?.closest(".k-drawer-tabs")) {
        ev.preventDefault();
        const prev = (activeIdx - 1 + items.length) % items.length;
        renderTab(prev);
        tabButtons[prev].focus();
      }
    });

    jumpBtn.addEventListener("click", () => {
      const target = items[activeIdx].target;
      closeDrawer();
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      }, reducedMotion ? 0 : 120);
    });
  }

  function initButtonRolls() {
    if (reducedMotion || !finePointer) return;
    document.querySelectorAll(".btn, .btn-primary, .btn-secondary, .btn-outline").forEach((btn) => {
      if (btn.dataset.rollInit === "true" || btn.dataset.kRoll === "true" || btn.children.length > 0) return;
      const label = btn.textContent.trim();
      if (!label || label.length > 36) return;
      btn.dataset.kRoll = "true";
      const mask = el("span", "k-roll-mask");
      const inner = el("span", "k-roll-inner");
      inner.appendChild(el("span", "", label));
      const dup = el("span", "", label);
      dup.setAttribute("aria-hidden", "true");
      inner.appendChild(dup);
      mask.appendChild(inner);
      btn.replaceChildren(mask);
    });
  }

  function initAutoMarquee() {
    // Skip if page already has its own marquee ribbon
    if (document.querySelector("[data-marquee-track], .kinetic-marquee, .k-marquee")) return;
    const wordsAttr = document.body.dataset.kineticWords;
    if (!wordsAttr) return;
    const hero = document.querySelector("main section");
    if (!hero || !hero.parentElement) return;

    const words = wordsAttr.split("|").map((s) => s.trim()).filter(Boolean);
    if (words.length < 3) return;

    const band = el("div", "k-marquee");
    band.setAttribute("aria-hidden", "true");
    const track = el("div", "k-marquee-track");

    for (let g = 0; g < 2; g += 1) {
      const grp = el("div", "k-marquee-group");
      words.forEach((w, idx) => {
        const cls =
          idx % 3 === 1
            ? "k-marquee-word is-stroke"
            : idx % 3 === 2
              ? "k-marquee-word is-accent"
              : "k-marquee-word";
        grp.appendChild(el("span", cls, w));
        grp.appendChild(el("span", "k-marquee-sep", "/"));
      });
      track.appendChild(grp);
    }
    band.appendChild(track);
    hero.insertAdjacentElement("afterend", band);

    if (reducedMotion) return;
    const isCoarse = !finePointer;
    let offset = 0;
    let dir = -1;
    let boost = 0;
    let skew = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let visible = true;
    let rafId = 0;

    window.addEventListener(
      "scroll",
      () => {
        if (!visible) return;
        const now = performance.now();
        const dt = Math.max(8, now - lastT);
        const dy = window.scrollY - lastY;
        lastY = window.scrollY;
        lastT = now;
        if (Math.abs(dy) > 0.5) dir = dy > 0 ? -1 : 1;
        if (!isCoarse) boost = Math.max(-14, Math.min(14, boost + (dy / dt) * 6));
      },
      { passive: true }
    );

    function frame() {
      if (!visible || document.hidden) {
        rafId = 0;
        return;
      }
      const half = track.scrollWidth / 2;
      if (half > 0) {
        boost *= 0.92;
        offset += dir * 0.65 + boost * -0.85;
        if (offset <= -half) offset += half;
        if (offset > 0) offset -= half;
        if (isCoarse) {
          track.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
        } else {
          skew += (Math.max(-7, Math.min(7, boost * -0.5)) - skew) * 0.14;
          track.style.transform = `translate3d(${offset.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
        }
      }
      rafId = window.requestAnimationFrame(frame);
    }

    const start = () => {
      if (!rafId && visible && !document.hidden) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          visible = entries.some((e) => e.isIntersecting);
          if (visible) start();
          else if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
        },
        { rootMargin: "120px" }
      );
      io.observe(band);
    }
    start();
  }

  function initWatermarksAndHeroScrub() {
    if (reducedMotion || !window.gsap || !window.ScrollTrigger) return;
    const gsap = window.gsap;
    const ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);

    // Subtle copper stroke polish on hero <em> if page opts in via data-kinetic-words
    if (document.body.dataset.kineticWords) {
      const heroEm = document.querySelector("main h1 em");
      if (heroEm) heroEm.classList.add("k-hero-stroke");

      const heroTitle = document.querySelector("main h1");
      const heroSection = heroTitle?.closest("section");
      if (heroTitle && heroSection) {
        gsap.to(heroTitle, {
          yPercent: -12,
          ease: "none",
          scrollTrigger: {
            trigger: heroSection,
            start: "top top",
            end: "bottom top",
            scrub: 0.5,
          },
        });
      }

      document.querySelectorAll(".section-header").forEach((header, idx) => {
        if (header.querySelector(".section-watermark, .k-watermark")) return;
        const idxText = header.querySelector(".section-index, .eyebrow")?.textContent || "";
        const num = idxText.match(/\d+(?:\.\d+)?/)?.[0] || String(idx + 1).padStart(2, "0");
        header.classList.add("k-watermark-host");
        const mark = el("span", "k-watermark", num);
        mark.setAttribute("aria-hidden", "true");
        header.appendChild(mark);
        gsap.fromTo(
          mark,
          { xPercent: 18 },
          {
            xPercent: -14,
            ease: "none",
            scrollTrigger: {
              trigger: header,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.75,
            },
          }
        );
      });

      const footer = document.querySelector("footer");
      if (footer && !footer.querySelector(".footer-mega-wordmark, .k-footer-mark")) {
        const brand = document.body.dataset.kineticBrand || document.title.split("|")[0].trim();
        const wrap = el("div", "k-footer-mark-wrap");
        wrap.setAttribute("aria-hidden", "true");
        const span = el("span", "k-footer-mark");
        const parts = brand.split(/\s+/);
        if (parts.length >= 2) {
          span.appendChild(document.createTextNode(`${parts.slice(0, -1).join(" ")} `));
          span.appendChild(el("em", "", parts[parts.length - 1]));
        } else {
          span.textContent = brand;
        }
        wrap.appendChild(span);
        footer.appendChild(wrap);
        gsap.fromTo(
          span,
          { yPercent: 32, scale: 0.94 },
          {
            yPercent: 0,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: footer,
              start: "top bottom",
              end: "bottom bottom",
              scrub: 0.5,
            },
          }
        );
      }
    }
  }

  function initSharedReticle() {
    // Skip if page already initialized its own unified reticle
    if (!finePointer || reducedMotion || document.querySelector(".cursor-reticle, .k-reticle")) return;

    const reticle = el("div", "k-reticle");
    reticle.setAttribute("aria-hidden", "true");
    const label = el("span", "k-reticle-label", "");
    reticle.appendChild(label);
    document.body.appendChild(reticle);

    let tx = -200;
    let ty = -200;
    let rx = -200;
    let ry = -200;
    let active = false;
    let lastTs = performance.now();

    function setLbl(txt) {
      if (txt) {
        label.textContent = txt;
        reticle.classList.add("is-labeled");
      } else {
        reticle.classList.remove("is-labeled");
      }
    }

    window.addEventListener(
      "pointermove",
      (ev) => {
        if (ev.pointerType !== "mouse") return;
        tx = ev.clientX;
        ty = ev.clientY;
        if (!active) {
          active = true;
          rx = tx;
          ry = ty;
          reticle.classList.add("is-active");
        }
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () => {
      active = false;
      reticle.classList.remove("is-active");
    });

    document.addEventListener("pointerover", (ev) => {
      if (!(ev.target instanceof Element)) return;
      if (ev.target.closest("header, nav, dialog, .k-drawer, .k-nav-preview, .k-ask-fab, .k-ask-panel, .k-admin-tab, .k-admin-card")) {
        reticle.classList.add("is-hidden");
        setLbl("");
        return;
      }
      reticle.classList.remove("is-hidden");
      if (ev.target.closest("a[href*='github.com']")) {
        setLbl("CODE");
      } else if (ev.target.closest("a[href*='releases'], a[download]")) {
        setLbl("GET");
      } else {
        setLbl("");
      }
    });

    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      rx = damp(rx, tx, 18, dt);
      ry = damp(ry, ty, 18, dt);
      const rw = reticle.offsetWidth || 10;
      const rh = reticle.offsetHeight || 10;
      reticle.style.transform = `translate3d(${(rx - rw * 0.5).toFixed(1)}px, ${(ry - rh * 0.5).toFixed(1)}px, 0)`;
      window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
  }

  function initDirectionalSweeps() {
    if (!finePointer || reducedMotion) return;
    document.querySelectorAll(".mode-card, .feature-card, .pillar-card, .bench-row, .faq-item, .step-card").forEach((card) => {
      card.classList.add("k-sweep");
      card.addEventListener("pointerenter", (ev) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--k-origin", ev.clientY < rect.top + rect.height * 0.5 ? "top center" : "bottom center");
      });
    });
  }

  function initTextScramble() {
    if (!finePointer || reducedMotion) return;
    const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#";
    const targets = document.querySelectorAll("header nav a, header .primary-nav a, .k-drawer-tab");

    targets.forEach((node) => {
      if (node.dataset.kScrambleInit === "true" || node.children.length > 0) return;
      node.dataset.kScrambleInit = "true";
      let rafId = 0;

      const runScramble = () => {
        const original = node.dataset.kOrigText || node.textContent || "";
        node.dataset.kOrigText = original;
        if (original.trim().length < 2) return;
        if (rafId) window.cancelAnimationFrame(rafId);

        let frame = 0;
        const totalFrames = Math.max(10, Math.min(20, original.length * 2));
        const step = () => {
          frame += 1;
          const reveal = (frame / totalFrames) * original.length;
          let out = "";
          for (let i = 0; i < original.length; i += 1) {
            const ch = original[i];
            if (ch === " " || i < reveal) {
              out += ch;
            } else {
              out += CHARS[(frame * 7 + i * 13) % CHARS.length];
            }
          }
          node.textContent = out;
          if (frame < totalFrames) {
            rafId = window.requestAnimationFrame(step);
          } else {
            node.textContent = original;
            rafId = 0;
          }
        };
        rafId = window.requestAnimationFrame(step);
      };

      node.addEventListener("pointerenter", runScramble);
      node.addEventListener("pointerleave", () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (node.dataset.kOrigText) node.textContent = node.dataset.kOrigText;
      });
    });
  }

  function initVelocityHeadings() {
    // Desktop fine-pointer only (mobile GPUs stutter on continuous serif skewY repaints)
    if (reducedMotion || !finePointer) return;
    const headings = Array.from(document.querySelectorAll(".section-title, main section > .container > h2"));
    if (headings.length === 0) return;
    headings.forEach((h) => h.classList.add("k-vel-heading"));

    let lastY = window.scrollY;
    let lastT = performance.now();
    let targetSkew = 0;
    let skew = 0;
    let rafActive = false;

    function tick() {
      targetSkew *= 0.86;
      skew += (targetSkew - skew) * 0.22;
      const val = Math.abs(skew) < 0.04 ? 0 : skew;
      headings.forEach((h) => {
        h.style.transform = val === 0 ? "" : `skewY(${val.toFixed(2)}deg)`;
      });
      if (Math.abs(targetSkew) > 0.04 || Math.abs(skew) > 0.04) {
        window.requestAnimationFrame(tick);
      } else {
        rafActive = false;
      }
    }

    window.addEventListener(
      "scroll",
      () => {
        const now = performance.now();
        const dt = Math.max(8, now - lastT);
        const dy = window.scrollY - lastY;
        lastY = window.scrollY;
        lastT = now;
        const v = (dy / dt) * 1.65;
        targetSkew = Math.max(-2.6, Math.min(2.6, v));
        if (!rafActive) {
          rafActive = true;
          window.requestAnimationFrame(tick);
        }
      },
      { passive: true }
    );
  }

  function initNavHoverPreview() {
    if (!finePointer || reducedMotion) return;
    const items = getNavAnchors();
    if (items.length === 0) return;

    const card = el("div", "k-nav-preview");
    card.setAttribute("aria-hidden", "true");
    const img = el("img", "k-nav-preview-img");
    img.alt = "";
    const body = el("div", "k-nav-preview-body");
    const top = el("div", "k-nav-preview-top");
    const eyebrow = el("span", "", "");
    const count = el("span", "", "");
    top.appendChild(eyebrow);
    top.appendChild(count);
    const title = el("p", "k-nav-preview-title", "");
    const desc = el("p", "k-nav-preview-desc", "");
    body.appendChild(top);
    body.appendChild(title);
    body.appendChild(desc);
    const foot = el("div", "k-nav-preview-foot", "Click to open side drawer");

    card.appendChild(img);
    card.appendChild(body);
    card.appendChild(foot);
    document.body.appendChild(card);

    let openTimer = 0;
    let closeTimer = 0;

    const hide = () => {
      window.clearTimeout(openTimer);
      closeTimer = window.setTimeout(() => card.classList.remove("is-visible"), 140);
    };

    items.forEach((item) => {
      item.anchor.addEventListener("pointerenter", () => {
        window.clearTimeout(closeTimer);
        window.clearTimeout(openTimer);
        openTimer = window.setTimeout(() => {
          const snap = extractSectionSnapshot(item);
          eyebrow.textContent = snap.eyebrow.slice(0, 26);
          count.textContent = snap.entries.length > 0 ? `${snap.entries.length} items` : "Section";
          title.textContent = snap.title;
          desc.textContent = snap.summary ? `${snap.summary.slice(0, 108)}...` : "Quick overview and instant jump.";

          const thumb = snap.entries.find((e) => e.img)?.img || snap.heroImg || "";
          if (thumb) {
            img.hidden = false;
            if (img.getAttribute("src") !== thumb) img.src = thumb;
          } else {
            img.hidden = true;
          }

          const rect = item.anchor.getBoundingClientRect();
          const left = Math.min(window.innerWidth - 308, Math.max(16, rect.left + rect.width * 0.5 - 146));
          card.style.left = `${left.toFixed(0)}px`;
          card.classList.add("is-visible");
        }, 90);
      });

      item.anchor.addEventListener("pointerleave", hide);
      item.anchor.addEventListener("click", () => {
        window.clearTimeout(openTimer);
        card.classList.remove("is-visible");
      });
    });

    window.addEventListener("scroll", () => card.classList.remove("is-visible"), { passive: true });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") card.classList.remove("is-visible");
    });
  }

  function initOpposingScrubBand() {
    // Auto-mount sleek continuous dual-track opposing marquee on sibling sites with data-kinetic-words
    if (document.querySelector(".k-oppose-band") || !document.body.dataset.kineticWords) return;
    const footer = document.querySelector("footer");
    if (!footer || !footer.parentElement) return;
    const words = document.body.dataset.kineticWords.split("|").map((s) => s.trim()).filter(Boolean);
    if (words.length < 3) return;

    const band = el("div", "k-oppose-band");
    band.setAttribute("aria-hidden", "true");

    const buildTrack = (list, reverse) => {
      const track = el("div", reverse ? "k-oppose-track is-reverse" : "k-oppose-track");
      for (let g = 0; g < 2; g += 1) {
        const grp = el("div", reverse ? "k-oppose-group is-stroke" : "k-oppose-group");
        if (g === 1) grp.setAttribute("aria-hidden", "true");
        list.forEach((w) => {
          grp.appendChild(el("span", "", w));
          grp.appendChild(el("span", "k-oppose-sep", "/"));
        });
        track.appendChild(grp);
      }
      return track;
    };

    band.appendChild(buildTrack(words.slice(0, 4), false));
    band.appendChild(buildTrack(words.slice(-4).reverse(), true));
    footer.parentElement.insertBefore(band, footer);
  }

  function initScrollHud() {
    if (document.querySelector(".k-scroll-hud")) return;
    const sections = Array.from(document.querySelectorAll("main section[id]"));
    if (sections.length === 0) return;

    const hud = el("button", "k-scroll-hud");
    hud.type = "button";
    hud.setAttribute("aria-label", "Scroll progress indicator. Click to return to top.");

    const bar = el("span", "k-hud-bar");
    bar.setAttribute("aria-hidden", "true");
    const barFill = el("span", "k-hud-bar-fill");
    bar.appendChild(barFill);

    const secLabel = el("span", "k-hud-sec", "Intro");
    const pctLabel = el("span", "k-hud-pct", "00%");

    hud.appendChild(bar);
    hud.appendChild(secLabel);
    hud.appendChild(pctLabel);
    document.body.appendChild(hud);

    let hudPending = false;
    const update = () => {
      hudPending = false;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / max));
      const pct = Math.round(ratio * 100);
      barFill.style.transform = `scaleY(${ratio.toFixed(4)})`;
      pctLabel.textContent = `${String(pct).padStart(2, "0")}%`;
      hud.classList.toggle("is-visible", window.scrollY > 220);

      let activeName = "Top";
      const mid = window.scrollY + window.innerHeight * 0.38;
      sections.forEach((sec) => {
        if (sec.offsetTop <= mid) {
          activeName = sec.id.replace(/[-_]/g, " ");
        }
      });
      secLabel.textContent = activeName;
    };

    hud.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    });

    window.addEventListener(
      "scroll",
      () => {
        if (!hudPending) {
          hudPending = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  function initCardScrollLift() {
    if (reducedMotion || !window.gsap || !window.ScrollTrigger || !document.body.dataset.kineticWords) return;
    const gsap = window.gsap;
    const ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);

    const cards = Array.from(
      document.querySelectorAll(".mode-card, .feature-card, .pillar-card, .bench-row, .step-card, .faq-item")
    );
    cards.forEach((card, idx) => {
      gsap.from(card, {
        y: 26,
        opacity: 0.25,
        duration: 0.62,
        delay: (idx % 3) * 0.05,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: card,
          start: "top 90%",
          once: true,
        },
      });
    });
  }

  /* ==========================================================================
     CORNER "ASK ME" GROUNDED AI ASSISTANT (Zero backend, zero phone lag!)
     - Zero DOM indexing or panel creation until the FIRST click on ASK ME.
     - Field-weighted token + bigram + synonym search over Satyam's verified
       knowledge base AND live current-page sections (capped at 120 nodes).
     - Strict CSP safe: zero innerHTML, zero fetch, zero secrets, zero rAF.
     ========================================================================== */
  function initAskMeAssistant() {
    if (document.querySelector(".k-ask-fab")) return;

    const fab = el("button", "k-ask-fab");
    fab.type = "button";
    fab.setAttribute("aria-label", "Ask Satyam assistant");
    fab.setAttribute("aria-expanded", "false");
    const fabDot = el("span", "k-ask-dot");
    fabDot.setAttribute("aria-hidden", "true");
    fab.appendChild(fabDot);
    fab.appendChild(el("span", "", "Ask Me"));
    document.body.appendChild(fab);

    // Verified grounded facts (never fabricated)
    const BASE_KB = [
      {
        source: "Portfolio Bio",
        title: "Who is Satyam Kumar?",
        keys: "satyam kumar bio about student founder developer designer photographer nashik sandip university",
        answer:
          "Satyam Kumar is an AI-First Developer and B.Tech AI & ML student at Sandip University, Nashik (2026 to 2030). He builds native macOS and Android apps, local-first AI systems, and privacy-focused open-source tools. At age 9 he cracked both JNVST and Sainik School entrance exams at the same time.",
        links: [
          { label: "Portfolio", href: "https://satyamkumar.me/" },
          { label: "GitHub", href: "https://github.com/Satyamjha108", external: true },
        ],
      },
      {
        source: "Education",
        title: "Education & Timeline (2022 to 2026)",
        keys: "education school college university sandip nashik patna pw vidyapeeth jee jnv madhubani class 10 12 95%",
        answer:
          "Currently B.Tech AI & ML at Sandip University, Nashik (2026 to 2030). Spent 2024 to 2025 preparing for IIT-JEE at PW Vidyapeeth, Patna (Class 12 PCM). Previously studied at Jawahar Navodaya Vidyalaya (JNV), Madhubani (2019 to 2024), scoring 95% in Class 10 CBSE.",
        links: [{ label: "Timeline", href: "#timeline", local: true }],
      },
      {
        source: "Flagship Project",
        title: "Phone Link for Mac (v2.0.0, MIT)",
        keys: "phone link mac android mirroring wifi bluetooth sms calls peerguard tcp 48721 google rank brew homebrew",
        answer:
          "Android-to-macOS continuity over local Wi-Fi (TCP 48721 to 48724) with Bluetooth fallback, zero cloud relays, 22 FPS screen mirroring, two-way audio, SMS inbox, and PeerGuard IP authentication. Ranked #1 on Google for 'phone link mac satyam kumar' and 'satyam'.",
        links: [
          { label: "Live Site", href: "https://satyamkumar.me/phone-link-mac/" },
          { label: "Source", href: "https://github.com/Satyamjha108/phone-link-mac", external: true },
        ],
      },
      {
        source: "Flagship Project",
        title: "Tare Suite (v1.1.0, MIT)",
        keys: "tare mac cleaner storage disk ollama duplicate gguf lm studio space lens cli swiftui pocket droid ios android 70 gib",
        answer:
          "Zero-dependency, offline, Trash-first storage cleaner across macOS (SwiftUI + CLI), iPhone (Tare Pocket), and Android (Tare Droid). Catches hidden Ollama duplicate blobs and orphaned emulators, reclaiming ~70 GiB in a single teardown with 0 bytes outbound telemetry.",
        links: [
          { label: "Live Site", href: "https://satyamkumar.me/tare-mac/" },
          { label: "Source", href: "https://github.com/Satyamjha108/tare-mac", external: true },
        ],
      },
      {
        source: "Flagship Project",
        title: "MacLink Hotspot (v1.3.0)",
        keys: "maclink hotspot awdl wifi usb bridge kernelsu root android macos 5 ghz 40 mbps proxy tmpfs",
        answer:
          "Direct 5-mode wireless and USB internet bridge between Apple Silicon macOS (awdl0 / en0) and rooted Android (KernelSU). Delivers 5 GHz peer-to-peer AWDL, dual-stack C LAN proxy (40.0 Mbps loopback), USB modes, and RAM-only tmpfs kernel rollback (0 bytes /vendor diff).",
        links: [
          { label: "Live Site", href: "https://satyamkumar.me/maclink-hotspot/" },
          { label: "Releases", href: "https://github.com/Satyamjha108/maclink-hotspot/releases/latest", external: true },
        ],
      },
      {
        source: "AI & Web Systems",
        title: "CampusOS, Sentinel DevOps, Edge Vision & Bharat Civic RAG",
        keys: "ai ml rag bm25 rrf campusos sentinel devops docker agent langgraph edge vision onnx int8 mlops bharat civic scheme scholarship zwinkit erp",
        answer:
          "Shipped AI & full-stack systems include CampusOS (Hybrid BM25 + Dense RRF student portal), Sentinel DevOps Agent (LangGraph PR reviewer with isolated Docker sandboxes), Edge Vision MLOps (ONNX INT8 with 75% smaller tensor RAM), Bharat Civic Scheme RAG (1.000 Recall@1 at 0.567 ms), and Zwinkit (campus delivery + print platform).",
        links: [
          { label: "Civic RAG", href: "https://satyamkumar.me/bharat-civic-scheme-rag/" },
          { label: "Zwinkit", href: "https://satyamkumar.me/zwinkit/" },
        ],
      },
      {
        source: "Open Source",
        title: "Upstream Open Source PRs (8 Open)",
        keys: "open source pr pull request litellm openllmetry awesome-mac github contribute",
        answer:
          "Satyam has 8 open upstream pull requests across BerriAI/litellm (#58464), traceloop/openllmetry (#4957, #4855, #4856), jaywcjlove/awesome-mac (#6476, #6095), and serhii-londar/open-source-mac-os-apps (#3194, #3046).",
        links: [{ label: "GitHub Profile", href: "https://github.com/Satyamjha108", external: true }],
      },
      {
        source: "Install & Homebrew",
        title: "How to Install / Download",
        keys: "install download brew homebrew tap cask dmg apk release macos android",
        answer:
          "Native macOS apps (Tare Suite, Phone Link for Mac) ship via Satyamjha108/homebrew-tap, DMG releases, and Android APKs directly from GitHub Releases. Everything is free, open-source, and offline-first.",
        links: [
          { label: "Homebrew Tap", href: "https://github.com/Satyamjha108/homebrew-tap", external: true },
          { label: "Phone Link Releases", href: "https://github.com/Satyamjha108/phone-link-mac/releases/latest", external: true },
        ],
      },
      {
        source: "Contact & Hiring",
        title: "Internships, Hackathons & Contact",
        keys: "contact email hire internship hackathon collaborate mail linkedin x twitter instagram",
        answer:
          "Satyam is actively open to AI/ML internships, hackathons, product design, and native macOS/Android collaborations. Reach out directly at Satyamjha8424@gmail.com or connect on GitHub, LinkedIn, and X (@Satyam_jhha).",
        links: [
          { label: "Email Satyam", href: "mailto:Satyamjha8424@gmail.com" },
          { label: "LinkedIn", href: "https://linkedin.com/in/satyamkumarjhha", external: true },
          { label: "X / Twitter", href: "https://x.com/Satyam_jhha", external: true },
        ],
      },
      {
        source: "Tech Stack",
        title: "Skills, Languages & Stack",
        keys: "skills stack languages swift swiftui kotlin python fastapi react typescript c docker onnx threejs gsap",
        answer:
          "Native & Systems: SwiftUI, Kotlin, C, KernelSU/AWDL, TCP sockets. AI & Backend: Python, FastAPI, Hybrid RAG (BM25 + RRF), LangGraph, ONNX INT8, Docker. Web: HTML/CSS/ES modules, React, Vite, GSAP, Three.js.",
        links: [{ label: "View GitHub", href: "https://github.com/Satyamjha108", external: true }],
      },
    ];

    const SYNONYMS = {
      hire: ["contact", "email", "internship", "hackathon"],
      job: ["internship", "contact", "email"],
      resume: ["bio", "education", "timeline", "skills"],
      cv: ["bio", "education", "timeline", "skills"],
      mail: ["email", "contact"],
      cleaner: ["tare", "storage", "disk", "ollama"],
      disk: ["tare", "storage", "cleaner"],
      mirror: ["phone", "link", "android", "wifi"],
      sms: ["phone", "link", "android"],
      hotspot: ["maclink", "awdl", "usb"],
      delivery: ["zwinkit", "campus"],
      print: ["zwinkit", "campus"],
      study: ["education", "school", "college", "sandip", "jnv"],
      school: ["education", "jnv", "madhubani", "patna"],
      college: ["sandip", "education", "university"],
      brew: ["homebrew", "install", "download"],
      repo: ["github", "source", "open"],
      code: ["github", "source", "stack"],
      who: ["bio", "satyam", "about"],
      projects: ["phone", "tare", "maclink", "campusos", "sentinel"],
      work: ["phone", "tare", "maclink", "projects"],
    };

    const STOP = new Set(["the", "and", "for", "with", "that", "this", "from", "are", "was", "have", "has", "you", "your", "how", "what", "why", "where", "when", "can", "tell", "about", "me", "is", "in", "on", "of", "to", "a", "an", "do", "does"]);

    function tokenize(str) {
      return String(str || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s%#]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !STOP.has(t));
    }

    let kb = null;
    let panel = null;
    let logEl = null;
    let inputEl = null;

    function buildIndexOnce() {
      if (kb) return kb;
      const docs = BASE_KB.map((d) => ({
        ...d,
        localBoost: 1.0,
        titleTokens: tokenize(d.title),
        keyTokens: tokenize(d.keys),
        bodyTokens: tokenize(d.answer),
        blob: `${d.title} ${d.keys} ${d.answer}`.toLowerCase(),
      }));

      // Scan up to 120 concise nodes from the CURRENT page (runs ONCE on first open!)
      const sections = Array.from(document.querySelectorAll("main section, main article")).slice(0, 18);
      let count = 0;
      sections.forEach((sec) => {
        if (count >= 120) return;
        const h = sec.querySelector("h1, h2, h3");
        const p = sec.querySelector("p");
        const title = h?.textContent?.replace(/\s+/g, " ").trim() || "";
        const body = p?.textContent?.replace(/\s+/g, " ").trim().slice(0, 260) || "";
        if (!title || body.length < 24) return;
        const id = sec.id || "";
        docs.push({
          source: "This Page",
          title,
          keys: id.replace(/[-_]/g, " "),
          answer: body,
          links: id ? [{ label: "Jump to Section", href: `#${id}`, local: true }] : [],
          localBoost: 1.32,
          titleTokens: tokenize(title),
          keyTokens: tokenize(id.replace(/[-_]/g, " ")),
          bodyTokens: tokenize(body),
          blob: `${title} ${id} ${body}`.toLowerCase(),
        });
        count += 1;
      });

      kb = docs;
      return kb;
    }

    function search(query) {
      const docs = buildIndexOnce();
      const rawTokens = tokenize(query);
      if (rawTokens.length === 0) return [];

      const expanded = new Set(rawTokens);
      rawTokens.forEach((tok) => {
        (SYNONYMS[tok] || []).forEach((s) => expanded.add(s));
      });
      const terms = Array.from(expanded);
      const qLower = query.toLowerCase().trim();

      const scored = docs
        .map((doc) => {
          let score = 0;
          terms.forEach((t) => {
            if (doc.titleTokens.includes(t)) score += 4.0;
            if (doc.keyTokens.includes(t)) score += 2.6;
            if (doc.bodyTokens.includes(t)) score += 1.0;
          });
          // Two-word exact phrase bigram bonus
          if (rawTokens.length >= 2) {
            for (let i = 0; i < rawTokens.length - 1; i += 1) {
              const bg = `${rawTokens[i]} ${rawTokens[i + 1]}`;
              if (doc.blob.includes(bg)) score += 2.2;
            }
          }
          if (qLower.length >= 4 && doc.blob.includes(qLower)) score += 2.5;
          return { doc, score: score * doc.localBoost };
        })
        .filter((x) => x.score >= 2.0)
        .sort((a, b) => b.score - a.score);

      return scored.slice(0, 2);
    }

    function appendMessage(isUser, payload) {
      const card = el("div", isUser ? "k-ask-msg is-user" : "k-ask-msg");
      if (isUser) {
        card.textContent = payload;
      } else {
        const meta = el("div", "k-ask-msg-meta");
        meta.appendChild(el("span", "", payload.source || "Assistant"));
        if (payload.conf) meta.appendChild(el("span", "k-ask-conf", payload.conf));
        card.appendChild(meta);

        const p = el("p", "", "");
        card.appendChild(p);
        const text = payload.answer || "";
        if (reducedMotion || text.length < 24) {
          p.textContent = text;
        } else {
          // Lightweight fast reveal (zero rAF loop)
          let idx = 0;
          const timer = window.setInterval(() => {
            idx += 8;
            p.textContent = text.slice(0, idx);
            logEl.scrollTop = logEl.scrollHeight;
            if (idx >= text.length) window.clearInterval(timer);
          }, 12);
        }

        if (payload.secondary) {
          card.appendChild(el("p", "k-ask-msg-sub", payload.secondary));
        }

        const links = payload.links || [];
        if (links.length > 0) {
          const row = el("div", "k-ask-links");
          links.forEach((lk) => {
            if (lk.local) {
              const b = el("button", "k-ask-link", lk.label);
              b.type = "button";
              b.addEventListener("click", () => {
                const target = document.querySelector(lk.href);
                if (target) {
                  closePanel();
                  target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
                }
              });
              row.appendChild(b);
            } else {
              const a = el("a", "k-ask-link", lk.label);
              a.href = lk.href;
              if (lk.external) {
                a.target = "_blank";
                a.rel = "noopener noreferrer";
              }
              row.appendChild(a);
            }
          });
          card.appendChild(row);
        }
      }
      logEl.appendChild(card);
      logEl.scrollTop = logEl.scrollHeight;
    }

    function answerQuery(raw) {
      const q = String(raw || "").trim();
      if (!q) return;
      appendMessage(true, q);
      const hits = search(q);
      if (hits.length === 0) {
        appendMessage(false, {
          source: "Not on this page",
          conf: "Tip",
          answer:
            "I answer strictly from Satyam's verified portfolio data and this page with zero hallucinations. Try asking about flagship projects, Tare Suite, Phone Link, MacLink Hotspot, education, open source PRs, or hiring/contact.",
          links: [
            { label: "Email Satyam", href: "mailto:Satyamjha8424@gmail.com" },
            { label: "GitHub", href: "https://github.com/Satyamjha108", external: true },
          ],
        });
        return;
      }
      const top = hits[0];
      const conf = top.score >= 7 ? "High match" : top.score >= 4 ? "Good match" : "Related";
      const second = hits[1];
      appendMessage(false, {
        source: `${top.doc.source} / ${top.doc.title}`,
        conf,
        answer: top.doc.answer,
        secondary: second ? `Also relevant: ${second.doc.title}.` : "",
        links: top.doc.links || [],
      });
    }

    function mountPanelOnce() {
      if (panel) return;
      panel = el("aside", "k-ask-panel");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "Ask Satyam local assistant");

      const head = el("div", "k-ask-head");
      const tw = el("div", "k-ask-title-wrap");
      const tt = el("span", "k-ask-title");
      const hd = el("span", "k-ask-dot");
      hd.setAttribute("aria-hidden", "true");
      tt.appendChild(hd);
      tt.appendChild(el("span", "", "Ask Satyam"));
      tw.appendChild(tt);
      tw.appendChild(el("span", "k-ask-sub", "Local Grounded Search / Zero Cloud"));

      const closeBtn = el("button", "k-ask-close", "Close");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", closePanel);
      head.appendChild(tw);
      head.appendChild(closeBtn);

      logEl = el("div", "k-ask-log");
      appendMessage(false, {
        source: "Ready",
        conf: "Offline",
        answer:
          "Ask anything about this website, Satyam's shipped apps (Phone Link, Tare Suite, MacLink Hotspot), AI systems, education, open-source PRs, or internships.",
        links: [],
      });

      const chips = el("div", "k-ask-chips");
      ["Flagship Projects", "About Satyam", "Install / Brew", "Open Source PRs", "Contact / Hire"].forEach((label) => {
        const b = el("button", "k-ask-chip", label);
        b.type = "button";
        b.addEventListener("click", () => answerQuery(label));
        chips.appendChild(b);
      });

      const form = el("form", "k-ask-form");
      inputEl = el("input", "k-ask-input");
      inputEl.type = "search";
      inputEl.placeholder = "Ask about projects, stack, contact...";
      inputEl.setAttribute("aria-label", "Ask a question");
      const send = el("button", "k-ask-send", "Ask");
      send.type = "submit";
      form.appendChild(inputEl);
      form.appendChild(send);

      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const val = inputEl.value.trim();
        if (!val) return;
        inputEl.value = "";
        answerQuery(val);
      });

      panel.appendChild(head);
      panel.appendChild(logEl);
      panel.appendChild(chips);
      panel.appendChild(form);
      document.body.appendChild(panel);
    }

    function openPanel() {
      mountPanelOnce();
      panel.classList.add("is-open");
      fab.classList.add("is-hidden");
      fab.setAttribute("aria-expanded", "true");
      if (inputEl) window.setTimeout(() => inputEl.focus(), 60);
    }

    function closePanel() {
      if (!panel) return;
      panel.classList.remove("is-open");
      fab.classList.remove("is-hidden");
      fab.setAttribute("aria-expanded", "false");
      fab.focus();
    }

    fab.addEventListener("click", openPanel);
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && panel?.classList.contains("is-open")) {
        closePanel();
      }
    });
  }

  /* Bottom-left "Admin" Creator Tab featuring Satyam's warm-obsidian studio portrait */
  function initAdminTab() {
    if (document.querySelector(".k-admin-tab")) return;
    const scriptNode =
      document.currentScript || document.querySelector('script[src*="kinetic.js"]');
    let portraitSrc = "./admin-portrait.webp";
    try {
      if (scriptNode && scriptNode.src) {
        portraitSrc = new URL("admin-portrait.webp", scriptNode.src).href;
      }
    } catch {
      portraitSrc = "./admin-portrait.webp";
    }

    const tab = el("button", "k-admin-tab");
    tab.type = "button";
    tab.setAttribute("aria-label", "Site admin and creator: Satyam Kumar");
    tab.setAttribute("aria-expanded", "false");

    const avatar = el("img", "k-admin-avatar");
    avatar.src = portraitSrc;
    avatar.alt = "Satyam Kumar";
    avatar.width = 30;
    avatar.height = 30;
    avatar.loading = "lazy";
    avatar.decoding = "async";

    const copy = el("span", "k-admin-tab-copy");
    copy.appendChild(el("span", "k-admin-tab-role", "Admin"));
    copy.appendChild(el("span", "k-admin-tab-name", "Satyam"));

    tab.appendChild(avatar);
    tab.appendChild(copy);
    document.body.appendChild(tab);

    let card = null;

    function mountCard() {
      if (card) return;
      card = el("aside", "k-admin-card");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-label", "Satyam Kumar site admin profile");

      const top = el("div", "k-admin-card-top");
      const bigImg = el("img", "k-admin-card-img");
      bigImg.src = portraitSrc;
      bigImg.alt = "Portrait of Satyam Kumar";
      bigImg.width = 64;
      bigImg.height = 64;
      bigImg.decoding = "async";

      const info = el("div", "k-admin-card-info");
      info.appendChild(el("span", "k-admin-card-eyebrow", "Admin / Builder"));
      info.appendChild(el("h3", "k-admin-card-name", "Satyam Kumar"));
      info.appendChild(el("p", "k-admin-card-sub", "B.Tech AI & ML, Sandip University, Nashik"));
      top.appendChild(bigImg);
      top.appendChild(info);

      const body = el("div", "k-admin-card-body");
      body.appendChild(el("p", "k-admin-card-status", "Open to internships & hackathons"));

      const links = el("div", "k-admin-card-links");
      [
        { label: "Portfolio", href: "https://satyamkumar.me/", ext: false },
        { label: "GitHub", href: "https://github.com/Satyamjha108", ext: true },
        { label: "LinkedIn", href: "https://linkedin.com/in/satyamkumarjhha", ext: true },
        { label: "Email", href: "mailto:Satyamjha8424@gmail.com", ext: false },
      ].forEach((lk) => {
        const a = el("a", "k-admin-card-link", lk.label);
        a.href = lk.href;
        if (lk.ext) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        links.appendChild(a);
      });
      body.appendChild(links);

      card.appendChild(top);
      card.appendChild(body);
      document.body.appendChild(card);
    }

    function toggle(forceOpen) {
      mountCard();
      const willOpen = typeof forceOpen === "boolean" ? forceOpen : !card.classList.contains("is-open");
      card.classList.toggle("is-open", willOpen);
      tab.setAttribute("aria-expanded", willOpen ? "true" : "false");
    }

    tab.addEventListener("click", (ev) => {
      ev.stopPropagation();
      toggle();
    });
    document.addEventListener("click", (ev) => {
      if (card?.classList.contains("is-open") && !card.contains(ev.target) && !tab.contains(ev.target)) {
        toggle(false);
      }
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && card?.classList.contains("is-open")) {
        toggle(false);
        tab.focus();
      }
    });
  }

  function boot() {
    initQuickPeekDrawer();
    initNavHoverPreview();
    initButtonRolls();
    initTextScramble();
    initAutoMarquee();
    initWatermarksAndHeroScrub();
    initVelocityHeadings();
    initOpposingScrubBand();
    initScrollHud();
    initCardScrollLift();
    initDirectionalSweeps();
    initSharedReticle();
    initAskMeAssistant();
    initAdminTab();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
