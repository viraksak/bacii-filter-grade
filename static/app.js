/**
 * Bac ii filter by SAK — Client Application
 */

(function () {
  'use strict';

  // Application State
  const state = {
    sourceMode: 'pdf', // 'pdf' or 'images'
    pdfFiles: [],
    selectedPdf: null,
    imageBatchId: null,
    batchImages: [],
    currentJobId: null,
    eventSource: null,
    startTime: null,
    timerInterval: null,
    results: [],
    activeTab: 'all', // 'all', 'science', 'social'
    searchFilter: '',
    tableFilterText: '',
    stats: {
      total: 0,
      passed: 0,
      science: 0,
      social: 0,
      grades: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 },
    },
  };

  // DOM Elements
  const elements = {
    // Theme
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIcon: document.getElementById('theme-icon'),
    ocrStatusText: document.getElementById('ocr-status-text'),

    // Source Switcher & Document
    sourceModeTabs: document.querySelectorAll('.source-mode-tab'),
    pdfSourcePanel: document.getElementById('pdf-source-panel'),
    imagesSourcePanel: document.getElementById('images-source-panel'),
    pageRangeSection: document.getElementById('pagerange-section'),
    pdfSelect: document.getElementById('pdf-select'),
    uploadDropzone: document.getElementById('upload-dropzone'),
    pdfFileInput: document.getElementById('pdf-file-input'),
    selectedDocMeta: document.getElementById('selected-doc-meta'),
    docMetaName: document.getElementById('doc-meta-name'),
    docMetaPages: document.getElementById('doc-meta-pages'),

    // Images / Facebook
    fbUrlInput: document.getElementById('fb-url-input'),
    fetchFbBtn: document.getElementById('fetch-fb-btn'),
    fbFetchStatus: document.getElementById('fb-fetch-status'),
    fbBookmarkletLink: document.getElementById('fb-bookmarklet-link'),
    copyBookmarkletBtn: document.getElementById('copy-bookmarklet-btn'),
    imageUploadDropzone: document.getElementById('image-upload-dropzone'),
    imageFileInput: document.getElementById('image-file-input'),
    imageBatchPreview: document.getElementById('image-batch-preview'),
    imageBatchCount: document.getElementById('image-batch-count'),
    downloadImagesBtn: document.getElementById('download-images-btn'),
    clearImagesBtn: document.getElementById('clear-images-btn'),
    imageThumbGrid: document.getElementById('image-thumb-grid'),

    // Filter & Search
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    presetPills: document.querySelectorAll('.preset-pill'),

    // Page Range
    pageModeRadios: document.querySelectorAll('input[name="page-mode"]'),
    customPageInputWrap: document.getElementById('custom-page-input-wrap'),
    pageRangeInput: document.getElementById('page-range-input'),
    pageInputLabel: document.getElementById('page-input-label'),
    allPagesDesc: document.getElementById('all-pages-desc'),

    // Action buttons
    startBtn: document.getElementById('start-btn'),
    cancelBtn: document.getElementById('cancel-btn'),

    // Progress
    progressCard: document.getElementById('progress-card'),
    progressTitle: document.getElementById('progress-title'),
    progressSubtitle: document.getElementById('progress-subtitle'),
    progressPercent: document.getElementById('progress-percent'),
    progressBarFill: document.getElementById('progress-bar-fill'),
    timeElapsed: document.getElementById('time-elapsed'),
    liveFoundCount: document.getElementById('live-found-count'),
    toggleLogsBtn: document.getElementById('toggle-logs-btn'),
    terminalLog: document.getElementById('terminal-log'),
    logOutput: document.getElementById('log-output'),

    // Metrics
    metricTotalVal: document.getElementById('metric-total-val'),
    metricPassVal: document.getElementById('metric-pass-val'),
    metricScienceVal: document.getElementById('metric-science-val'),
    metricSocialVal: document.getElementById('metric-social-val'),

    // Grades
    countGradeA: document.getElementById('count-grade-a'),
    countGradeB: document.getElementById('count-grade-b'),
    countGradeC: document.getElementById('count-grade-c'),
    countGradeD: document.getElementById('count-grade-d'),
    countGradeE: document.getElementById('count-grade-e'),
    countGradeF: document.getElementById('count-grade-f'),

    // Table & Tabs
    streamTabs: document.querySelectorAll('.stream-tab'),
    tabBadgeAll: document.getElementById('tab-badge-all'),
    tabBadgeSci: document.getElementById('tab-badge-sci'),
    tabBadgeSoc: document.getElementById('tab-badge-soc'),
    tableSearchInput: document.getElementById('table-search-input'),
    tableBody: document.getElementById('table-body'),
    tableRowsInfo: document.getElementById('table-rows-info'),

    // Exports
    exportCsvBtn: document.getElementById('export-csv-btn'),
    exportExcelBtn: document.getElementById('export-excel-btn'),

    // Modal
    studentModal: document.getElementById('student-modal'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalBody: document.getElementById('modal-body'),
  };

  // ============================================================
  // INITIALIZATION
  // ============================================================
  async function init() {
    initTheme();
    setupEventListeners();
    initFbPostMessageBridge();
    await fetchSystemInfo();
  }

  function initTheme() {
    const savedTheme = localStorage.getItem('ckl_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    elements.themeIcon.textContent = savedTheme === 'dark' ? '🌙' : '☀️';
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('ckl_theme', next);
    elements.themeIcon.textContent = next === 'dark' ? '🌙' : '☀️';
  }

  async function fetchSystemInfo() {
    try {
      const res = await fetch('/api/info');
      const data = await res.json();

      state.pdfFiles = data.pdf_files || [];
      renderPdfDropdown();

      if (data.tesseract_installed) {
        elements.ocrStatusText.textContent = `OCR: Ready (${data.available_languages.join('+')})`;
      } else {
        elements.ocrStatusText.textContent = 'OCR: Not Found';
      }
    } catch (err) {
      console.error('Error fetching system info:', err);
      elements.ocrStatusText.textContent = 'Server Disconnected';
    }
  }

  function renderPdfDropdown() {
    elements.pdfSelect.innerHTML = '';
    if (state.pdfFiles.length === 0) {
      elements.pdfSelect.innerHTML = '<option value="">គ្មានឯកសារ PDF (Upload one below)</option>';
      return;
    }

    state.pdfFiles.forEach((file) => {
      const opt = document.createElement('option');
      opt.value = file.path;
      opt.textContent = `${file.name} (${file.pages} Pages, ${(file.size_bytes / (1024 * 1024)).toFixed(1)} MB)`;
      if (file.is_default) {
        opt.selected = true;
        state.selectedPdf = file;
      }
      elements.pdfSelect.appendChild(opt);
    });

    if (!state.selectedPdf && state.pdfFiles.length > 0) {
      state.selectedPdf = state.pdfFiles[0];
    }

    updateSelectedDocMeta();
  }

  function updateSelectedDocMeta() {
    if (!state.selectedPdf) return;
    elements.selectedDocMeta.classList.remove('hidden');
    elements.docMetaName.textContent = state.selectedPdf.name;
    elements.docMetaPages.textContent = `${state.selectedPdf.pages} Pages`;
    elements.allPagesDesc.textContent = `ទំព័រ ១ ដល់ ${state.selectedPdf.pages} (សរុប ${state.selectedPdf.pages} ទំព័រ)`;
  }

  function switchSourceMode(mode) {
    state.sourceMode = mode;
    elements.sourceModeTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.getAttribute('data-source') === mode);
    });
    if (mode === 'images') {
      elements.pdfSourcePanel.classList.add('hidden');
      elements.imagesSourcePanel.classList.remove('hidden');
      elements.pageRangeSection.classList.add('hidden');
    } else {
      elements.pdfSourcePanel.classList.remove('hidden');
      elements.imagesSourcePanel.classList.add('hidden');
      elements.pageRangeSection.classList.remove('hidden');
    }
  }

  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  function setupEventListeners() {
    // Theme toggle
    elements.themeToggleBtn.addEventListener('click', toggleTheme);

    // Source mode tabs
    elements.sourceModeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        switchSourceMode(tab.getAttribute('data-source'));
      });
    });

    // Facebook / URL fetch
    elements.fetchFbBtn.addEventListener('click', fetchFacebookImages);
    initBookmarklet();

    // Image dropzone upload
    elements.imageUploadDropzone.addEventListener('click', () => {
      elements.imageFileInput.click();
    });

    elements.imageUploadDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      elements.imageUploadDropzone.classList.add('dragover');
    });

    elements.imageUploadDropzone.addEventListener('dragleave', () => {
      elements.imageUploadDropzone.classList.remove('dragover');
    });

    elements.imageUploadDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      elements.imageUploadDropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleImagesUpload(e.dataTransfer.files);
      }
    });

    elements.imageFileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleImagesUpload(e.target.files);
        e.target.value = '';
      }
    });

    if (elements.downloadImagesBtn) {
      elements.downloadImagesBtn.addEventListener('click', downloadImageBatchZip);
    }
    elements.clearImagesBtn.addEventListener('click', clearImageBatch);

    // Clipboard Ctrl+V paste for images
    document.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const pastedFiles = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            pastedFiles.push(new File([blob], `pasted_${Date.now()}_${i}.${ext}`, { type: blob.type }));
          }
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        switchSourceMode('images');
        handleImagesUpload(pastedFiles);
      }
    });

    // Dropdown change
    elements.pdfSelect.addEventListener('change', (e) => {
      const path = e.target.value;
      state.selectedPdf = state.pdfFiles.find((f) => f.path === path) || null;
      updateSelectedDocMeta();
    });

    // Dropzone upload
    elements.uploadDropzone.addEventListener('click', () => {
      elements.pdfFileInput.click();
    });

    elements.uploadDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      elements.uploadDropzone.classList.add('dragover');
    });

    elements.uploadDropzone.addEventListener('dragleave', () => {
      elements.uploadDropzone.classList.remove('dragover');
    });

    elements.uploadDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      elements.uploadDropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleFileUpload(e.dataTransfer.files[0]);
      }
    });

    elements.pdfFileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleFileUpload(e.target.files[0]);
      }
    });

    // Clear search keyword
    elements.clearSearchBtn.addEventListener('click', () => {
      elements.searchInput.value = '';
      elements.presetPills.forEach((p) => p.classList.remove('active'));
    });

    // Preset pills
    elements.presetPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        elements.presetPills.forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        elements.searchInput.value = pill.getAttribute('data-search');
      });
    });

    // Page mode radios
    elements.pageModeRadios.forEach((radio) => {
      radio.addEventListener('change', () => {
        const mode = radio.value;
        if (mode === 'single') {
          elements.customPageInputWrap.classList.remove('hidden');
          elements.pageInputLabel.textContent = 'លេខទំព័រ (Page Number):';
          elements.pageRangeInput.value = '33';
        } else if (mode === 'custom') {
          elements.customPageInputWrap.classList.remove('hidden');
          elements.pageInputLabel.textContent = 'ចន្លោះទំព័រ (e.g. 1-10, 33, 40-50):';
          elements.pageRangeInput.value = '1-5, 33';
        } else {
          elements.customPageInputWrap.classList.add('hidden');
        }
      });
    });

    // Action buttons
    elements.startBtn.addEventListener('click', startExtraction);
    elements.cancelBtn.addEventListener('click', cancelExtraction);

    // Toggle logs
    elements.toggleLogsBtn.addEventListener('click', () => {
      elements.terminalLog.classList.toggle('hidden');
      elements.toggleLogsBtn.textContent = elements.terminalLog.classList.contains('hidden')
        ? 'បង្ហាញកំណត់ហេតុ (Logs) ▾'
        : 'លាក់កំណត់ហេតុ (Hide Logs) ▴';
    });

    // Stream tabs
    elements.streamTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        elements.streamTabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.activeTab = tab.getAttribute('data-tab');
        renderTable();
      });
    });

    // Table search filter
    elements.tableSearchInput.addEventListener('input', (e) => {
      state.tableFilterText = e.target.value.toLowerCase().trim();
      renderTable();
    });

    // Exports
    elements.exportCsvBtn.addEventListener('click', () => {
      if (state.currentJobId) {
        window.location.href = `/api/jobs/${state.currentJobId}/export/csv`;
      }
    });

    elements.exportExcelBtn.addEventListener('click', () => {
      if (state.currentJobId) {
        window.location.href = `/api/jobs/${state.currentJobId}/export/excel`;
      }
    });

    // Modal close
    elements.modalCloseBtn.addEventListener('click', closeModal);
    elements.studentModal.addEventListener('click', (e) => {
      if (e.target === elements.studentModal) closeModal();
    });
  }

  // ============================================================
  // FILE UPLOAD
  // ============================================================
  async function handleFileUpload(file) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('សូមជ្រើសរើសឯកសារ PDF តែប៉ុណ្ណោះ (.pdf)');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    elements.docMetaName.textContent = `កំពុងបញ្ចូលឯកសារ ${file.name}...`;
    elements.selectedDocMeta.classList.remove('hidden');

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) throw new Error('Upload failed');
      const uploaded = await res.json();

      state.selectedPdf = {
        name: uploaded.name,
        path: uploaded.path,
        pages: uploaded.pages,
        size_bytes: uploaded.size_bytes,
      };

      state.pdfFiles.unshift(state.selectedPdf);
      renderPdfDropdown();
      alert(`ឯកសារ ${uploaded.name} ត្រូវបានបញ្ចូលដោយជោគជ័យ (${uploaded.pages} ទំព័រ)!`);
    } catch (err) {
      alert(`បរាជ័យក្នុងការបញ្ចូលឯកសារ៖ ${err.message}`);
    }
  }

  // ============================================================
  // IMAGE BATCH & FACEBOOK FETCH
  // ============================================================
  function initFbPostMessageBridge() {
    window.addEventListener('message', (e) => {
      if (!e.data || e.data.type !== 'BACII_FB_URLS' || !Array.isArray(e.data.urls)) return;
      const urls = e.data.urls.filter((u) => typeof u === 'string' && u.trim());
      if (urls.length === 0) return;
      switchSourceMode('images');
      elements.fbUrlInput.value = urls.join('\n');
      showFbStatus(`បានទទួល ${urls.length} តំណភ្ជាប់រូបភាពពី Facebook! កំពុងទាញយក...`, 'info');
      fetchFacebookImages();
    });

    if (window.opener && !window.opener.closed) {
      try {
        window.opener.postMessage({ type: 'BACII_APP_READY' }, '*');
      } catch (_) {}
    }
  }

  function buildBookmarkletCode() {
    const appOrigin = window.location.origin;
    const fn = function (APP_ORIGIN) {
      var oldBox = document.getElementById('bacii-collector-box');
      if (oldBox) {
        oldBox.remove();
        window.__baciiFbCollector = false;
      }
      window.__baciiFbCollector = true;
      var urls = [];
      var seenKeys = new Set();
      var seenFbids = new Set();
      var lastKey = null;
      var lastFbid = null;
      var collecting = false;
      var idleTicks = 0;
      var lastCount = 0;
      var sentOnce = false;
      var timer = null;

      var box = document.createElement('div');
      box.id = 'bacii-collector-box';
      box.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;background:#0f172a;color:#f8fafc;border:2px solid #6366f1;border-radius:12px;padding:14px 16px;font-family:sans-serif;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.55);width:320px;';
      box.innerHTML = '<div style="font-weight:700;margin-bottom:4px;">BacII FB Image Collector</div>'
        + '<div id="bacii-st" style="color:#94a3b8;margin-bottom:10px;">Ready (0 images) - Click Start</div>'
        + '<div style="display:flex;gap:6px;margin-bottom:8px;">'
        + '<button id="bacii-start" style="flex:1;background:#10b981;color:#fff;border:none;border-radius:8px;padding:7px 10px;cursor:pointer;font-weight:700;">Start</button>'
        + '<button id="bacii-stop" style="flex:1;background:#6366f1;color:#fff;border:none;border-radius:8px;padding:7px 10px;cursor:pointer;font-weight:700;">Stop & Copy</button>'
        + '<button id="bacii-close" style="background:#334155;color:#fff;border:none;border-radius:8px;padding:7px 10px;cursor:pointer;">X</button>'
        + '</div>'
        + '<button id="bacii-send" style="width:100%;background:#0ea5e9;color:#fff;border:none;border-radius:8px;padding:7px 10px;cursor:pointer;font-weight:600;display:none;">Send to BacII Tool</button>'
        + '<textarea id="bacii-out" style="display:none;width:100%;height:80px;margin-top:8px;background:#1e293b;color:#fff;border:1px solid #475569;border-radius:6px;font-size:11px;"></textarea>';
      document.body.appendChild(box);

      var st = box.querySelector('#bacii-st');
      var out = box.querySelector('#bacii-out');
      var sendBtn = box.querySelector('#bacii-send');

      function getImageKey(s) {
        try {
          var u = new URL(s);
          var parts = u.pathname.split('/');
          return parts[parts.length - 1] || u.pathname;
        } catch (err) {
          return s;
        }
      }

      function getCurrentFbid() {
        try {
          return new URL(window.location.href).searchParams.get('fbid');
        } catch (err) {
          return null;
        }
      }

      function addUrl(s) {
        if (!s || s.indexOf('scontent') === -1 || s.indexOf('static.') !== -1) return 'skip';
        var key = getImageKey(s);
        if (seenKeys.has(key)) {
          if (lastKey && key !== lastKey && urls.length >= 2) {
            return 'loop';
          }
          return 'same';
        }
        seenKeys.add(key);
        lastKey = key;
        urls.push(s);
        return 'added';
      }

      function findNextButton() {
        var btns = document.querySelectorAll('[aria-label]');
        for (var i = 0; i < btns.length; i++) {
          var lbl = (btns[i].getAttribute('aria-label') || '').toLowerCase();
          if (lbl === 'next photo' || lbl === 'next' || lbl.indexOf('next photo') !== -1) {
            if (btns[i].offsetParent !== null) return btns[i];
          }
        }
        return null;
      }

      function scan() {
        if (!collecting) return;
        var nextBtn = findNextButton();
        var imgs = document.querySelectorAll('img');
        if (nextBtn) {
          var fbid = getCurrentFbid();
          if (fbid) {
            if (seenFbids.has(fbid) && lastFbid && fbid !== lastFbid && urls.length >= 2) {
              stopAndCopy(true);
              return;
            }
            seenFbids.add(fbid);
            lastFbid = fbid;
          }
          var best = null;
          var bestArea = 0;
          for (var i = 0; i < imgs.length; i++) {
            var im = imgs[i];
            var s = im.src || '';
            if (s.indexOf('scontent') !== -1 && s.indexOf('static.') === -1 && im.offsetParent !== null) {
              var rect = im.getBoundingClientRect();
              var area = rect.width * rect.height;
              if (rect.width >= 200 && rect.height >= 200 && area > bestArea) {
                bestArea = area;
                best = s;
              }
            }
          }
          if (best) {
            var res = addUrl(best);
            if (res === 'loop') {
              stopAndCopy(true);
              return;
            }
          }
        } else {
          for (var j = 0; j < imgs.length; j++) {
            var img = imgs[j];
            if (img.naturalWidth >= 200 && img.naturalHeight >= 200) {
              addUrl(img.src || '');
            }
          }
        }
        st.textContent = 'Collecting... (' + urls.length + ' images)';
      }

      function stopAndCopy(finishedRound) {
        collecting = false;
        if (timer) { clearInterval(timer); timer = null; }
        var text = urls.join('\n');
        out.value = text;
        out.style.display = 'block';
        out.select();
        if (urls.length > 0) sendBtn.style.display = 'block';
        var isRoundDone = (finishedRound === true);
        var prefix = isRoundDone ? 'Finished 1 round! Copied ' : 'Stopped & Copied ';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            st.textContent = prefix + urls.length + ' unique URLs!';
          }).catch(function () {
            st.textContent = (isRoundDone ? 'Finished 1 round (' : 'Stopped (') + urls.length + ' URLs). Press Ctrl+C below.';
          });
        } else {
          st.textContent = (isRoundDone ? 'Finished 1 round (' : 'Stopped (') + urls.length + ' URLs). Press Ctrl+C below.';
        }
      }

      function step() {
        if (!collecting) return;
        scan();
        var nextBtn = findNextButton();
        if (nextBtn) {
          nextBtn.click();
        } else {
          var move = Math.max(600, window.innerHeight * 0.85);
          window.scrollBy(0, move);
          var divs = document.querySelectorAll('[role="dialog"] div');
          for (var i = 0; i < divs.length; i++) {
            if (divs[i].scrollHeight > divs[i].clientHeight + 50) divs[i].scrollTop += move;
          }
        }
        if (urls.length === lastCount) {
          idleTicks++;
          if (idleTicks >= 12) {
            stopAndCopy();
          }
        } else {
          lastCount = urls.length;
          idleTicks = 0;
        }
      }

      function startCollecting() {
        urls = [];
        seenKeys.clear();
        seenFbids.clear();
        lastKey = null;
        lastFbid = null;
        lastCount = 0;
        idleTicks = 0;
        collecting = true;
        out.style.display = 'none';
        sendBtn.style.display = 'none';
        st.textContent = 'Starting from 0...';
        if (timer) clearInterval(timer);
        scan();
        timer = setInterval(step, 850);
      }

      window.addEventListener('message', function (e) {
        if (e.data && e.data.type === 'BACII_APP_READY' && e.source && !sentOnce) {
          sentOnce = true;
          e.source.postMessage({ type: 'BACII_FB_URLS', urls: urls }, '*');
        }
      });

      sendBtn.onclick = function () {
        sentOnce = false;
        var win = window.open(APP_ORIGIN, 'bacii_filter_tool');
        if (win) {
          setTimeout(function () {
            if (!sentOnce) {
              try { win.postMessage({ type: 'BACII_FB_URLS', urls: urls }, '*'); } catch (err) {}
            }
          }, 1200);
        }
      };

      box.querySelector('#bacii-start').onclick = startCollecting;
      box.querySelector('#bacii-stop').onclick = stopAndCopy;
      box.querySelector('#bacii-close').onclick = function () {
        collecting = false;
        if (timer) clearInterval(timer);
        window.__baciiFbCollector = false;
        box.remove();
      };
    };
    return 'javascript:(' + fn.toString().replace(/\s+/g, ' ') + ')(' + JSON.stringify(appOrigin) + ');';
  }

  function initBookmarklet() {
    if (!elements.fbBookmarkletLink) return;
    const code = buildBookmarkletCode();
    elements.fbBookmarkletLink.setAttribute('href', code);
    elements.fbBookmarkletLink.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        await navigator.clipboard.writeText(code);
        showFbStatus('បានចម្លង Code! អូសប៊ូតុងទៅ Bookmarks Bar ឬ Paste ក្នុង URL Bookmark។', 'success');
      } catch (_) {
        showFbStatus('សូមអូសប៊ូតុង "🔖 Get FB Images" ទៅដាក់លើ Bookmarks Bar។', 'info');
      }
    });
    if (elements.copyBookmarkletBtn) {
      elements.copyBookmarkletBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code);
          showFbStatus('បានចម្លង Bookmarklet Code!', 'success');
        } catch (err) {
          showFbStatus('សូមអូសប៊ូតុងទៅ Bookmarks Bar ផ្ទាល់។', 'warning');
        }
      });
    }
  }

  function showFbStatus(msg, type = 'info') {
    elements.fbFetchStatus.textContent = msg;
    elements.fbFetchStatus.className = `fb-status-box ${type}`;
    elements.fbFetchStatus.classList.remove('hidden');
  }

  function renderImageBatch() {
    if (!state.batchImages || state.batchImages.length === 0) {
      elements.imageBatchPreview.classList.add('hidden');
      elements.imageThumbGrid.innerHTML = '';
      elements.imageBatchCount.textContent = '0 រូបភាព';
      return;
    }

    elements.imageBatchPreview.classList.remove('hidden');
    elements.imageBatchCount.textContent = `${state.batchImages.length} រូបភាពបានត្រៀម`;
    elements.imageThumbGrid.innerHTML = '';

    const MAX_PREVIEW_THUMBS = 48;
    const previewItems = state.batchImages.slice(0, MAX_PREVIEW_THUMBS);

    previewItems.forEach((img) => {
      const card = document.createElement('div');
      card.className = 'image-thumb-item';
      const downloadUrl = `${img.preview_url}?download=1`;
      card.innerHTML = `
        <img src="${img.preview_url}" alt="${img.name}" loading="lazy">
        <a href="${downloadUrl}" download="${img.name}" class="thumb-download-btn" title="ទាញយករូបភាពនេះ">⬇</a>
        <button type="button" class="thumb-remove-btn" title="លុបរូបភាពនេះ">&times;</button>
        <span class="thumb-name">${img.name}</span>
      `;
      card.querySelector('.thumb-remove-btn').addEventListener('click', () => removeBatchImage(img.name));
      elements.imageThumbGrid.appendChild(card);
    });

    if (state.batchImages.length > MAX_PREVIEW_THUMBS) {
      const more = document.createElement('div');
      more.className = 'image-thumb-item image-thumb-more';
      more.textContent = `+${state.batchImages.length - MAX_PREVIEW_THUMBS} ទៀត`;
      elements.imageThumbGrid.appendChild(more);
    }
  }

  async function handleImagesUpload(fileList) {
    const formData = new FormData();
    for (let i = 0; i < fileList.length; i++) {
      formData.append('files', fileList[i]);
    }
    if (state.imageBatchId) {
      formData.append('batch_id', state.imageBatchId);
    }

    showFbStatus(`កំពុងបញ្ចូលរូបភាព ${fileList.length} ឯកសារ...`, 'info');
    try {
      const res = await fetch('/api/upload-images', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');

      state.imageBatchId = data.batch_id;
      state.batchImages = data.images || [];
      renderImageBatch();
      showFbStatus(`បានបញ្ចូលរូបភាពសរុប ${data.count} សន្លឹកដោយជោគជ័យ!`, 'success');
    } catch (err) {
      showFbStatus(`បរាជ័យ៖ ${err.message}`, 'error');
    }
  }

  async function fetchFacebookImages() {
    const rawUrls = elements.fbUrlInput.value.trim();
    if (!rawUrls) {
      showFbStatus('សូមបិទភ្ជាប់តំណភ្ជាប់ Facebook ឬ URL រូបភាពជាមុនសិន!', 'warning');
      return;
    }

    elements.fetchFbBtn.disabled = true;
    showFbStatus('កំពុងទាញយករូបភាពពីតំណភ្ជាប់...', 'info');

    try {
      const res = await fetch('/api/fetch-fb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urls: rawUrls,
          batch_id: state.imageBatchId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Fetch failed');

      state.imageBatchId = data.batch_id;
      state.batchImages = data.images || [];
      renderImageBatch();

      if (data.fetched > 0) {
        const warnNote = data.warnings && data.warnings.length ? ` (${data.warnings[0]})` : '';
        showFbStatus(`ទាញយកបាន ${data.fetched} រូបភាព (សរុប ${data.count} សន្លឹក)${warnNote}`, 'success');
      } else {
        const reason = (data.warnings && data.warnings[0]) || 'មិនអាចទាញយករូបភាពពីតំណភ្ជាប់នេះបានទេ។';
        showFbStatus(reason, 'warning');
      }
    } catch (err) {
      showFbStatus(`បរាជ័យ៖ ${err.message}`, 'error');
    } finally {
      elements.fetchFbBtn.disabled = false;
    }
  }

  async function removeBatchImage(filename) {
    if (!state.imageBatchId) return;
    try {
      const res = await fetch(`/api/batches/${state.imageBatchId}/images/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      const data = await res.json();
      state.batchImages = data.images || [];
      renderImageBatch();
    } catch (err) {
      console.error('Failed to remove image:', err);
    }
  }

  async function downloadImageBatchZip() {
    if (!state.imageBatchId || !state.batchImages || state.batchImages.length === 0) {
      showFbStatus('មិនទាន់មានរូបភាពសម្រាប់ទាញយកទេ។', 'warning');
      return;
    }

    const btn = elements.downloadImagesBtn;
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ កំពុងបង្កើត ZIP...';
    }
    showFbStatus(`កំពុងបង្កើតឯកសារ ZIP (${state.batchImages.length} រូបភាព)...`, 'info');

    try {
      const url = `/api/batches/${encodeURIComponent(state.imageBatchId)}/download`;
      const res = await fetch(url);
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errData = await res.json();
          if (errData && errData.detail) detail = errData.detail;
        } catch (_) {}
        throw new Error(detail);
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `fb_images_${state.imageBatchId}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

      showFbStatus(`បានទាញយកឯកសារ fb_images_${state.imageBatchId}.zip (${state.batchImages.length} រូបភាព)!`, 'success');
    } catch (err) {
      showFbStatus(`បរាជ័យក្នុងការទាញយក ZIP៖ ${err.message}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }
  }

  async function clearImageBatch() {
    if (state.imageBatchId) {
      try {
        await fetch(`/api/batches/${state.imageBatchId}`, { method: 'DELETE' });
      } catch (err) {
        console.error(err);
      }
    }
    state.imageBatchId = null;
    state.batchImages = [];
    elements.fbFetchStatus.classList.add('hidden');
    renderImageBatch();
  }

  // ============================================================
  // START / CANCEL EXTRACTION
  // ============================================================
  async function startExtraction() {
    let payload;

    if (state.sourceMode === 'images') {
      if (!state.imageBatchId || state.batchImages.length === 0) {
        alert('សូមទាញយក ឬបញ្ចូលរូបភាពយ៉ាងតិច ១ សន្លឹកជាមុនសិន!');
        return;
      }
      payload = {
        image_batch_id: state.imageBatchId,
        search_text: elements.searchInput.value.trim(),
        zoom: 2.5,
      };
    } else {
      if (!state.selectedPdf) {
        alert('សូមជ្រើសរើសឯកសារ PDF ជាមុនសិន!');
        return;
      }

      // Determine page range and mode
      let pageMode = 'single';
      elements.pageModeRadios.forEach((r) => {
        if (r.checked) pageMode = r.value;
      });

      let pageRange = '';
      if (pageMode === 'single') {
        pageRange = elements.pageRangeInput.value.trim() || '33';
      } else if (pageMode === 'first10') {
        pageMode = 'range';
        pageRange = '1-10';
      } else if (pageMode === 'custom') {
        pageMode = 'custom';
        pageRange = elements.pageRangeInput.value.trim();
      } else if (pageMode === 'all') {
        pageMode = 'all';
      }

      payload = {
        pdf_path: state.selectedPdf.path,
        search_text: elements.searchInput.value.trim(),
        page_mode: pageMode,
        page_range: pageRange,
        zoom: 2.5,
      };
    }

    // Reset UI state
    resetStateForNewJob();

    elements.startBtn.disabled = true;
    elements.startBtn.classList.add('hidden');
    elements.cancelBtn.classList.remove('hidden');
    elements.progressCard.classList.remove('hidden');

    try {
      const res = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Failed to start extraction');
      }

      const jobData = await res.json();
      state.currentJobId = jobData.job_id;
      addLog(`Extraction Job [${state.currentJobId}] created for ${jobData.total_pages_to_process} pages.`);

      startTimer();
      connectSse(state.currentJobId);
    } catch (err) {
      alert(`កំហុស៖ ${err.message}`);
      finishJob('error');
    }
  }

  function resetStateForNewJob() {
    state.results = [];
    state.stats = {
      total: 0,
      passed: 0,
      science: 0,
      social: 0,
      grades: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 },
    };
    updateMetricsUI();
    renderTable();

    elements.progressPercent.textContent = '0%';
    elements.progressBarFill.style.width = '0%';
    elements.liveFoundCount.textContent = '0';
    elements.logOutput.innerHTML = '';

    elements.exportCsvBtn.disabled = true;
    elements.exportExcelBtn.disabled = true;
  }

  async function cancelExtraction() {
    if (!state.currentJobId) return;
    try {
      await fetch(`/api/jobs/${state.currentJobId}/cancel`, { method: 'POST' });
      addLog('Cancellation requested by user...');
    } catch (err) {
      console.error('Cancel error:', err);
    }
  }

  // ============================================================
  // SSE STREAMING
  // ============================================================
  function connectSse(jobId) {
    if (state.eventSource) {
      state.eventSource.close();
    }

    const sse = new EventSource(`/api/jobs/${jobId}/stream`);
    state.eventSource = sse;

    sse.addEventListener('init', (e) => {
      const data = JSON.parse(e.data);
      if (data.existing_rows && data.existing_rows.length > 0) {
        data.existing_rows.forEach((r) => handleNewRow(r));
      }
    });

    sse.addEventListener('progress', (e) => {
      const data = JSON.parse(e.data);
      updateProgress(data);
    });

    sse.addEventListener('row', (e) => {
      const row = JSON.parse(e.data);
      handleNewRow(row);
    });

    sse.addEventListener('log', (e) => {
      const logMsg = JSON.parse(e.data);
      addLog(logMsg);
    });

    sse.addEventListener('done', (e) => {
      const doneData = JSON.parse(e.data);
      sse.close();
      finishJob(doneData.status, doneData);
    });

    sse.onerror = () => {
      console.warn('SSE connection lost or closed.');
    };
  }

  function updateProgress(data) {
    const percent = Math.min(100, Math.max(0, data.percent || 0));
    elements.progressPercent.textContent = `${percent}%`;
    elements.progressBarFill.style.width = `${percent}%`;
    elements.progressSubtitle.textContent = `ទំព័រទី ${data.page_number} (បានបញ្ចប់ ${data.current} នៃ ${data.total})`;
  }

  function handleNewRow(row) {
    state.results.push(row);
    state.stats.total++;

    // Stream
    const stream = String(row['ផ្នែក'] || '');
    if (stream.includes('វិទ្យាសាស្រ្តសង្គម')) {
      state.stats.social++;
    } else if (stream.includes('វិទ្យាសាស្រ្ត')) {
      state.stats.science++;
    }

    // Pass / Fail
    const result = String(row['លទ្ធផល'] || '');
    if (result.includes('ជាប់') || result.toUpperCase().includes('PASS')) {
      state.stats.passed++;
    }

    // Overall Grade
    const grade = String(row['និទ្ទេស'] || '').trim().toUpperCase();
    if (state.stats.grades[grade] !== undefined) {
      state.stats.grades[grade]++;
    }

    elements.liveFoundCount.textContent = state.results.length;

    updateMetricsUI();
    renderTable();
  }

  function finishJob(status, doneData = {}) {
    stopTimer();
    if (state.eventSource) {
      state.eventSource.close();
      state.eventSource = null;
    }

    elements.startBtn.disabled = false;
    elements.startBtn.classList.remove('hidden');
    elements.cancelBtn.classList.add('hidden');

    if (status === 'completed') {
      elements.progressTitle.textContent = '✅ ការស្រង់ទិន្នន័យបានបញ្ចប់ជាស្ថាពរ!';
      elements.progressPercent.textContent = '100%';
      elements.progressBarFill.style.width = '100%';
      addLog(`FINISHED! Found total ${state.results.length} records in ${doneData.elapsed_seconds || 0}s.`);
    } else if (status === 'cancelled') {
      elements.progressTitle.textContent = '⏹ ការស្រង់ទិន្នន័យត្រូវបានបញ្ឈប់ (Cancelled)';
    } else {
      elements.progressTitle.textContent = '❌ មានបញ្ហាក្នុងការស្រង់ទិន្នន័យ (Error)';
    }

    if (state.results.length > 0) {
      elements.exportCsvBtn.disabled = false;
      elements.exportExcelBtn.disabled = false;
    }
  }

  // ============================================================
  // TIMER & LOGS
  // ============================================================
  function startTimer() {
    state.startTime = Date.now();
    elements.timeElapsed.textContent = '00:00';
    state.timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
      const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const secs = String(elapsed % 60).padStart(2, '0');
      elements.timeElapsed.textContent = `${mins}:${secs}`;
    }, 1000);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function addLog(msg) {
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.textContent = msg;
    elements.logOutput.appendChild(entry);
    elements.terminalLog.scrollTop = elements.terminalLog.scrollHeight;
  }

  // ============================================================
  // METRICS & TABLE RENDERING
  // ============================================================
  function updateMetricsUI() {
    elements.metricTotalVal.textContent = state.stats.total;
    if (elements.metricPassVal) {
      elements.metricPassVal.textContent = state.stats.passed;
    }
    elements.metricScienceVal.textContent = state.stats.science;
    elements.metricSocialVal.textContent = state.stats.social;

    elements.countGradeA.textContent = state.stats.grades.A;
    elements.countGradeB.textContent = state.stats.grades.B;
    elements.countGradeC.textContent = state.stats.grades.C;
    elements.countGradeD.textContent = state.stats.grades.D;
    elements.countGradeE.textContent = state.stats.grades.E;
    elements.countGradeF.textContent = state.stats.grades.F;

    elements.tabBadgeAll.textContent = state.stats.total;
    elements.tabBadgeSci.textContent = state.stats.science;
    elements.tabBadgeSoc.textContent = state.stats.social;
  }

  function renderTable() {
    // Filter results according to active tab and search input
    let filtered = state.results.filter((row) => {
      // Tab filter
      const stream = String(row['ផ្នែក'] || '');
      if (state.activeTab === 'science') {
        if (stream.includes('វិទ្យាសាស្រ្តសង្គម') || !stream.includes('វិទ្យាសាស្រ្ត')) return false;
      } else if (state.activeTab === 'social') {
        if (!stream.includes('វិទ្យាសាស្រ្តសង្គម')) return false;
      }

      // Text filter
      if (state.tableFilterText) {
        const rowStr = Object.values(row).join(' ').toLowerCase();
        if (!rowStr.includes(state.tableFilterText)) return false;
      }
      return true;
    });

    elements.tableRowsInfo.textContent = `បង្ហាញ ${filtered.length} ជួរដេក ក្នុងចំណោម ${state.results.length} សរុប`;

    if (filtered.length === 0) {
      elements.tableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="17">
            <div class="empty-state">
              <div class="empty-icon">🔍</div>
              <h3>រកមិនឃើញទិន្នន័យដែលផ្គូផ្គងទេ</h3>
              <p>សូមផ្លាស់ប្តូរពាក្យគន្លឹះ ឬ Tab តម្រង</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    elements.tableBody.innerHTML = '';
    filtered.forEach((row, idx) => {
      const tr = document.createElement('tr');
      tr.addEventListener('click', () => showCandidateModal(row));

      const isSci = String(row['ផ្នែក'] || '').includes('វិទ្យាសាស្រ្តសង្គម') ? false : true;
      const streamBadge = isSci
        ? '<span class="stream-tag stream-tag-sci">វិទ្យាសាស្រ្ត</span>'
        : '<span class="stream-tag stream-tag-soc">វិទ្យាសាស្រ្តសង្គម</span>';

      const resultVal = String(row['លទ្ធផល'] || '');
      const isPass = resultVal.includes('ជាប់') || resultVal.toUpperCase().includes('PASS');
      const resultBadge = `<span class="${isPass ? 'result-badge-pass' : 'result-badge-fail'}">${escapeHtml(resultVal)}</span>`;

      tr.innerHTML = `
        <td><strong>${row['PDF_Page'] || ''}</strong></td>
        <td>${streamBadge}</td>
        <td>${escapeHtml(row['លេខ'] || '')}</td>
        <td><strong>${escapeHtml(row['គោត្តនាម និង នាម'] || '')}</strong></td>
        <td>${escapeHtml(row['ភេទ'] || '')}</td>
        <td>${escapeHtml(row['អាគតដ្ឋាន'] || '')}</td>
        <td>${escapeHtml(row['ថ្ងៃ-ខែ-ឆ្នាំកំណើត'] || '')}</td>
        <td>${renderGradeBadge(row['ខ្មែរ'])}</td>
        <td>${renderGradeBadge(row['គណិតវិទ្យា'])}</td>
        <td>${renderGradeBadge(row['គីមី'])}</td>
        <td>${renderGradeBadge(row['រូបវិទ្យា'])}</td>
        <td>${renderGradeBadge(row['ជីវវិទ្យា'])}</td>
        <td>${renderGradeBadge(row['ប្រវត្តិ'])}</td>
        <td>${renderGradeBadge(row['ភាសា'])}</td>
        <td>${resultBadge}</td>
        <td>${renderGradeBadge(row['និទ្ទេស'])}</td>
        <td>${escapeHtml(row['ផ្សេងៗ'] || '')}</td>
      `;
      elements.tableBody.appendChild(tr);
    });
  }

  function renderGradeBadge(grade) {
    if (!grade) return '-';
    const g = String(grade).trim().toUpperCase();
    if (['A', 'B', 'C', 'D', 'E', 'F'].includes(g)) {
      return `<span class="grade-cell-badge grade-badge-${g}">${g}</span>`;
    }
    return escapeHtml(grade);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ============================================================
  // CANDIDATE MODAL
  // ============================================================
  function showCandidateModal(row) {
    const isPass = String(row['លទ្ធផល'] || '').includes('ជាប់');
    const resultColor = isPass ? 'var(--success)' : 'var(--danger)';

    elements.modalBody.innerHTML = `
      <div class="modal-student-header">
        <div>
          <div class="modal-student-name">${escapeHtml(row['គោត្តនាម និង នាម'] || 'មិនស្គាល់')}</div>
          <div class="modal-student-id">លេខរៀង: <strong>${escapeHtml(row['លេខ'] || '')}</strong> | ភេទ: ${escapeHtml(row['ភេទ'] || '')}</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 0.8rem; color: var(--text-muted);">និទ្ទេសរួម</div>
          <div style="font-size: 2rem; font-weight: 800; line-height: 1;">${renderGradeBadge(row['និទ្ទេស'])}</div>
          <div style="color: ${resultColor}; font-weight: 600; font-size: 0.9rem; margin-top: 0.25rem;">${escapeHtml(row['លទ្ធផល'] || '')}</div>
        </div>
      </div>

      <div class="modal-meta-grid">
        <div class="modal-meta-item">
          <label>អាគតដ្ឋាន / វិទ្យាល័យ</label>
          <span>${escapeHtml(row['អាគតដ្ឋាន'] || '-')}</span>
        </div>
        <div class="modal-meta-item">
          <label>ថ្ងៃខែឆ្នាំកំណើត</label>
          <span>${escapeHtml(row['ថ្ងៃ-ខែ-ឆ្នាំកំណើត'] || '-')}</span>
        </div>
        <div class="modal-meta-item">
          <label>ផ្នែកសិក្សា</label>
          <span>${escapeHtml(row['ផ្នែក'] || '-')}</span>
        </div>
        <div class="modal-meta-item">
          <label>ទំព័រ PDF</label>
          <span>ទំព័រទី ${row['PDF_Page'] || '-'}</span>
        </div>
      </div>

      <h4 style="margin-bottom: 0.75rem; font-size: 0.95rem; color: var(--text-secondary);">ពិន្ទុតាមមុខវិជ្ជា (Subject Grades)</h4>
      <div class="modal-subjects-grid">
        <div class="modal-subj-box">
          <span class="modal-subj-label">ខ្មែរ</span>
          ${renderGradeBadge(row['ខ្មែរ'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">គណិតវិទ្យា</span>
          ${renderGradeBadge(row['គណិតវិទ្យា'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">គីមីវិទ្យា</span>
          ${renderGradeBadge(row['គីមី'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">រូបវិទ្យា</span>
          ${renderGradeBadge(row['រូបវិទ្យា'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">ជីវវិទ្យា</span>
          ${renderGradeBadge(row['ជីវវិទ្យា'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">ប្រវត្តិវិទ្យា</span>
          ${renderGradeBadge(row['ប្រវត្តិ'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">ភាសាបរទេស</span>
          ${renderGradeBadge(row['ភាសា'])}
        </div>
        <div class="modal-subj-box">
          <span class="modal-subj-label">ផ្សេងៗ</span>
          <span style="font-size: 0.85rem; color: var(--text-muted);">${escapeHtml(row['ផ្សេងៗ'] || '-')}</span>
        </div>
      </div>
    `;

    elements.studentModal.classList.remove('hidden');
  }

  function closeModal() {
    elements.studentModal.classList.add('hidden');
  }

  // Start app
  document.addEventListener('DOMContentLoaded', init);
})();
