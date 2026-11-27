/**
 * Quality Roofing Restoration LLC — Client-Side Interaction & Accessibility
 * - Intrinsic responsive navbar measurement (popover <-> inline)
 * - Sticky header elevation observer
 * - Accessible tablists (Hero Inspector + Flat-Roof Layer Explorer + Area Switcher)
 * - Accessible :user-invalid / aria-invalid form sync, photo thumbnails & submission
 */

if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

(() => {
  /* ------------------------------------------------------------------------
     1. Responsive Navbar & Sticky Header Elevation
     ------------------------------------------------------------------------ */
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  const menuBtn = header?.querySelector('.menu-button');

  if (header && inner && menu && menuBtn) {
    let lastWidth = header.getBoundingClientRect().width;
    let rafId = null;

    const syncMenuLayout = (force = false) => {
      const currentWidth = header.getBoundingClientRect().width;
      const isWideNow = header.classList.contains('is-wide');

      if (!force && !isWideNow && currentWidth <= lastWidth) {
        lastWidth = currentWidth;
        return;
      }
      lastWidth = currentWidth;

      const wasOpen =
        !isWideNow &&
        (menu.matches(':popover-open') || menu.classList.contains(':popover-open'));

      header.classList.add('is-measuring');
      header.classList.add('is-wide');
      menu.removeAttribute('popover');

      const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

      if (fitsInline) {
        menuBtn.setAttribute('aria-expanded', 'false');
      } else {
        header.classList.remove('is-wide');
        menu.setAttribute('popover', 'auto');
        if (wasOpen && typeof menu.showPopover === 'function') {
          try {
            menu.showPopover();
          } catch (_) {}
        }
      }

      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        header.classList.remove('is-measuring');
      });
    };

    menu.addEventListener('toggle', (event) => {
      menuBtn.setAttribute('aria-expanded', event.newState === 'open' ? 'true' : 'false');
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => syncMenuLayout(false));
      ro.observe(header);
      ro.observe(menu);
    } else {
      window.addEventListener('resize', () => syncMenuLayout(true));
    }

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => syncMenuLayout(true));
    }

    syncMenuLayout(true);

    // Sticky elevation state
    const utilityStrip = document.querySelector('.utility-strip');
    if (utilityStrip && typeof IntersectionObserver !== 'undefined') {
      const stuckObserver = new IntersectionObserver(
        ([entry]) => header.classList.toggle('is-stuck', !entry.isIntersecting),
        { threshold: 0 }
      );
      stuckObserver.observe(utilityStrip);
    }
  }

  /* ------------------------------------------------------------------------
     2. Accessible Tablists (Hero Inspector + Flat-Roof Layer Explorer)
     ------------------------------------------------------------------------ */
  document.querySelectorAll('[data-tabs]').forEach((container) => {
    const tablist = container.querySelector('[role="tablist"]');
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    const panels = Array.from(container.querySelectorAll('[role="tabpanel"]'));
    if (!tablist || !tabs.length || !panels.length) return;

    const svgLayers = Array.from(container.querySelectorAll('.roof-layer[data-layer]'));

    const activateTab = (nextTab, moveFocus = false) => {
      const targetId = nextTab.dataset.panel;
      const layerKey = nextTab.dataset.layerTarget;

      tabs.forEach((tab) => {
        const isSelected = tab === nextTab;
        tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        tab.tabIndex = isSelected ? 0 : -1;
      });

      panels.forEach((panel) => {
        const isTarget = panel.id === targetId;
        if (isTarget) {
          panel.removeAttribute('hidden');
          panel.tabIndex = 0;
        } else {
          panel.setAttribute('hidden', '');
          panel.removeAttribute('tabindex');
        }
      });

      if (layerKey && svgLayers.length) {
        svgLayers.forEach((layer) => {
          layer.dataset.active = layer.dataset.layer === layerKey ? 'true' : 'false';
        });
      }

      if (moveFocus) {
        nextTab.focus();
      }
    };

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => activateTab(tab, false));
      tab.addEventListener('keydown', (e) => {
        const idx = tabs.indexOf(tab);
        let nextIdx = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;

        if (nextIdx !== null) {
          e.preventDefault();
          activateTab(tabs[nextIdx], true);
        }
      });
    });

    svgLayers.forEach((layer) => {
      layer.addEventListener('click', () => {
        const matchingTab = tabs.find((t) => t.dataset.layerTarget === layer.dataset.layer);
        if (matchingTab) activateTab(matchingTab, false);
      });
    });
  });

  /* ------------------------------------------------------------------------
     3. Contact Page Service Preselect & Quick-Pick Chips
     ------------------------------------------------------------------------ */
  const serviceSelect = document.getElementById('service');
  const serviceChips = Array.from(document.querySelectorAll('.service-chip[data-service-val]'));

  const syncChipsFromSelect = () => {
    if (!serviceSelect || !serviceChips.length) return;
    serviceChips.forEach((chip) => {
      chip.setAttribute(
        'aria-pressed',
        chip.dataset.serviceVal === serviceSelect.value ? 'true' : 'false'
      );
    });
  };

  const preselectedService = new URLSearchParams(window.location.search).get('service');
  if (preselectedService && serviceSelect) {
    for (const opt of serviceSelect.options) {
      if (opt.value.toLowerCase() === preselectedService.toLowerCase()) {
        serviceSelect.value = opt.value;
        break;
      }
    }
    syncChipsFromSelect();
  }

  if (serviceSelect && serviceChips.length) {
    serviceChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        serviceSelect.value = chip.dataset.serviceVal || '';
        serviceSelect.dispatchEvent(new Event('change', { bubbles: true }));
        syncChipsFromSelect();
      });
    });
    serviceSelect.addEventListener('change', syncChipsFromSelect);
  }

  /* ------------------------------------------------------------------------
     4. Accessible Form Validation (:user-invalid + aria-invalid + live region)
     ------------------------------------------------------------------------ */
  const forms = document.querySelectorAll('form[data-inspection-form]');
  if (!forms.length) return;

  const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const isFieldUserInvalid = (el) => {
    if (supportsUserInvalid) return el.matches(':user-invalid');
    return el.classList.contains('user-invalid-fallback');
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.('input:not([type="file"]):not([type="hidden"]), select, textarea')) return;
    const invalid = isFieldUserInvalid(el);
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  if (!supportsUserInvalid) {
    document.addEventListener(
      'invalid',
      (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        dirtyState.set(input, { hasInteracted: true, hasBlurred: true });
        input.classList.toggle('user-invalid-fallback', !input.validity.valid);
      },
      true
    );
    document.addEventListener('input', (e) => {
      const input = e.target;
      if (!input.checkValidity) return;
      const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      dirtyState.set(input, state);
      if (state.hasBlurred) {
        input.classList.toggle('user-invalid-fallback', !input.validity.valid);
      }
    });
    document.addEventListener(
      'blur',
      (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(input, state);
        if (state.hasInteracted) {
          input.classList.toggle('user-invalid-fallback', !input.validity.valid);
        }
      },
      true
    );
  }

  document.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));
  document.addEventListener('blur', (e) => syncAria(e.target, true), true);
  document.addEventListener('input', (e) => {
    if (e.target.hasAttribute('aria-invalid')) syncAria(e.target);
  });
  document.addEventListener('change', (e) => syncAria(e.target, true), true);
  document.addEventListener(
    'invalid',
    (e) => {
      announced.add(e.target);
      syncAria(e.target);
    },
    true
  );

  /* ------------------------------------------------------------------------
     5. Inspection Request Form Submission & Photo Thumbnails
     ------------------------------------------------------------------------ */
  forms.forEach((form) => {
    const statusEl = form.querySelector('.form-status');
    const submitBtn = form.querySelector('button[type="submit"]');
    const photoInput = form.querySelector('input[type="file"]');
    const photoNote = document.getElementById('photo-selected-note');
    const previewGrid = document.getElementById('photo-preview-grid');
    let previewUrls = [];

    const clearPhotoPreviews = () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
      previewUrls = [];
      if (previewGrid) previewGrid.innerHTML = '';
    };

    if (photoInput && photoNote) {
      photoInput.addEventListener('change', () => {
        clearPhotoPreviews();
        const files = Array.from(photoInput.files || []);
        if (!files.length) {
          photoNote.textContent = '';
          return;
        }
        const names = files.map((f) => `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`);
        photoNote.textContent = `Selected: ${names.join(', ')}`;

        if (previewGrid) {
          files.slice(0, 6).forEach((file) => {
            if (!file.type.startsWith('image/')) return;
            const url = URL.createObjectURL(file);
            previewUrls.push(url);
            const img = document.createElement('img');
            img.src = url;
            img.alt = `Selected roof photo: ${file.name}`;
            img.className = 'photo-preview-thumb';
            previewGrid.appendChild(img);
          });
        }
      });
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const trap = form.querySelector('input[name="website_url"]');
      if (trap && trap.value.trim() !== '') {
        return;
      }

      const controls = Array.from(form.elements).filter((el) =>
        el.matches?.('input:not([type="file"]):not([type="hidden"]), select, textarea')
      );
      let firstInvalid = null;
      for (const ctrl of controls) {
        if (!ctrl.checkValidity()) {
          if (!supportsUserInvalid) ctrl.classList.add('user-invalid-fallback');
          announced.add(ctrl);
          ctrl.setAttribute('aria-invalid', 'true');
          linkError(ctrl, true);
          flagged.add(ctrl);
          if (!firstInvalid) firstInvalid = ctrl;
        } else {
          syncAria(ctrl);
        }
      }

      if (firstInvalid) {
        firstInvalid.focus();
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = 'form-status is-error';
          statusEl.textContent = 'Please check the highlighted required fields before submitting.';
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalText = submitBtn.textContent;
        submitBtn.textContent = 'Sending request...';
      }

      const formData = new FormData(form);
      const endpoint = form.getAttribute('action') || 'send-lead.php';
      const isStaticPreviewHost =
        window.location.hostname.endsWith('github.io') ||
        window.location.hostname.endsWith('netlify.app') ||
        window.location.hostname.endsWith('pages.dev');

      const showStaticPreviewSuccess = () => {
        const nameVal = String(formData.get('full_name') || '').trim();
        const phoneVal = String(formData.get('phone') || '').trim();
        const emailVal = String(formData.get('email') || '').trim();
        const serviceVal = String(formData.get('service') || '').trim();
        const addrVal = String(formData.get('property_address') || '').trim();
        const msgVal = String(formData.get('message') || '').trim();
        const subject = encodeURIComponent(`Free Inspection Request: ${serviceVal} - ${nameVal}`);
        const body = encodeURIComponent(
          `Name: ${nameVal}\nPhone: ${phoneVal}\nEmail: ${emailVal}\nService: ${serviceVal}\nProperty Address: ${addrVal}\nMessage: ${msgVal || 'None'}`
        );
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = 'form-status is-success';
          statusEl.innerHTML = '';
          const p = document.createElement('p');
          p.textContent =
            'Staging preview mode: Form details validated! Live server email delivery activates when deployed on Hostinger (PHP). You can also send this request directly by email or call (575) 405-1053.';
          const mailLink = document.createElement('a');
          mailLink.href = `mailto:diego@qualityroofingrestoration.com?subject=${subject}&body=${body}`;
          mailLink.className = 'btn btn-outline';
          mailLink.style.marginTop = '0.75rem';
          mailLink.textContent = 'Open in Email App';
          statusEl.append(p, mailLink);
        }
        form.reset();
        syncChipsFromSelect();
        if (photoNote) photoNote.textContent = '';
        clearPhotoPreviews();
        controls.forEach((el) => {
          el.classList.remove('user-invalid-fallback');
          syncAria(el);
        });
      };

      if (isStaticPreviewHost) {
        showStaticPreviewSuccess();
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = submitBtn.dataset.originalText || 'Request Free Inspection';
        }
        return;
      }

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          body: formData,
        });

        if ((res.status === 404 || res.status === 405) && endpoint === 'send-lead.php') {
          showStaticPreviewSuccess();
          return;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const payload = await res.json().catch(() => ({ ok: true }));
        if (payload.ok === false) {
          throw new Error(payload.error || 'Submission failed');
        }

        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = 'form-status is-success';
          statusEl.textContent =
            'Inspection request received for Quality Roofing Restoration LLC. You can also call (575) 405-1053 during business hours (Mon–Fri 7:00 AM–6:00 PM, Sat 9:00 AM–3:00 PM).';
        }
        form.reset();
        syncChipsFromSelect();
        if (photoNote) photoNote.textContent = '';
        clearPhotoPreviews();
        controls.forEach((el) => {
          el.classList.remove('user-invalid-fallback');
          syncAria(el);
        });
      } catch (_) {
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = 'form-status is-error';
          statusEl.textContent =
            'We could not submit the form automatically right now. Please call (575) 405-1053 or email diego@qualityroofingrestoration.com directly.';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = submitBtn.dataset.originalText || 'Request Free Inspection';
        }
      }
    });
  });
})();
