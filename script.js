/* ============================================================
   OCR Web — Main JavaScript
   Handles: Image upload, OCR processing (Tesseract.js),
            UI interactions, clipboard, download, animations
   ============================================================ */

(function () {
  'use strict';

  /* ----- DOM References ----- */
  const DOM = {
    // Navigation
    navbar: document.getElementById('navbar'),
    navToggle: document.getElementById('nav-toggle'),
    navLinks: document.getElementById('nav-links'),

    // Upload
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    imagePreview: document.getElementById('image-preview'),
    previewImg: document.getElementById('preview-img'),
    removeImageBtn: document.getElementById('remove-image'),

    // OCR Controls
    languageSelect: document.getElementById('language-select'),
    extractBtn: document.getElementById('extract-btn'),
    btnText: document.querySelector('.btn-text'),
    spinner: document.querySelector('.spinner'),

    // Progress
    progressContainer: document.getElementById('progress-container'),
    progressFill: document.getElementById('progress-fill'),
    progressPercent: document.getElementById('progress-percent'),
    progressStatus: document.getElementById('progress-status-text'),

    // Result
    resultBody: document.getElementById('result-body'),
    emptyState: document.getElementById('empty-state'),
    resultTextarea: document.getElementById('result-textarea'),
    resultMeta: document.getElementById('result-meta'),
    charCount: document.getElementById('char-count'),
    wordCount: document.getElementById('word-count'),

    // Action Buttons
    copyBtn: document.getElementById('copy-btn'),
    downloadBtn: document.getElementById('download-btn'),
    clearBtn: document.getElementById('clear-btn'),

    // Toast
    toastContainer: document.getElementById('toast-container'),

    // Scroll elements
    scrollRevealElements: document.querySelectorAll('.reveal'),
  };

  /* ----- State ----- */
  let currentFile = null;
  let isProcessing = false;

  /* ============================================================
     NAVIGATION
     ============================================================ */

  /** Handle navbar scroll effect */
  function handleNavbarScroll() {
    if (window.scrollY > 50) {
      DOM.navbar.classList.add('scrolled');
    } else {
      DOM.navbar.classList.remove('scrolled');
    }
  }

  /** Toggle mobile navigation menu */
  function toggleMobileNav() {
    DOM.navToggle.classList.toggle('active');
    DOM.navLinks.classList.toggle('open');
    document.body.style.overflow = DOM.navLinks.classList.contains('open') ? 'hidden' : '';
  }

  /** Close mobile nav on link click */
  function closeMobileNav() {
    DOM.navToggle.classList.remove('active');
    DOM.navLinks.classList.remove('open');
    document.body.style.overflow = '';
  }

  /* ============================================================
     SMOOTH SCROLLING
     ============================================================ */

  /** Smooth scroll to an element by its ID */
  function smoothScrollTo(targetId) {
    const element = document.getElementById(targetId);
    if (element) {
      const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height'));
      const top = element.getBoundingClientRect().top + window.scrollY - navHeight - 20;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }

  /* ============================================================
     FILE HANDLING (Drag & Drop + Click Upload)
     ============================================================ */

  /** Handle drag events for the drop zone */
  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    DOM.dropZone.classList.add('drag-over');
  }

  function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    DOM.dropZone.classList.remove('drag-over');
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    DOM.dropZone.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processFile(files[0]);
    }
  }

  /** Handle file input change */
  function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
      processFile(files[0]);
    }
  }

  /** Validate and process the selected file */
  function processFile(file) {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/bmp', 'image/webp', 'image/tiff'];

    if (!validTypes.includes(file.type)) {
      showToast('Invalid file type. Please upload an image (PNG, JPG, GIF, BMP, WebP, TIFF).', 'error');
      return;
    }

    // Max 10MB
    if (file.size > 10 * 1024 * 1024) {
      showToast('File is too large. Maximum size is 10MB.', 'error');
      return;
    }

    currentFile = file;
    displayPreview(file);
    DOM.extractBtn.disabled = false;
    showToast('Image loaded successfully!', 'success');
  }

  /** Display image preview */
  function displayPreview(file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      DOM.previewImg.src = e.target.result;
      DOM.previewImg.alt = `Preview of uploaded image: ${file.name}`;
      DOM.imagePreview.classList.add('active');
    };
    reader.readAsDataURL(file);
  }

  /** Remove the current image */
  function removeImage() {
    currentFile = null;
    DOM.previewImg.src = '';
    DOM.imagePreview.classList.remove('active');
    DOM.fileInput.value = '';
    DOM.extractBtn.disabled = true;
    resetProgress();
  }

  /* ============================================================
     OCR PROCESSING (Tesseract.js)
     ============================================================ */

  /** Start OCR extraction */
  async function startOCR() {
    if (!currentFile || isProcessing) return;

    isProcessing = true;
    DOM.extractBtn.classList.add('loading');
    DOM.extractBtn.disabled = true;
    showProgress();

    try {
      updateProgress(5, 'Initializing OCR engine...');

      const language = DOM.languageSelect.value;

      /* Use Tesseract.js to recognize text */
      const result = await Tesseract.recognize(currentFile, language, {
        logger: (info) => {
          if (info.status === 'recognizing text') {
            const percent = Math.round(info.progress * 100);
            updateProgress(percent, 'Recognizing text...');
          } else if (info.status === 'loading language traineddata') {
            const percent = Math.round(info.progress * 50);
            updateProgress(percent, 'Loading language data...');
          } else if (info.status) {
            updateProgress(null, capitalizeFirst(info.status) + '...');
          }
        },
      });

      updateProgress(100, 'Complete!');

      const text = result.data.text.trim();

      if (text.length === 0) {
        showResult('');
        showToast('No text was detected in the image. Try a clearer image.', 'info');
      } else {
        showResult(text);
        showToast(`Extracted ${text.length} characters successfully!`, 'success');
      }
    } catch (error) {
      console.error('OCR Error:', error);
      showToast('OCR processing failed. Please try again.', 'error');
      resetProgress();
    } finally {
      isProcessing = false;
      DOM.extractBtn.classList.remove('loading');
      DOM.extractBtn.disabled = !currentFile;
    }
  }

  /* ============================================================
     PROGRESS BAR
     ============================================================ */

  function showProgress() {
    DOM.progressContainer.classList.add('active');
    updateProgress(0, 'Preparing...');
  }

  function updateProgress(percent, statusText) {
    if (percent !== null) {
      DOM.progressFill.style.width = percent + '%';
      DOM.progressPercent.textContent = percent + '%';
    }
    if (statusText) {
      DOM.progressStatus.textContent = statusText;
    }
  }

  function resetProgress() {
    DOM.progressContainer.classList.remove('active');
    DOM.progressFill.style.width = '0%';
    DOM.progressPercent.textContent = '0%';
    DOM.progressStatus.textContent = 'Preparing...';
  }

  /* ============================================================
     RESULT DISPLAY
     ============================================================ */

  function showResult(text) {
    DOM.emptyState.style.display = 'none';
    DOM.resultTextarea.style.display = 'block';
    DOM.resultMeta.style.display = 'flex';
    DOM.resultTextarea.value = text;

    // Update character and word count
    updateCounts(text);
  }

  function updateCounts(text) {
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    DOM.charCount.textContent = `${chars.toLocaleString()} characters`;
    DOM.wordCount.textContent = `${words.toLocaleString()} words`;
  }

  function clearResult() {
    DOM.emptyState.style.display = 'flex';
    DOM.resultTextarea.style.display = 'none';
    DOM.resultMeta.style.display = 'none';
    DOM.resultTextarea.value = '';
    resetProgress();
  }

  /* ============================================================
     CLIPBOARD & DOWNLOAD
     ============================================================ */

  /** Copy text to clipboard */
  async function copyToClipboard() {
    const text = DOM.resultTextarea.value;
    if (!text) {
      showToast('No text to copy.', 'info');
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      DOM.copyBtn.classList.add('copied');
      DOM.copyBtn.innerHTML = '<span>✓</span> Copied!';
      showToast('Text copied to clipboard!', 'success');

      setTimeout(() => {
        DOM.copyBtn.classList.remove('copied');
        DOM.copyBtn.innerHTML = '<span>📋</span> Copy';
      }, 2000);
    } catch {
      // Fallback for older browsers
      DOM.resultTextarea.select();
      document.execCommand('copy');
      showToast('Text copied to clipboard!', 'success');
    }
  }

  /** Download result as .txt file */
  function downloadResult() {
    const text = DOM.resultTextarea.value;
    if (!text) {
      showToast('No text to download.', 'info');
      return;
    }

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    // Generate filename from original image name
    const baseName = currentFile ? currentFile.name.replace(/\.[^/.]+$/, '') : 'ocr-result';
    a.download = `${baseName}_ocr.txt`;

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('Text file downloaded!', 'success');
  }

  /* ============================================================
     TOAST NOTIFICATIONS
     ============================================================ */

  /**
   * Show a toast notification
   * @param {string} message - The toast message
   * @param {'success' | 'error' | 'info'} type - Toast type
   */
  function showToast(message, type = 'info') {
    const icons = {
      success: '✅',
      error: '❌',
      info: 'ℹ️',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type]}</span> ${message}`;
    DOM.toastContainer.appendChild(toast);

    // Auto-remove after 4 seconds
    setTimeout(() => {
      toast.classList.add('hiding');
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  /* ============================================================
     SCROLL REVEAL ANIMATION
     ============================================================ */

  function handleScrollReveal() {
    DOM.scrollRevealElements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      if (rect.top < windowHeight * 0.85) {
        el.classList.add('visible');
      }
    });
  }

  /* ============================================================
     HELPER FUNCTIONS
     ============================================================ */

  function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /* ============================================================
     EVENT LISTENERS
     ============================================================ */

  function init() {
    // Scroll events
    window.addEventListener('scroll', handleNavbarScroll, { passive: true });
    window.addEventListener('scroll', handleScrollReveal, { passive: true });

    // Navigation
    DOM.navToggle.addEventListener('click', toggleMobileNav);
    DOM.navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', (e) => {
        closeMobileNav();
        const href = link.getAttribute('href');
        if (href && href.startsWith('#')) {
          e.preventDefault();
          smoothScrollTo(href.substring(1));
        }
      });
    });

    // Smooth scroll for all anchor links pointing to sections
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', function (e) {
        const targetId = this.getAttribute('href').substring(1);
        if (targetId) {
          e.preventDefault();
          smoothScrollTo(targetId);
        }
      });
    });

    // Drop Zone
    DOM.dropZone.addEventListener('dragover', handleDragOver);
    DOM.dropZone.addEventListener('dragleave', handleDragLeave);
    DOM.dropZone.addEventListener('drop', handleDrop);
    DOM.dropZone.addEventListener('click', () => DOM.fileInput.click());

    // File Input
    DOM.fileInput.addEventListener('change', handleFileSelect);

    // Remove Image
    DOM.removeImageBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeImage();
    });

    // Extract Button
    DOM.extractBtn.addEventListener('click', startOCR);

    // Action Buttons
    DOM.copyBtn.addEventListener('click', copyToClipboard);
    DOM.downloadBtn.addEventListener('click', downloadResult);
    DOM.clearBtn.addEventListener('click', clearResult);

    // Live character/word count on textarea edit
    DOM.resultTextarea.addEventListener('input', () => {
      updateCounts(DOM.resultTextarea.value);
    });

    // Initial calls
    handleNavbarScroll();
    handleScrollReveal();
  }

  /* ----- Boot ----- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
