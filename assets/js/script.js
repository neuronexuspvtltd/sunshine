/**
 * Sunshine Aluminium And Steel — Main Client Script
 * Lightweight, accessible vanilla JS for navigation, gallery, lightbox, and contact form.
 */

(function () {
  'use strict';

  /* --------------------------------------------------------------------------
     0. Page Loading Overlay (Official Logo Preloader)
     -------------------------------------------------------------------------- */
  const pageLoader = document.getElementById('page-loader');
  if (pageLoader) {
    if (document.documentElement.classList.contains('skip-loader')) {
      if (pageLoader.parentNode) pageLoader.parentNode.removeChild(pageLoader);
    } else {
      try {
        sessionStorage.setItem('sunshine_loaded', '1');
      } catch (e) {
        // Ignore storage restrictions
      }
      const startTime = Date.now();
      const minVisibleMs = 1600;
      let dismissed = false;

      const hideLoader = () => {
        if (dismissed) return;
        dismissed = true;
        pageLoader.classList.add('is-hidden');
        pageLoader.setAttribute('aria-hidden', 'true');
        setTimeout(() => {
          if (pageLoader.parentNode) {
            pageLoader.parentNode.removeChild(pageLoader);
          }
        }, 680);
      };

      const scheduleHide = () => {
        const elapsed = Date.now() - startTime;
        const wait = Math.max(0, minVisibleMs - elapsed);
        setTimeout(hideLoader, wait);
      };

      if (document.readyState === 'complete') {
        scheduleHide();
      } else {
        window.addEventListener('load', scheduleHide, { once: true });
      }

      // Safety fallback so slow external assets never trap the user
      setTimeout(hideLoader, 4000);
    }
  }

  /* --------------------------------------------------------------------------
     1. Desktop Services Dropdown
     -------------------------------------------------------------------------- */
  const dropdownItem = document.querySelector('.nav-item--dropdown');
  const dropdownTrigger = document.querySelector('.nav-dropdown-trigger');

  if (dropdownItem && dropdownTrigger) {
    const closeDropdown = () => {
      dropdownItem.classList.remove('is-open');
      dropdownTrigger.setAttribute('aria-expanded', 'false');
    };

    dropdownTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      const isOpen = dropdownItem.classList.toggle('is-open');
      dropdownTrigger.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', (e) => {
      if (!dropdownItem.contains(e.target)) {
        closeDropdown();
      }
    });

    dropdownItem.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDropdown();
        dropdownTrigger.focus();
      }
    });
  }

  /* --------------------------------------------------------------------------
     2. Mobile Navigation Drawer (<dialog>)
     -------------------------------------------------------------------------- */
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const drawerClose = document.getElementById('drawer-close');

  if (menuToggle && mobileDrawer) {
    const openDrawer = () => {
      if (typeof mobileDrawer.showModal === 'function') {
        mobileDrawer.showModal();
      } else {
        mobileDrawer.setAttribute('open', '');
      }
      menuToggle.setAttribute('aria-expanded', 'true');
    };

    const closeDrawer = () => {
      if (typeof mobileDrawer.close === 'function') {
        mobileDrawer.close();
      } else {
        mobileDrawer.removeAttribute('open');
      }
    };

    menuToggle.addEventListener('click', openDrawer);
    if (drawerClose) drawerClose.addEventListener('click', closeDrawer);

    mobileDrawer.addEventListener('close', () => {
      menuToggle.setAttribute('aria-expanded', 'false');
    });

    // Close drawer automatically when a navigation link is selected
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeDrawer());
    });
  }

  /* --------------------------------------------------------------------------
     3. Native <dialog closedby="any"> Fallback for Safari / Older Browsers
     -------------------------------------------------------------------------- */
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutsideDialog(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutsideDialog(e, dialog)) {
          dialog.close();
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     3b. Horizontal Card Sliders (Mobile Only — Manual Controls)
     -------------------------------------------------------------------------- */
  const setupHorizontalSlider = (sliderId, prevId, nextId) => {
    const slider = document.getElementById(sliderId);
    const prevBtn = document.getElementById(prevId);
    const nextBtn = document.getElementById(nextId);
    if (!slider || !prevBtn || !nextBtn) return;

    const getScrollStep = () => {
      const card = slider.querySelector('.service-card, .feature-card');
      return card ? card.getBoundingClientRect().width + 20 : 320;
    };

    prevBtn.addEventListener('click', () => {
      slider.scrollBy({ left: -getScrollStep(), behavior: 'smooth' });
    });

    nextBtn.addEventListener('click', () => {
      slider.scrollBy({ left: getScrollStep(), behavior: 'smooth' });
    });
  };

  setupHorizontalSlider('service-slider', 'service-prev', 'service-next');
  setupHorizontalSlider('why-slider', 'why-prev', 'why-next');

  /* --------------------------------------------------------------------------
     3c. Four-Step Work Process Seamless Infinite Loop (Mobile Only)
     -------------------------------------------------------------------------- */
  const processSlider = document.getElementById('process-slider');
  if (processSlider && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const mobileMQ = window.matchMedia('(max-width: 639px)');
    const realCards = Array.from(processSlider.querySelectorAll('.step-card'));
    const totalReal = realCards.length;

    // Clone first card for seamless forward-only looping on mobile (hidden on desktop via CSS)
    if (totalReal > 1 && !processSlider.querySelector('[data-clone="true"]')) {
      const firstClone = realCards[0].cloneNode(true);
      firstClone.setAttribute('data-clone', 'true');
      firstClone.setAttribute('aria-hidden', 'true');
      processSlider.appendChild(firstClone);
    }

    let timer = null;
    let paused = false;
    let currentIdx = 0;

    const instantResetToStart = () => {
      const prevBehavior = processSlider.style.scrollBehavior;
      processSlider.style.scrollBehavior = 'auto';
      processSlider.scrollLeft = 0;
      // Force reflow so browser applies instant jump before restoring smooth behavior
      void processSlider.offsetWidth;
      processSlider.style.scrollBehavior = prevBehavior;
      currentIdx = 0;
    };

    const advanceProcess = () => {
      if (paused || !mobileMQ.matches) return;
      const cardWidth = processSlider.clientWidth;
      if (!cardWidth) return;

      // Sync index with manual swipes
      currentIdx = Math.round(processSlider.scrollLeft / cardWidth);
      if (currentIdx >= totalReal) {
        instantResetToStart();
      }

      currentIdx += 1;
      processSlider.scrollTo({ left: currentIdx * cardWidth, behavior: 'smooth' });

      // Wait until the smooth slide lands on cloned Step 01, then snap invisibly to real Step 01
      if (currentIdx === totalReal) {
        setTimeout(() => {
          if (mobileMQ.matches && currentIdx === totalReal) {
            instantResetToStart();
          }
        }, 700);
      }
    };

    const startAuto = () => {
      if (!timer) timer = setInterval(advanceProcess, 3200);
    };

    const stopAuto = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      currentIdx = 0;
      processSlider.scrollLeft = 0;
    };

    processSlider.addEventListener('touchstart', () => { paused = true; }, { passive: true });
    processSlider.addEventListener('touchend', () => {
      setTimeout(() => {
        const cardWidth = processSlider.clientWidth;
        if (cardWidth) {
          currentIdx = Math.round(processSlider.scrollLeft / cardWidth);
          if (currentIdx >= totalReal) instantResetToStart();
        }
        paused = false;
      }, 1500);
    }, { passive: true });
    processSlider.addEventListener('pointerenter', () => { paused = true; });
    processSlider.addEventListener('pointerleave', () => { paused = false; });

    if (mobileMQ.matches) startAuto();
    mobileMQ.addEventListener('change', (e) => {
      if (e.matches) startAuto();
      else stopAuto();
    });
  }

  /* --------------------------------------------------------------------------
     4. Gallery Category Filtering & Lightbox
     -------------------------------------------------------------------------- */
  const filterBtns = document.querySelectorAll('.filter-btn[data-filter]');
  const galleryItems = Array.from(document.querySelectorAll('.gallery-item[data-category]'));
  const galleryStatus = document.getElementById('gallery-status');

  if (filterBtns.length && galleryItems.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-filter');
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));

        let visibleCount = 0;
        galleryItems.forEach((item) => {
          const match = filter === 'all' || item.getAttribute('data-category') === filter;
          item.hidden = !match;
          if (match) visibleCount += 1;
        });

        if (galleryStatus) {
          galleryStatus.textContent = `Showing ${visibleCount} ${visibleCount === 1 ? 'image' : 'images'}.`;
        }
      });
    });
  }

  const lightbox = document.getElementById('gallery-lightbox');
  if (lightbox && galleryItems.length) {
    const lbImg = document.getElementById('lightbox-img');
    const lbTitle = document.getElementById('lightbox-title');
    const lbCaption = document.getElementById('lightbox-caption');
    const lbClose = document.getElementById('lightbox-close');
    const lbPrev = document.getElementById('lightbox-prev');
    const lbNext = document.getElementById('lightbox-next');

    let currentVisibleTriggers = [];
    let currentIndex = 0;

    const getVisibleTriggers = () =>
      galleryItems
        .filter((item) => !item.hidden)
        .map((item) => item.querySelector('.gallery-trigger'))
        .filter(Boolean);

    const renderLightboxItem = (index) => {
      const trigger = currentVisibleTriggers[index];
      if (!trigger) return;
      const img = trigger.querySelector('img');
      const title = trigger.getAttribute('data-title') || img.alt;
      const caption = trigger.getAttribute('data-caption') || '';

      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt;
      lbTitle.textContent = title;
      lbCaption.textContent = caption;
      currentIndex = index;
    };

    galleryItems.forEach((item) => {
      const trigger = item.querySelector('.gallery-trigger');
      if (!trigger) return;
      trigger.addEventListener('click', () => {
        currentVisibleTriggers = getVisibleTriggers();
        const idx = currentVisibleTriggers.indexOf(trigger);
        renderLightboxItem(idx >= 0 ? idx : 0);
        if (typeof lightbox.showModal === 'function') {
          lightbox.showModal();
        }
      });
    });

    if (lbClose) lbClose.addEventListener('click', () => lightbox.close());

    if (lbPrev) {
      lbPrev.addEventListener('click', () => {
        if (!currentVisibleTriggers.length) return;
        const nextIdx = (currentIndex - 1 + currentVisibleTriggers.length) % currentVisibleTriggers.length;
        renderLightboxItem(nextIdx);
      });
    }

    if (lbNext) {
      lbNext.addEventListener('click', () => {
        if (!currentVisibleTriggers.length) return;
        const nextIdx = (currentIndex + 1) % currentVisibleTriggers.length;
        renderLightboxItem(nextIdx);
      });
    }

    lightbox.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' && lbPrev) lbPrev.click();
      if (e.key === 'ArrowRight' && lbNext) lbNext.click();
    });
  }

  /* --------------------------------------------------------------------------
     5. Contact Enquiry Form — Validation & Serverless API Submission
     -------------------------------------------------------------------------- */
  const enquiryForm = document.getElementById('enquiry-form');
  if (enquiryForm) {
    const statusBox = document.getElementById('form-status');
    const submitBtn = document.getElementById('submit-btn');

    const fields = Array.from(enquiryForm.querySelectorAll('input[required], select[required], textarea[required]'));

    const setFieldError = (field, message) => {
      const errorId = field.getAttribute('data-error');
      const errorEl = errorId ? document.getElementById(errorId) : null;
      if (message) {
        field.setAttribute('aria-invalid', 'true');
        if (errorEl) errorEl.textContent = message;
      } else {
        field.removeAttribute('aria-invalid');
        if (errorEl) errorEl.textContent = '';
      }
    };

    const validateField = (field) => {
      const val = field.value.trim();
      if (!val) {
        setFieldError(field, 'This field is required.');
        return false;
      }
      if (field.name === 'phone') {
        const digits = val.replace(/\D/g, '');
        if (digits.length < 10 || digits.length > 13) {
          setFieldError(field, 'Please enter a valid 10-digit mobile number.');
          return false;
        }
      }
      if (field.name === 'message' && val.length < 10) {
        setFieldError(field, 'Please provide at least 10 characters about your requirement.');
        return false;
      }
      setFieldError(field, '');
      return true;
    };

    fields.forEach((field) => {
      field.addEventListener('blur', () => {
        if (field.value.trim() !== '') {
          validateField(field);
        }
      });
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true') {
          validateField(field);
        }
      });
    });

    enquiryForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      let firstInvalid = null;
      fields.forEach((field) => {
        const valid = validateField(field);
        if (!valid && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      if (statusBox) {
        statusBox.hidden = true;
        statusBox.className = 'form-status';
        statusBox.textContent = '';
      }

      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending Enquiry...';

      try {
        const formData = new FormData(enquiryForm);
        const payload = Object.fromEntries(formData.entries());
        const response = await fetch(enquiryForm.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const result = await response.json();

        if (statusBox) {
          statusBox.hidden = false;
          if (response.ok && result.success) {
            statusBox.classList.add('form-status--success');
            statusBox.textContent = result.message;
            enquiryForm.reset();
          } else {
            statusBox.classList.add('form-status--error');
            statusBox.textContent = result.message || 'Unable to submit your enquiry. Please call or WhatsApp us directly.';
          }
        }
      } catch (err) {
        if (statusBox) {
          statusBox.hidden = false;
          statusBox.classList.add('form-status--error');
          statusBox.textContent =
            'Unable to reach the enquiry server right now. Please call +91 9158284048 or message us on WhatsApp.';
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }
})();
