/**
 * 동아리 보도 자료 모달 제어 스크립트
 * - 0초 초고속 기사 리더 뷰 지원
 * - 원문 웹페이지(iframe) 탭 전환 지원
 * - 글자 크기 확대/축소 (Zoom) 및 전체화면 (Fullscreen) 기능
 */
(() => {
  const modal = document.getElementById('press-modal');
  const pressMenu = document.getElementById('press-menu');
  if (!modal || !pressMenu) return;
  const menuToggle = pressMenu.querySelector('summary');

  // 페이지 진입 시 모달이 닫힌 상태를 확실히 보장
  if (modal.open) {
    try { modal.close(); } catch (_) { modal.removeAttribute('open'); }
  }

  const readerView = document.getElementById('view-reader');
  const webView = document.getElementById('view-web');
  const tabReader = document.getElementById('tab-reader');
  const tabWeb = document.getElementById('tab-web');

  const iframe = document.getElementById('press-iframe');
  const loading = document.getElementById('press-loading');
  const scaleWrap = document.getElementById('press-frame-scale-wrap');

  const zoomInBtn = modal.querySelector('.press-zoom-in');
  const zoomOutBtn = modal.querySelector('.press-zoom-out');
  const zoomResetBtn = modal.querySelector('.press-zoom-reset');
  const zoomLabel = modal.querySelector('.press-zoom-label');
  const fullscreenBtn = modal.querySelector('.press-fullscreen-btn');
  const fullscreenText = fullscreenBtn.querySelector('.fullscreen-text');
  const closeBtn = modal.querySelector('.press-close-btn');

  const articles = readerView.querySelectorAll('article');
  const externalLink = modal.querySelector('.press-external-link');
  const MIN_ZOOM = 0.8;
  const MAX_ZOOM = 2.0;
  const ZOOM_STEP = 0.2;
  let currentZoom = 1.0;

  // 1. 배율 확대 / 축소 적용
  function setZoom(nextZoom) {
    currentZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(nextZoom * 100) / 100));

    // A. 기사 읽기 모드 (폰트 기본 크기 및 이미지 크기 유기적 조절)
    if (readerView) {
      const basePx = 18 * currentZoom;
      readerView.style.setProperty('--reader-font-base', `${basePx}px`);
      readerView.style.setProperty('--reader-zoom', currentZoom);
    }

    // B. 원문 웹페이지 모드 (iframe 스케일)
    if (scaleWrap) {
      scaleWrap.style.transform = `scale(${currentZoom})`;
      scaleWrap.style.transformOrigin = 'top left';
      scaleWrap.style.width = `${100 / currentZoom}%`;
      scaleWrap.style.height = `${100 / currentZoom}%`;
    }

    // UI 레이블 갱신
    if (zoomLabel) {
      zoomLabel.textContent = `${Math.round(currentZoom * 100)}%`;
    }
    if (zoomOutBtn) {
      zoomOutBtn.disabled = currentZoom <= MIN_ZOOM;
    }
    if (zoomInBtn) {
      zoomInBtn.disabled = currentZoom >= MAX_ZOOM;
    }
  }

  zoomInBtn?.addEventListener('click', () => setZoom(currentZoom + ZOOM_STEP));
  zoomOutBtn?.addEventListener('click', () => setZoom(currentZoom - ZOOM_STEP));
  zoomResetBtn?.addEventListener('click', () => setZoom(1.0));

  // 2. 탭 전환 (기사 읽기 모드 <-> 원문 웹페이지 모드)
  function switchTab(mode) {
    if (mode === 'reader') {
      tabReader?.classList.add('is-active');
      tabReader?.setAttribute('aria-selected', 'true');
      tabWeb?.classList.remove('is-active');
      tabWeb?.setAttribute('aria-selected', 'false');

      if (readerView) readerView.style.display = 'block';
      if (webView) webView.classList.remove('is-visible');
    } else {
      tabWeb?.classList.add('is-active');
      tabWeb?.setAttribute('aria-selected', 'true');
      tabReader?.classList.remove('is-active');
      tabReader?.setAttribute('aria-selected', 'false');

      if (readerView) readerView.style.display = 'none';
      if (webView) webView.classList.add('is-visible');

      // 사용자가 원문 탭을 눌렀을 때만 외부 웹사이트 iframe 로드 (최적화)
      if (!iframe.hasAttribute('src')) {
        loading.classList.remove('is-hidden');
        iframe.src = externalLink.href;
      }
    }
    setZoom(currentZoom);
  }

  iframe.addEventListener('load', () => {
    if (iframe.hasAttribute('src')) loading.classList.add('is-hidden');
  });
  tabReader?.addEventListener('click', () => switchTab('reader'));
  tabWeb?.addEventListener('click', () => switchTab('web'));

  // 3. 전체화면 토글
  function syncFullscreenUI() {
    const isFullscreen = document.fullscreenElement === modal || modal.classList.contains('is-expanded');
    fullscreenBtn?.setAttribute('aria-pressed', String(isFullscreen));
    if (fullscreenText) {
      fullscreenText.textContent = isFullscreen ? '전체화면 해제' : '전체화면';
    }
    fullscreenBtn?.setAttribute('title', isFullscreen ? '전체화면 해제 (ESC)' : '전체화면 전환');
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === modal) {
        await document.exitFullscreen();
      } else if (modal.classList.contains('is-expanded')) {
        modal.classList.remove('is-expanded');
      } else if (modal.requestFullscreen) {
        await modal.requestFullscreen();
      } else {
        modal.classList.add('is-expanded');
      }
    } catch {
      modal.classList.toggle('is-expanded');
    }
    syncFullscreenUI();
  }

  fullscreenBtn?.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenUI);

  // 4. 모달 열기 및 닫기
  function openModal(selectedArticle) {
    const { paper, edition } = selectedArticle.dataset;
    articles.forEach(article => {
      article.hidden = article !== selectedArticle;
    });
    modal.querySelector('.press-logo-badge').textContent = paper;
    modal.querySelector('.press-edition').textContent = edition;
    externalLink.href = selectedArticle.querySelector('.press-source-btn').href;
    externalLink.title = `${paper} 공식 사이트 새 탭에서 열기`;
    iframe.title = `${paper} 동아리 보도 자료 기사`;
    loading.querySelector('p').textContent = `${paper} 공식 웹페이지를 불러오는 중입니다…`;

    // 닫힌 메뉴 안의 항목 대신 화면에 남는 버튼으로 초점을 돌려준다.
    pressMenu.open = false;
    const drawerOpen = document.body.classList.contains('menu-open');
    if (drawerOpen) document.querySelector('.backdrop').click();
    const returnTarget = drawerOpen ? document.querySelector('.menu-toggle') : menuToggle;
    returnTarget.focus({ preventScroll: true });

    currentZoom = 1;
    switchTab('reader');

    modal.showModal();
    document.body.classList.add('press-modal-open');

    // 모달 본문 스크롤 상단으로 초기화
    const modalBody = modal.querySelector('.press-modal-body');
    if (modalBody) modalBody.scrollTop = 0;
  }

  function closeModal() {
    if (document.fullscreenElement === modal) {
      document.exitFullscreen().catch(() => {});
    }
    modal.classList.remove('is-expanded');
    syncFullscreenUI();
    modal.close();
  }

  pressMenu.querySelectorAll('[data-article]').forEach(button => {
    button.addEventListener('click', () => {
      openModal(document.getElementById(button.dataset.article));
    });
  });

  function dismissMenu(event) {
    if (pressMenu.open && !pressMenu.contains(event.target)) pressMenu.open = false;
  }

  document.addEventListener('click', dismissMenu);
  document.addEventListener('focusin', dismissMenu);
  pressMenu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !pressMenu.open) return;
    event.preventDefault();
    event.stopPropagation();
    pressMenu.open = false;
    menuToggle.focus();
  });

  closeBtn?.addEventListener('click', closeModal);

  // backdrop 클릭 시 닫기
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  modal.addEventListener('close', () => {
    iframe.removeAttribute('src');
    document.body.classList.remove('press-modal-open');
    if (document.fullscreenElement === modal) {
      document.exitFullscreen().catch(() => {});
    }
    modal.classList.remove('is-expanded');
    syncFullscreenUI();
  });
})();
