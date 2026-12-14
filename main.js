(() => {
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => [...ctx.querySelectorAll(s)];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHATSAPP_URL = 'https://wa.me/5544988684100?text=' + encodeURIComponent('Eu quero meu site com a Pro Agncy!');

  /* =========================================================
     DATA
     ========================================================= */
  const slides = [
    {
      kicker: 'PROAGNCY  //  01',
      title: 'SITES DE VERDADE.\nPARA EMPRESAS DE VERDADE.',
      text: 'Sua empresa merece uma presença digital à altura do que entrega.',
      button: 'Quero meu site',
      href: WHATSAPP_URL,
      external: true,
      img: 'assets/hero-1.jpg?v=2',
      pos: '70% center'
    },
    {
      kicker: 'PROAGNCY  //  02',
      title: 'SUA EMPRESA É BOA.\nO SEU SITE REFLETE ISSO?',
      text: 'A primeira impressão define a autoridade percebida antes mesmo da primeira conversa.',
      ghost: 'Ver nosso padrão',
      ghostHref: '#projetos',
      img: 'assets/hero-2.jpg?v=2',
      pos: 'center 28%'
    },
    {
      kicker: 'PROAGNCY  //  03',
      title: 'NADA DE GENÉRICO.\nNADA DE CÓPIA E COLA.',
      text: 'Seu negócio tem personalidade. Seu site também deveria ter.',
      ghost: 'Explorar projetos',
      ghostHref: '#cases',
      img: 'assets/hero-3.jpg?v=2',
      pos: 'right center'
    },
    {
      kicker: 'PROAGNCY  //  04',
      title: 'PAREÇA TÃO BOM\nQUANTO VOCÊ É.',
      text: 'Antes de conhecerem seu trabalho, seus clientes conhecem a imagem que você transmite.',
      button: 'Eleve seu nível',
      href: WHATSAPP_URL,
      external: true,
      img: 'assets/hero-4.jpg?v=2',
      pos: 'center center'
    },
    {
      kicker: 'PROAGNCY  //  05',
      title: 'NÃO BASTA SER ENCONTRADO.\nÉ PRECISO SER ESCOLHIDO.',
      text: 'Posicionamento visual claro transforma visitas comuns em decisões de confiança.',
      ghost: 'Conhecer soluções',
      ghostHref: '#solucoes',
      img: 'assets/hero-5.jpg?v=2',
      pos: 'center 35%'
    },
    {
      kicker: 'PROAGNCY  //  06',
      title: 'SEJA MAIS.\nSEJA PRO.',
      text: 'Design, estratégia e tecnologia para empresas que não se contentam com o básico.',
      button: 'Vamos conversar',
      href: WHATSAPP_URL,
      external: true,
      img: 'assets/hero-6.jpg?v=2',
      pos: 'center 30%'
    }
  ];

  const benefits = [
    {
      title: 'Credibilidade',
      desc: 'Sólida primeira impressão que transmite confiança imediata.',
      img: 'assets/ben-01-credibilidade.jpg?v=3'
    },
    {
      title: 'Presença digital',
      desc: 'Uma vitrine ativa e impecável operando 24h pela sua marca.',
      img: 'assets/ben-02-presenca.jpg?v=3'
    },
    {
      title: 'Autoridade de marca',
      desc: 'Estética proprietária que separa sua empresa da concorrência.',
      img: 'assets/ben-03-autoridade.jpg?v=3'
    },
    {
      title: 'Valorização do negócio',
      desc: 'Percepção de alto valor alinhada ao padrão real da sua entrega.',
      img: 'assets/ben-04-valorizacao.jpg?v=3'
    },
    {
      title: 'Novas oportunidades',
      desc: 'Estrutura planejada para converter visitantes em negócios reais.',
      img: 'assets/ben-05-oportunidades.jpg?v=3'
    }
  ];

  const differences = [
    {
      short: 'DESIGN',
      cat: 'DESIGN AUTORAL',
      title: 'Sua empresa não é igual às outras. Por que seu site deveria ser?',
      body: 'Desenvolvimento visual alinhado à personalidade, ao posicionamento e à identidade do seu negócio.',
      img: 'assets/diff-01-design.jpg?v=2'
    },
    {
      short: 'ESTRATÉGIA',
      cat: 'ESTRATÉGIA COMERCIAL',
      title: 'Bonito o suficiente para impressionar. Inteligente o suficiente para vender.',
      body: 'Cada elemento tem uma função. Cada seção tem um propósito.',
      img: 'assets/diff-02-strategy.jpg?v=2'
    },
    {
      short: 'EXPERIÊNCIA',
      cat: 'EXPERIÊNCIA DIGITAL',
      title: 'Uma experiência à altura da sua empresa. Em qualquer tela.',
      body: 'Design responsivo, navegação intuitiva e atenção aos detalhes.',
      img: 'assets/diff-03-experience.jpg?v=2'
    },
    {
      short: 'TECNOLOGIA',
      cat: 'TECNOLOGIA',
      title: 'Qualidade que vai além do que você consegue ver.',
      body: 'Desempenho, estrutura técnica, otimização e boas práticas de desenvolvimento.',
      img: 'assets/diff-04-tech.jpg?v=2'
    },
    {
      short: 'PROJETOS',
      cat: 'PROJETOS REAIS',
      title: 'Menos promessas. Mais projetos que você pode conhecer.',
      body: 'Conheça na prática o padrão dos nossos projetos.',
      img: 'assets/diff-05-projects.jpg?v=2'
    }
  ];

  const cases = [
    {
      name: 'JVL Peças',
      segment: 'Componentes automotivos',
      domain: 'jvlpecas.com.br',
      url: 'https://www.jvlpecas.com.br/',
      img: 'assets/case-jvlpecas.png'
    },
    {
      name: 'YouRev',
      segment: 'Projeto digital',
      domain: 'yourev.com.br',
      url: 'https://yourev.com.br/',
      img: 'assets/case-yourev.png?v=2'
    },
    {
      name: 'Pro Apex',
      segment: 'Consultoria empresarial',
      domain: 'proapex.blog.br',
      url: 'https://proapex.blog.br/',
      img: 'assets/case-proapex.png'
    },
    {
      name: 'Lung Arts',
      segment: 'Identidade e presença digital',
      domain: 'nicoljon.github.io/lung',
      url: 'https://nicoljon.github.io/lung/',
      img: 'assets/case-lungarts.png'
    }
  ];

  const solutions = [
    {
      cat: 'PRESENÇA E CREDIBILIDADE',
      title: 'Sites institucionais',
      body: 'Uma apresentação profissional para tudo aquilo que sua empresa construiu.',
      specs: ['Direção de arte sob medida', 'Arquitetura clara de marca', 'Performance e SEO técnico'],
      img: 'assets/sol-institucional.jpg'
    },
    {
      cat: 'ESTRATÉGIA E CONVERSÃO',
      title: 'Landing pages',
      body: 'Páginas desenvolvidas para transformar interesse em oportunidades comerciais.',
      specs: ['Narrativa focada em decisão', 'Carregamento ultrarrápido', 'Pronta para campanhas e escala'],
      img: 'assets/sol-landing.jpg'
    },
    {
      cat: 'EVOLUÇÃO E POSICIONAMENTO',
      title: 'Redesign de sites',
      body: 'Sua empresa evoluiu. Está na hora de sua presença digital acompanhar essa evolução.',
      specs: ['Diagnóstico de experiência', 'Elevação estética e tipográfica', 'Migração limpa e moderna'],
      img: 'assets/sol-redesign.jpg'
    }
  ];

  /* =========================================================
     01. HERO SLIDER
     ========================================================= */
  const heroEl = $('#inicio');
  const slidesWrap = $('#slides');
  const linesWrap = $('#lines');

  slidesWrap.innerHTML = slides.map((s, i) => `
    <div class="slide slide-${i + 1}">
      <div class="slide-bg">
        <img src="${s.img}" alt="" style="object-position:${s.pos}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
      </div>
      <div class="txt">
        <div class="slide-inner-txt">
          <span class="hero-kicker">${s.kicker}</span>
          <h1>${s.title.replaceAll('\n', '<br>')}</h1>
          ${s.text ? `<p>${s.text}</p>` : ''}
          <div class="slide-actions">
            ${s.button ? `<a class="btn" href="${s.href}"${s.external ? ' target="_blank" rel="noopener"' : ''}><span>${s.button}</span><i aria-hidden="true">→</i></a>` : ''}
            ${s.ghost ? `<a class="slide-ghost-link" href="${s.ghostHref}">${s.ghost} <span aria-hidden="true">→</span></a>` : ''}
          </div>
        </div>
      </div>
    </div>
  `).join('');

  linesWrap.innerHTML = slides.map((_, i) => `
    <button class="line" data-i="${i}" role="tab" aria-label="Ir para slide ${i + 1}"><i></i></button>
  `).join('');

  const slideEls = $$('.slide', slidesWrap);
  const lineEls = $$('.line', linesWrap);
  let curSlide = 0;
  let playing = !reducedMotion;
  let slideTimer = null;

  function goSlide(n) {
    curSlide = (n + slides.length) % slides.length;
    slideEls.forEach((el, i) => el.classList.toggle('on', i === curSlide));
    lineEls.forEach((el, i) => {
      el.classList.remove('on', 'done');
      void el.offsetWidth; // restart progress animation cleanly
      if (i < curSlide) el.classList.add('done');
      if (i === curSlide) el.classList.add('on');
      el.setAttribute('aria-selected', String(i === curSlide));
    });
    clearTimeout(slideTimer);
    if (playing) {
      slideTimer = setTimeout(() => goSlide(curSlide + 1), 5500);
    }
  }

  lineEls.forEach(el => el.addEventListener('click', () => goSlide(+el.dataset.i)));

  // Touch swipe support for Hero slides on mobile
  let heroTouchX = 0;
  let heroTouchY = 0;
  heroEl.addEventListener('touchstart', e => {
    if (!e.touches.length) return;
    heroTouchX = e.touches[0].clientX;
    heroTouchY = e.touches[0].clientY;
  }, { passive: true });
  heroEl.addEventListener('touchend', e => {
    if (!e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - heroTouchX;
    const dy = e.changedTouches[0].clientY - heroTouchY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      goSlide(dx < 0 ? curSlide + 1 : curSlide - 1);
    }
  }, { passive: true });

  const playBtn = $('#hPlay');
  if (!playing) {
    heroEl.classList.add('paused');
    playBtn.textContent = '▶';
    playBtn.setAttribute('aria-label', 'Reproduzir slides');
  }
  playBtn.addEventListener('click', () => {
    playing = !playing;
    heroEl.classList.toggle('paused', !playing);
    playBtn.textContent = playing ? 'Ⅱ' : '▶';
    playBtn.setAttribute('aria-label', playing ? 'Pausar slides' : 'Reproduzir slides');
    goSlide(curSlide);
  });

  goSlide(0);

  /* =========================================================
     MOBILE DRAWER
     ========================================================= */
  const burger = $('#burger');
  const drawer = $('#drawer');
  const closeDrawer = $('#closeDrawer');

  function setDrawer(open) {
    drawer.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  burger.addEventListener('click', () => setDrawer(true));
  closeDrawer.addEventListener('click', () => setDrawer(false));
  $$('a', drawer).forEach(a => a.addEventListener('click', () => setDrawer(false)));
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) setDrawer(false);
  });

  /* =========================================================
     02. BENEFITS STRIP / TOUCH CAROUSEL
     ========================================================= */
  const pView = $('.car-view');
  const pTrack = $('#pTrack');
  const pDots = $('#pDots');
  const pL = $('#pL');
  const pR = $('#pR');

  pTrack.innerHTML = benefits.map((b, i) => `
    <div class="p-card">
      <div class="p-card-inner">
        <div class="benefit-art">
          <span class="benefit-idx">0${i + 1}</span>
          <img src="${b.img}" alt="${b.title}" loading="lazy">
        </div>
        <div class="p-card-body">
          <strong>${b.title}</strong>
          <span class="p-desc">${b.desc}</span>
        </div>
      </div>
    </div>
  `).join('');

  const pCards = $$('.p-card', pTrack);

  function syncBenefitsUI() {
    const isTouchCarousel = window.innerWidth <= 1120;
    pL.classList.remove('show');
    pR.classList.remove('show');

    if (!isTouchCarousel) {
      pTrack.style.transform = 'translateX(0)';
      pDots.innerHTML = '';
      return;
    }

    pDots.innerHTML = benefits.map((_, i) => `
      <button class="${i === 0 ? 'on' : ''}" aria-label="Benefício ${i + 1}" data-i="${i}"></button>
    `).join('');

    $$('button', pDots).forEach(btn => {
      btn.addEventListener('click', () => {
        const card = pCards[+btn.dataset.i];
        if (card && pView) {
          pView.scrollTo({ left: card.offsetLeft, behavior: 'smooth' });
        }
      });
    });
    updateBenefitActiveDot();
  }

  function updateBenefitActiveDot() {
    if (!pView || !pCards.length || window.innerWidth > 1120) return;
    const step = (pCards[0].offsetWidth || 260) + 14;
    const maxScroll = Math.max(1, pView.scrollWidth - pView.clientWidth);
    const idx = pView.scrollLeft >= maxScroll - 8
      ? pCards.length - 1
      : clamp(Math.round(pView.scrollLeft / step), 0, pCards.length - 1);
    $$('button', pDots).forEach((b, k) => b.classList.toggle('on', k === idx));
  }

  if (pView) {
    pView.addEventListener('scroll', updateBenefitActiveDot, { passive: true });
  }
  syncBenefitsUI();

  /* =========================================================
     03. PINNED HORIZONTAL SCROLL JOURNEY — O PADRÃO É OUTRO
     ========================================================= */
  const hsSection = $('#projetos');
  const hsSticky = $('#hsSticky');
  const hsViewport = $('#hsViewport');
  const hsTrack = $('#artGrid');
  const hsBar = $('#hsBar');
  const hsCurr = $('#hsCurr');
  const hsChapters = $('#hsChapters');
  const hsAmbient = $('#hsAmbient');
  const hsHint = $('#hsHint');
  const hsPrev = $('#hsPrev');
  const hsNext = $('#hsNext');
  const siteHeader = $('#siteHeader');

  hsTrack.innerHTML = differences.map((d, i) => `
    <article class="h-card${i === 0 ? ' active' : ''}" data-index="${i}">
      <div class="h-card-media">
        <img src="${d.img}" alt="${d.cat}" loading="lazy">
        <span class="h-card-pill"><b>//</b> 0${i + 1}</span>
        <span class="h-card-num" aria-hidden="true">0${i + 1}</span>
      </div>
      <div class="h-card-body">
        <div class="h-card-cat">// ${d.cat}</div>
        <h3>${d.title}</h3>
        <p>${d.body}</p>
      </div>
    </article>
  `).join('') + `
    <a class="h-endcap" href="#cases">
      <div>
        <span class="h-endcap-tag">// PRÓXIMO CAPÍTULO</span>
        <h3>CONHEÇA NOSSOS PROJETOS NA PRÁTICA.</h3>
        <p>Do conceito à entrega final: veja trabalhos reais que traduzem esse padrão.</p>
      </div>
      <span class="h-endcap-cta">
        <span>EXPLORE NOSSOS PROJETOS</span>
        <span aria-hidden="true">↓</span>
      </span>
    </a>
  `;

  hsChapters.innerHTML = differences.map((d, i) => `
    <button class="hs-chap${i === 0 ? ' on' : ''}" data-i="${i}" role="tab" aria-selected="${i === 0}">
      <b>0${i + 1}</b><span>${d.short}</span>
    </button>
  `).join('');

  const hCards = $$('.h-card', hsTrack);
  const hImgs = $$('.h-card-media img', hsTrack);
  const chapBtns = $$('.hs-chap', hsChapters);

  let isPinnedHScroll = false;
  let maxShift = 0;
  let travelDist = 0;
  let targetP = 0;
  let smoothP = 0;
  let activeCardIdx = 0;
  let rafId = null;
  let lastMeasuredW = 0;

  function measureHScroll() {
    isPinnedHScroll = !reducedMotion;
    if (!isPinnedHScroll) {
      hsSection.style.height = '';
      hsTrack.style.transform = '';
      hImgs.forEach(img => { img.style.transform = 'scale(1.04)'; });
      return;
    }

    const isMobile = window.innerWidth <= 900;
    const headerH = siteHeader ? siteHeader.offsetHeight : (isMobile ? 52 : 58);
    const stickyH = hsSticky.offsetHeight || (window.innerHeight - headerH);
    const viewportW = hsViewport.clientWidth;
    maxShift = Math.max(0, hsTrack.scrollWidth - viewportW);
    const feelFactor = isMobile ? 0.92 : 1.08;
    travelDist = Math.round(maxShift * feelFactor);
    hsSection.style.height = `${stickyH + travelDist}px`;
    lastMeasuredW = window.innerWidth;

    computeTargetProgress();
    smoothP = targetP;
    renderHScroll(smoothP);
  }

  function computeTargetProgress() {
    if (!isPinnedHScroll || travelDist <= 0) {
      targetP = 0;
      return;
    }
    const headerH = siteHeader ? siteHeader.offsetHeight : 58;
    const rect = hsSection.getBoundingClientRect();
    targetP = clamp((headerH - rect.top) / travelDist, 0, 1);
  }

  function updateChapterUI(p) {
    // Map 0..0.92 across the 5 cards so card 05 highlights before reaching the end-cap
    const idx = clamp(Math.floor((p / 0.92) * differences.length), 0, differences.length - 1);
    if (idx !== activeCardIdx) {
      activeCardIdx = idx;
      if (hsCurr) hsCurr.textContent = String(idx + 1).padStart(2, '0');
      hCards.forEach((c, i) => c.classList.toggle('active', i === idx));
      chapBtns.forEach((b, i) => {
        b.classList.toggle('on', i === idx);
        b.setAttribute('aria-selected', String(i === idx));
      });
    }

    const nearEnd = p >= 0.96;
    if (hsHint) {
      hsHint.classList.toggle('done', nearEnd);
      const t = $('.hint-text', hsHint);
      const a = $('.hint-arrow', hsHint);
      if (t) t.textContent = nearEnd ? 'CONTINUAR DESCENDO' : 'ROLE PARA AVANÇAR';
      if (a) a.textContent = nearEnd ? '↓' : '→';
    }
  }

  function renderHScroll(p) {
    const shift = p * maxShift;
    hsTrack.style.transform = `translate3d(${-shift.toFixed(2)}px, 0, 0)`;

    if (hsBar) hsBar.style.width = `${(p * 100).toFixed(2)}%`;
    if (hsAmbient) {
      hsAmbient.style.transform = `translate(${(-50 + p * 80).toFixed(2)}%, -50%)`;
    }

    // Subtle per-card horizontal image parallax
    const vw = window.innerWidth || 1280;
    const parallaxAmt = vw <= 900 ? 12 : 24;
    hCards.forEach((card, i) => {
      const img = hImgs[i];
      if (!img) return;
      const r = card.getBoundingClientRect();
      const centerRatio = clamp(((r.left + r.width * 0.5) / vw) - 0.5, -1, 1);
      img.style.transform = `scale(1.12) translate3d(${(-centerRatio * parallaxAmt).toFixed(1)}px, 0, 0)`;
    });

    updateChapterUI(p);
  }

  function tickHScroll() {
    if (!isPinnedHScroll) {
      rafId = null;
      return;
    }
    const diff = targetP - smoothP;
    const lerp = window.innerWidth <= 900 ? 0.32 : 0.16;
    if (Math.abs(diff) > 0.0005) {
      smoothP += diff * lerp;
      renderHScroll(smoothP);
      rafId = requestAnimationFrame(tickHScroll);
    } else {
      smoothP = targetP;
      renderHScroll(smoothP);
      rafId = null;
    }
  }

  function scheduleHScroll() {
    computeTargetProgress();
    if (!rafId && isPinnedHScroll) {
      rafId = requestAnimationFrame(tickHScroll);
    }
  }

  function scrollToHCard(idx) {
    const targetIdx = clamp(idx, 0, differences.length - 1);
    if (!isPinnedHScroll) {
      const card = hCards[targetIdx];
      if (card) card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      return;
    }
    const headerH = siteHeader ? siteHeader.offsetHeight : 58;
    const sectionTopDoc = hsSection.getBoundingClientRect().top + window.scrollY;
    const stepP = targetIdx / differences.length + (targetIdx === differences.length - 1 ? 0.08 : 0.02);
    const destY = sectionTopDoc - headerH + clamp(stepP, 0, 0.96) * travelDist;
    window.scrollTo({ top: destY, behavior: 'smooth' });
  }

  chapBtns.forEach(btn => btn.addEventListener('click', () => scrollToHCard(+btn.dataset.i)));
  hsPrev.addEventListener('click', () => scrollToHCard(activeCardIdx - 1));
  hsNext.addEventListener('click', () => scrollToHCard(activeCardIdx + 1));

  // Allow direct horizontal finger swipe inside #projetos on touch devices too
  let hsTouchX = 0;
  let hsTouchY = 0;
  hsViewport.addEventListener('touchstart', e => {
    if (!e.touches.length) return;
    hsTouchX = e.touches[0].clientX;
    hsTouchY = e.touches[0].clientY;
  }, { passive: true });
  hsViewport.addEventListener('touchend', e => {
    if (!e.changedTouches.length || !isPinnedHScroll) return;
    const dx = e.changedTouches[0].clientX - hsTouchX;
    const dy = e.changedTouches[0].clientY - hsTouchY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      scrollToHCard(dx < 0 ? activeCardIdx + 1 : activeCardIdx - 1);
    }
  }, { passive: true });

  /* =========================================================
     04. CASES GALLERY + CURSOR SPOTLIGHT
     ========================================================= */
  const caseGrid = $('#caseGrid');
  caseGrid.innerHTML = cases.map((c, i) => `
    <a class="case-card reveal" href="${c.url}" target="_blank" rel="noopener">
      <div class="case-bg">
        <img src="${c.img}" alt="${c.name}" loading="lazy">
      </div>
      <div class="case-top">
        <span class="case-tag">${c.segment}</span>
        <span class="case-idx">0${i + 1}</span>
      </div>
      <div class="case-bottom">
        <div class="case-name-wrap">
          <strong>${c.name}</strong>
          <span class="case-domain">${c.domain}</span>
        </div>
        <span class="case-arrow" aria-hidden="true">↗</span>
      </div>
    </a>
  `).join('');

  $$('.case-card', caseGrid).forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  /* =========================================================
     05. SOLUTIONS GRID
     ========================================================= */
  const campGrid = $('#campGrid');
  campGrid.innerHTML = solutions.map((s, i) => `
    <article class="sol-card reveal">
      <div class="sol-media">
        <span class="sol-num">0${i + 1}</span>
        <img src="${s.img}" alt="${s.title}" loading="lazy">
      </div>
      <div class="sol-body">
        <div class="sol-cat">// ${s.cat}</div>
        <h3>${s.title}</h3>
        <p>${s.body}</p>
        <ul class="sol-specs">
          ${s.specs.map(sp => `<li>${sp}</li>`).join('')}
        </ul>
        <a class="sol-more" href="${WHATSAPP_URL}" target="_blank" rel="noopener">
          <span>Saiba mais</span>
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </article>
  `).join('');

  // Mobile dots for solutions strip (clickable + scroll-synced)
  const cDots = $('#cDots');
  const solItems = $$('.sol-card', campGrid);
  cDots.innerHTML = solItems.map((_, i) => `<button class="${i ? '' : 'on'}" aria-label="Solução ${i + 1}" data-i="${i}"></button>`).join('');
  $$('button', cDots).forEach(btn => {
    btn.addEventListener('click', () => {
      const item = solItems[+btn.dataset.i];
      if (item) campGrid.scrollTo({ left: item.offsetLeft, behavior: 'smooth' });
    });
  });
  campGrid.addEventListener('scroll', () => {
    if (!solItems.length) return;
    const step = (solItems[0].offsetWidth || 300) + 14;
    const maxS = Math.max(1, campGrid.scrollWidth - campGrid.clientWidth);
    const idx = campGrid.scrollLeft >= maxS - 8
      ? solItems.length - 1
      : clamp(Math.round(campGrid.scrollLeft / step), 0, solItems.length - 1);
    $$('button', cDots).forEach((d, k) => d.classList.toggle('on', k === idx));
  }, { passive: true });

  /* =========================================================
     06. GLOBAL SCROLL TELEMETRY, PARALLAX & REVEALS
     ========================================================= */
  const pageProgress = $('#pageProgress');
  const storySection = $('#sobre');
  const storyMark = $('#storyMark');

  function onGlobalScroll() {
    const scrollY = window.scrollY;
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (pageProgress) {
      pageProgress.style.width = `${clamp((scrollY / docH) * 100, 0, 100).toFixed(2)}%`;
    }
    if (siteHeader) {
      siteHeader.classList.toggle('scrolled', scrollY > 40);
    }

    // Subtle parallax on manifesto PRO. sculpture
    if (storySection && storyMark && !reducedMotion && window.innerWidth > 900) {
      const r = storySection.getBoundingClientRect();
      const prog = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height), 0, 1);
      storyMark.style.transform = `translate3d(0, ${((0.5 - prog) * 70).toFixed(1)}px, 0)`;
    }

    scheduleHScroll();
  }

  window.addEventListener('scroll', onGlobalScroll, { passive: true });

  let resizeT = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      // Ignore mobile browser URL bar vertical-only resize jitter during scroll
      if (Math.abs(window.innerWidth - lastMeasuredW) > 10) {
        syncBenefitsUI();
        measureHScroll();
        onGlobalScroll();
      }
    }, 100);
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (Math.abs(window.innerWidth - lastMeasuredW) > 10 || maxShift === 0) {
        measureHScroll();
      }
    });
    ro.observe(hsTrack);
  }

  window.addEventListener('load', () => {
    measureHScroll();
    onGlobalScroll();
  });

  // Scroll reveal observer
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });

    $$('.reveal').forEach((el, idx) => {
      el.style.transitionDelay = `${(idx % 3) * 70}ms`;
      io.observe(el);
    });
  } else {
    $$('.reveal').forEach(el => el.classList.add('in'));
  }

  measureHScroll();
  onGlobalScroll();
})();
