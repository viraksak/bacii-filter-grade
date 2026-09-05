/**
 * Bac ii filter by SAK — Client Application
 */

(function () {
  'use strict';

  // Application State
  const state = {
    pdfFiles: [],
    selectedPdf: null,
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

    // Document
    pdfSelect: document.getElementById('pdf-select'),
    uploadDropzone: document.getElementById('upload-dropzone'),
    pdfFileInput: document.getElementById('pdf-file-input'),
    selectedDocMeta: document.getElementById('selected-doc-meta'),
    docMetaName: document.getElementById('doc-meta-name'),
    docMetaPages: document.getElementById('doc-meta-pages'),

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

  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  function setupEventListeners() {
    // Theme toggle
    elements.themeToggleBtn.addEventListener('click', toggleTheme);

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
  // START / CANCEL EXTRACTION
  // ============================================================
  async function startExtraction() {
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

    const payload = {
      pdf_path: state.selectedPdf.path,
      search_text: elements.searchInput.value.trim(),
      page_mode: pageMode,
      page_range: pageRange,
      zoom: 2.5,
    };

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
