/**
 * Controlador Principal da Interface e Fluxos do Usuário (PAPEL STUDIO)
 */
window.PapelAppState = {
  settings: null,
  activeView: 'homeView',
  selectedFormat: 'A4',
  selectedOrientation: 'portrait',
  selectedPaperColor: '#ffffff',
  selectedCategory: 'Todos'
};

(function () {
  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  function switchView(viewId) {
    document.querySelectorAll('.app-view').forEach((el) => {
      el.classList.toggle('active', el.id === viewId);
    });
    window.PapelAppState.activeView = viewId;
    if (viewId === 'homeView') {
      refreshHomeLists();
    } else if (viewId === 'projectsView') {
      renderAllProjectsList();
    } else if (viewId === 'templatesView') {
      renderTemplatesGallery();
    } else if (viewId === 'editorView') {
      setTimeout(() => window.PapelEditor.fitSheetToScreen(), 60);
    }
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('open');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('open');
  }

  function updateSaveStatusBadge(status) {
    const el = document.getElementById('saveStatusBadge');
    if (!el) return;
    if (status === 'saving') {
      el.textContent = 'Salvando...';
      el.className = 'status-badge saving';
    } else if (status === 'saved') {
      el.textContent = 'Salvo offline';
      el.className = 'status-badge saved';
    } else if (status === 'error') {
      el.textContent = 'Erro ao salvar';
      el.className = 'status-badge error';
    }
  }

  async function refreshHomeLists() {
    const recentContainer = document.getElementById('homeRecentList');
    if (!recentContainer) return;
    try {
      const projects = await window.PapelProjects.listProjects();
      const recent = projects.slice(0, 4);
      if (recent.length === 0) {
        recentContainer.innerHTML = `
          <div class="empty-card">
            <p>Nenhum documento criado ainda.</p>
            <button type="button" class="btn btn-primary btn-sm" data-action="open-new-sheet">Criar primeira folha</button>
          </div>
        `;
        return;
      }
      recentContainer.innerHTML = recent.map((p) => buildProjectCardHtml(p, true)).join('');
    } catch (err) {
      recentContainer.innerHTML = `<p class="muted-text">Erro ao carregar projetos: ${err.message}</p>`;
    }
  }

  async function renderAllProjectsList(searchQuery = '') {
    const grid = document.getElementById('allProjectsGrid');
    if (!grid) return;
    const projects = await window.PapelProjects.listProjects();
    const q = searchQuery.trim().toLowerCase();
    const filtered = q ? projects.filter((p) => (p.title || '').toLowerCase().includes(q)) : projects;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-card">
          <p>${q ? 'Nenhum projeto encontrado com esse nome.' : 'Você ainda não possui projetos salvos localmente.'}</p>
        </div>
      `;
      return;
    }
    grid.innerHTML = filtered.map((p) => buildProjectCardHtml(p, false)).join('');
  }

  function buildProjectCardHtml(p, compact) {
    const dateStr = p.updatedAt ? new Date(p.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
    const pagesCount = p.pages?.length || 1;
    const thumbHtml = p.thumbnailDataUrl
      ? `<img src="${p.thumbnailDataUrl}" alt="${escapeHtml(p.title)}" />`
      : `<div class="thumb-placeholder"><span>${escapeHtml(p.formatId || 'A4')}</span></div>`;

    return `
      <article class="project-card" data-project-id="${p.id}">
        <div class="project-thumb" data-proj-action="open" data-id="${p.id}">
          ${thumbHtml}
          <span class="badge-format">${escapeHtml(p.formatId || 'A4')} • ${pagesCount} pág.</span>
        </div>
        <div class="project-info">
          <h4 class="project-title" data-proj-action="open" data-id="${p.id}">${escapeHtml(p.title)}</h4>
          <p class="project-meta">${p.widthMm}×${p.heightMm} mm • ${dateStr}</p>
          <div class="project-actions">
            <button type="button" class="btn btn-primary btn-xs" data-proj-action="open" data-id="${p.id}">Editar</button>
            ${
              compact
                ? ''
                : `
              <button type="button" class="btn btn-ghost btn-xs" data-proj-action="rename" data-id="${p.id}">Renomear</button>
              <button type="button" class="btn btn-ghost btn-xs" data-proj-action="duplicate" data-id="${p.id}">Duplicar</button>
              <button type="button" class="btn btn-danger btn-xs" data-proj-action="delete" data-id="${p.id}">Excluir</button>
            `
            }
          </div>
        </div>
      </article>
    `;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function openProjectInEditor(projectObj) {
    window.PapelEditor.loadProject(projectObj, 0);
    document.getElementById('editorProjectTitle').value = projectObj.title;
    document.getElementById('editorFormatLabel').textContent = `${projectObj.formatId} (${projectObj.widthMm}×${projectObj.heightMm} mm)`;
    updateSaveStatusBadge('saved');
    switchView('editorView');
  }

  // --- GALERIA DE MODELOS PRONTOS ---
  function renderTemplatesGallery() {
    const catBar = document.getElementById('templateCategoriesBar');
    const grid = document.getElementById('templatesGrid');
    if (!catBar || !grid) return;

    const currentCat = window.PapelAppState.selectedCategory;
    catBar.innerHTML = window.PapelTemplates.CATEGORIES.map(
      (cat) =>
        `<button type="button" class="chip ${cat === currentCat ? 'active' : ''}" data-tpl-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    ).join('');

    const list =
      currentCat === 'Todos'
        ? window.PapelTemplates.TEMPLATES
        : window.PapelTemplates.TEMPLATES.filter((t) => t.category === currentCat);

    grid.innerHTML = list
      .map(
        (tpl) => `
      <article class="template-card">
        <div class="template-banner" style="border-top: 5px solid ${tpl.accent};">
          <span class="tpl-cat-tag">${escapeHtml(tpl.category)}</span>
          <span class="tpl-fmt-tag">${tpl.format} • ${tpl.orientation === 'landscape' ? 'Paisagem' : 'Retrato'}</span>
        </div>
        <div class="template-body">
          <h4>${escapeHtml(tpl.title)}</h4>
          <p>${escapeHtml(tpl.description)}</p>
          <button type="button" class="btn btn-primary btn-sm btn-block" data-use-template="${tpl.id}">Personalizar Modelo</button>
        </div>
      </article>
    `
      )
      .join('');
  }

  // --- PAINEL DE PROPRIEDADES DO ELEMENTO SELECIONADO ---
  function handleSelectionChange(activeObj) {
    const inspector = document.getElementById('contextInspector');
    const textControls = document.getElementById('inspectorTextGroup');
    const shapeControls = document.getElementById('inspectorShapeGroup');
    const imageControls = document.getElementById('inspectorImageGroup');
    const commonControls = document.getElementById('inspectorCommonGroup');

    if (!inspector) return;
    if (!activeObj) {
      inspector.classList.remove('visible');
      return;
    }

    inspector.classList.add('visible');
    commonControls.style.display = 'flex';

    const opacitySlider = document.getElementById('propOpacity');
    if (opacitySlider) opacitySlider.value = Math.round((activeObj.opacity ?? 1) * 100);

    const isText = ['textbox', 'i-text', 'text'].includes(activeObj.type);
    const isImage = activeObj.type === 'image';
    const isShape = !isText && !isImage;

    textControls.style.display = isText ? 'flex' : 'none';
    imageControls.style.display = isImage ? 'flex' : 'none';
    shapeControls.style.display = isShape ? 'flex' : 'none';

    if (isText) {
      document.getElementById('propFontFamily').value = activeObj.fontFamily || 'Arial, Helvetica, sans-serif';
      document.getElementById('propFontSize').value = activeObj.fontSize || 24;
      document.getElementById('propTextColor').value = activeObj.fill || '#0f172a';
      document.getElementById('propCharSpacing').value = activeObj.charSpacing || 0;
      document.getElementById('propLineHeight').value = activeObj.lineHeight || 1.2;
      document.getElementById('btnTextBold').classList.toggle('active', activeObj.fontWeight === 'bold');
      document.getElementById('btnTextItalic').classList.toggle('active', activeObj.fontStyle === 'italic');
      document.getElementById('btnTextUnderline').classList.toggle('active', Boolean(activeObj.underline));
    }

    if (isShape) {
      const fillHex = typeof activeObj.fill === 'string' && activeObj.fill.startsWith('#') ? activeObj.fill : '#2563eb';
      const strokeHex = typeof activeObj.stroke === 'string' && activeObj.stroke.startsWith('#') ? activeObj.stroke : '#0f172a';
      document.getElementById('propShapeFill').value = fillHex;
      document.getElementById('propShapeStroke').value = strokeHex;
      document.getElementById('propStrokeWidth').value = activeObj.strokeWidth ?? 2;
    }
  }

  function handlePageChange(pageIndex, totalPages) {
    const indicator = document.getElementById('pageIndicatorText');
    if (indicator) indicator.textContent = `Página ${pageIndex + 1} de ${totalPages}`;
    const prevBtn = document.getElementById('btnPrevPage');
    const nextBtn = document.getElementById('btnNextPage');
    const delBtn = document.getElementById('btnDeletePage');
    if (prevBtn) prevBtn.disabled = pageIndex <= 0;
    if (nextBtn) nextBtn.disabled = pageIndex >= totalPages - 1;
    if (delBtn) delBtn.disabled = totalPages <= 1;
  }

  function renderLayersPanel(layers) {
    const listEl = document.getElementById('layersListContainer');
    if (!listEl) return;
    if (!layers || layers.length === 0) {
      listEl.innerHTML = '<p class="muted-text center-text">Nenhum elemento nesta página.</p>';
      return;
    }
    listEl.innerHTML = layers
      .map(
        (l) => `
      <div class="layer-item ${l.selected ? 'selected' : ''}" data-layer-id="${l.id}">
        <button type="button" class="layer-name-btn" data-layer-action="select" data-id="${l.id}">
          ${escapeHtml(l.name)}
        </button>
        <div class="layer-btns">
          <button type="button" class="btn-icon-sm" title="Visibilidade" data-layer-action="vis" data-id="${l.id}">
            ${l.visible ? '👁️' : '🚫'}
          </button>
          <button type="button" class="btn-icon-sm" title="Bloquear" data-layer-action="lock" data-id="${l.id}">
            ${l.locked ? '🔒' : '🔓'}
          </button>
        </div>
      </div>
    `
      )
      .join('');
  }

  // --- SCANNER UI ---
  function renderScannerPreviewOverlay() {
    const canvas = document.getElementById('scannerInteractiveCanvas');
    const img = window.PapelScanner.getSourceImage();
    if (!canvas || !img) return;

    const maxW = Math.min(480, window.innerWidth - 48);
    const scale = maxW / img.naturalWidth;
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const corners = window.PapelScanner.getCorners();
    const pts = corners.map((c) => ({ x: c.x * canvas.width, y: c.y * canvas.height }));

    // Polígono de recorte de perspectiva
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Alças grandes nos 4 cantos para toque com o dedo
    pts.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#2563eb';
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), p.x, p.y);
    });
  }

  function setupScannerCornerDragging() {
    const canvas = document.getElementById('scannerInteractiveCanvas');
    if (!canvas) return;
    let draggingIdx = -1;

    function getNormalizedCoords(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        nx: (clientX - rect.left) / rect.width,
        ny: (clientY - rect.top) / rect.height
      };
    }

    function findNearestCorner(nx, ny) {
      const corners = window.PapelScanner.getCorners();
      let best = -1;
      let minDist = 0.14;
      corners.forEach((c, idx) => {
        const d = Math.hypot(c.x - nx, c.y - ny);
        if (d < minDist) {
          minDist = d;
          best = idx;
        }
      });
      return best;
    }

    canvas.addEventListener('pointerdown', (e) => {
      const { nx, ny } = getNormalizedCoords(e.clientX, e.clientY);
      draggingIdx = findNearestCorner(nx, ny);
      if (draggingIdx >= 0) {
        canvas.setPointerCapture(e.pointerId);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (draggingIdx < 0) return;
      const { nx, ny } = getNormalizedCoords(e.clientX, e.clientY);
      window.PapelScanner.setCorner(draggingIdx, nx, ny);
      renderScannerPreviewOverlay();
    });

    canvas.addEventListener('pointerup', () => {
      draggingIdx = -1;
    });
  }

  // --- VINCULAÇÃO DE TODOS OS EVENTOS DE INTERFACE ---
  function bindAllEvents() {
    // Navegação inicial
    document.body.addEventListener('click', async (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.getAttribute('data-action');
        if (action === 'open-new-sheet') openModal('newSheetModal');
        if (action === 'open-projects') switchView('projectsView');
        if (action === 'open-templates') switchView('templatesView');
        if (action === 'open-settings') openModal('settingsModal');
        if (action === 'open-scanner') openModal('scannerModal');
        if (action === 'go-home') {
          await window.PapelProjects.saveCurrentProject(true);
          switchView('homeView');
        }
      }

      const closeModalEl = e.target.closest('[data-close-modal]');
      if (closeModalEl) {
        closeModal(closeModalEl.getAttribute('data-close-modal'));
      }

      // Ações nos cards de projetos
      const projBtn = e.target.closest('[data-proj-action]');
      if (projBtn) {
        const act = projBtn.getAttribute('data-proj-action');
        const id = projBtn.getAttribute('data-id');
        try {
          if (act === 'open') {
            const p = await window.PapelProjects.openProjectById(id);
            await openProjectInEditor(p);
          } else if (act === 'rename') {
            const novo = prompt('Novo nome do projeto:');
            if (novo && novo.trim()) {
              await window.PapelProjects.renameProject(id, novo.trim());
              renderAllProjectsList();
              refreshHomeLists();
              showToast('Projeto renomeado!', 'success');
            }
          } else if (act === 'duplicate') {
            await window.PapelProjects.duplicateProject(id);
            renderAllProjectsList();
            refreshHomeLists();
            showToast('Projeto duplicado!', 'success');
          } else if (act === 'delete') {
            if (confirm('Deseja realmente excluir este projeto do dispositivo?')) {
              await window.PapelProjects.removeProject(id);
              renderAllProjectsList();
              refreshHomeLists();
              showToast('Projeto excluído.', 'info');
            }
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      // Filtro de categorias de modelos
      const catBtn = e.target.closest('[data-tpl-cat]');
      if (catBtn) {
        window.PapelAppState.selectedCategory = catBtn.getAttribute('data-tpl-cat');
        renderTemplatesGallery();
      }

      // Uso de modelo pronto
      const useTplBtn = e.target.closest('[data-use-template]');
      if (useTplBtn) {
        const tplId = useTplBtn.getAttribute('data-use-template');
        const proj = window.PapelTemplates.createProjectFromTemplate(tplId);
        await window.PapelStorage.saveProject(proj);
        await openProjectInEditor(proj);
        showToast('Modelo carregado! Toque em qualquer elemento para editar.', 'success');
      }

      // Ações no painel de camadas
      const layerBtn = e.target.closest('[data-layer-action]');
      if (layerBtn) {
        const act = layerBtn.getAttribute('data-layer-action');
        const id = layerBtn.getAttribute('data-id');
        if (act === 'select') window.PapelEditor.selectLayerById(id);
        if (act === 'vis') window.PapelEditor.toggleVisibilityById(id);
        if (act === 'lock') window.PapelEditor.toggleLockById(id);
      }
    });

    // Busca na tela de Projetos
    const searchInput = document.getElementById('projectsSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => renderAllProjectsList(e.target.value));
    }

    // Modal Nova Folha: seleção de formato, orientação, margens e cor
    document.querySelectorAll('[data-paper-format]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-paper-format]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const fmt = btn.getAttribute('data-paper-format');
        window.PapelAppState.selectedFormat = fmt;
        document.getElementById('customDimensionsRow').style.display = fmt === 'CUSTOM' ? 'grid' : 'none';
      });
    });

    document.querySelectorAll('[data-paper-orient]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-paper-orient]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        window.PapelAppState.selectedOrientation = btn.getAttribute('data-paper-orient');
      });
    });

    const marginPresetSelect = document.getElementById('newSheetMarginPreset');
    if (marginPresetSelect) {
      marginPresetSelect.addEventListener('change', (e) => {
        const preset = window.PapelConfig.MARGIN_PRESETS[e.target.value];
        if (preset) {
          document.getElementById('marginTopInput').value = preset.top;
          document.getElementById('marginRightInput').value = preset.right;
          document.getElementById('marginBottomInput').value = preset.bottom;
          document.getElementById('marginLeftInput').value = preset.left;
        }
      });
    }

    // Popula paleta de cores de fundo da folha
    const paperColorContainer = document.getElementById('paperColorSwatches');
    if (paperColorContainer) {
      paperColorContainer.innerHTML = window.PapelConfig.PAPER_COLORS.map(
        (c, idx) =>
          `<button type="button" class="color-dot ${idx === 0 ? 'active' : ''}" data-paper-bg="${c.hex}" title="${c.name}" style="background:${c.hex};"></button>`
      ).join('');
      paperColorContainer.addEventListener('click', (e) => {
        const dot = e.target.closest('[data-paper-bg]');
        if (!dot) return;
        paperColorContainer.querySelectorAll('.color-dot').forEach((d) => d.classList.remove('active'));
        dot.classList.add('active');
        const hex = dot.getAttribute('data-paper-bg');
        window.PapelAppState.selectedPaperColor = hex;
        document.getElementById('customPaperColorInput').value = hex;
      });
    }

    const customPaperColorInput = document.getElementById('customPaperColorInput');
    if (customPaperColorInput) {
      customPaperColorInput.addEventListener('input', (e) => {
        window.PapelAppState.selectedPaperColor = e.target.value;
      });
    }

    // Botão Confirmar Criação de Folha
    document.getElementById('btnCreateSheetConfirm')?.addEventListener('click', async () => {
      const project = window.PapelProjects.createNewProject({
        title: document.getElementById('newSheetTitleInput').value,
        formatId: window.PapelAppState.selectedFormat,
        orientation: window.PapelAppState.selectedOrientation,
        customWidthMm: document.getElementById('customWidthMm').value,
        customHeightMm: document.getElementById('customHeightMm').value,
        marginTop: document.getElementById('marginTopInput').value,
        marginRight: document.getElementById('marginRightInput').value,
        marginBottom: document.getElementById('marginBottomInput').value,
        marginLeft: document.getElementById('marginLeftInput').value,
        backgroundColor: window.PapelAppState.selectedPaperColor
      });

      await window.PapelStorage.saveProject(project);
      closeModal('newSheetModal');
      await openProjectInEditor(project);
      showToast(`Folha ${project.formatId} criada com sucesso!`, 'success');
    });

    // --- BARRA SUPERIOR DO EDITOR ---
    document.getElementById('editorProjectTitle')?.addEventListener('change', async (e) => {
      const proj = window.PapelEditor.getProject();
      if (proj && e.target.value.trim()) {
        proj.title = e.target.value.trim();
        await window.PapelProjects.saveCurrentProject(false);
        showToast('Título atualizado.', 'info');
      }
    });

    document.getElementById('btnUndo')?.addEventListener('click', () => window.PapelEditor.undo());
    document.getElementById('btnRedo')?.addEventListener('click', () => window.PapelEditor.redo());

    document.getElementById('btnSaveNow')?.addEventListener('click', async () => {
      updateSaveStatusBadge('saving');
      await window.PapelProjects.saveCurrentProject(true);
      updateSaveStatusBadge('saved');
      showToast('Projeto salvo localmente com sucesso!', 'success');
    });

    // Zoom & Modo Navegação Segura (Pan sem mover elementos)
    document.getElementById('btnZoomIn')?.addEventListener('click', () => window.PapelEditor.zoomBy(1.18));
    document.getElementById('btnZoomOut')?.addEventListener('click', () => window.PapelEditor.zoomBy(0.85));
    document.getElementById('btnZoomFit')?.addEventListener('click', () => window.PapelEditor.fitSheetToScreen());

    document.getElementById('btnTogglePanMode')?.addEventListener('click', (e) => {
      const next = !window.PapelEditor.getPanMode();
      window.PapelEditor.setPanMode(next);
      e.currentTarget.classList.toggle('active', next);
      showToast(
        next ? 'Modo Navegar: arraste a folha sem mover objetos.' : 'Modo Edição: toque nos objetos para editar.',
        'info'
      );
    });

    // --- BARRA INFERIOR DE FERRAMENTAS DO EDITOR ---
    document.getElementById('toolAddText')?.addEventListener('click', () => {
      window.PapelEditor.addText({ text: 'Novo Texto' });
      showToast('Texto adicionado. Toque duas vezes para digitar.', 'info');
    });

    const imagePickerInput = document.getElementById('editorImageFileInput');
    document.getElementById('toolAddImage')?.addEventListener('click', () => {
      imagePickerInput?.click();
    });
    imagePickerInput?.addEventListener('change', async (e) => {
      try {
        const count = await window.PapelImages.importFilesToCanvas(e.target.files);
        if (count > 0) showToast(`${count} imagem(ns) inserida(s) na folha.`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        e.target.value = '';
      }
    });

    // Menu de Formas
    document.getElementById('toolAddShape')?.addEventListener('click', () => openModal('shapesModal'));
    document.querySelectorAll('[data-add-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-add-shape');
        window.PapelEditor.addShape(type);
        closeModal('shapesModal');
      });
    });

    // Montagem de Fotos & Scanner a partir do editor
    document.getElementById('toolPhotoCollage')?.addEventListener('click', () => openModal('collageModal'));
    document.getElementById('toolDocScanner')?.addEventListener('click', () => openModal('scannerModal'));
    document.getElementById('toolLayersPanel')?.addEventListener('click', () => openModal('layersModal'));

    // --- INSPETOR CONTEXTUAL DE PROPRIEDADES ---
    // Popula fontes no select
    const fontSelect = document.getElementById('propFontFamily');
    if (fontSelect) {
      fontSelect.innerHTML = window.PapelConfig.FONT_FAMILIES.map(
        (f) => `<option value='${f.value}'>${f.label}</option>`
      ).join('');
      fontSelect.addEventListener('change', (e) => window.PapelEditor.updateActiveText({ fontFamily: e.target.value }));
    }

    document.getElementById('propFontSize')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveText({ fontSize: Math.max(6, Number(e.target.value) || 16) });
    });
    document.getElementById('propTextColor')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveText({ fill: e.target.value });
    });
    document.getElementById('propCharSpacing')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveText({ charSpacing: Number(e.target.value) || 0 });
    });
    document.getElementById('propLineHeight')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveText({ lineHeight: Number(e.target.value) || 1.2 });
    });

    document.getElementById('btnTextBold')?.addEventListener('click', (e) => {
      const obj = window.PapelEditor.getCanvas()?.getActiveObject();
      if (!obj) return;
      const next = obj.fontWeight === 'bold' ? 'normal' : 'bold';
      window.PapelEditor.updateActiveText({ fontWeight: next });
      e.currentTarget.classList.toggle('active', next === 'bold');
    });

    document.getElementById('btnTextItalic')?.addEventListener('click', (e) => {
      const obj = window.PapelEditor.getCanvas()?.getActiveObject();
      if (!obj) return;
      const next = obj.fontStyle === 'italic' ? 'normal' : 'italic';
      window.PapelEditor.updateActiveText({ fontStyle: next });
      e.currentTarget.classList.toggle('active', next === 'italic');
    });

    document.getElementById('btnTextUnderline')?.addEventListener('click', (e) => {
      const obj = window.PapelEditor.getCanvas()?.getActiveObject();
      if (!obj) return;
      const next = !obj.underline;
      window.PapelEditor.updateActiveText({ underline: next });
      e.currentTarget.classList.toggle('active', next);
    });

    document.querySelectorAll('[data-text-align]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.PapelEditor.updateActiveText({ textAlign: btn.getAttribute('data-text-align') });
      });
    });

    // Estilos de Formas
    document.getElementById('propShapeFill')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveStyle({ fill: e.target.value });
    });
    document.getElementById('btnShapeNoFill')?.addEventListener('click', () => {
      window.PapelEditor.updateActiveStyle({ fill: 'transparent' });
    });
    document.getElementById('propShapeStroke')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveStyle({ stroke: e.target.value });
    });
    document.getElementById('propStrokeWidth')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveStyle({ strokeWidth: Math.max(0, Number(e.target.value) || 0) });
    });

    // Recorte de Imagem
    document.getElementById('btnOpenCropModal')?.addEventListener('click', () => openModal('cropModal'));
    document.getElementById('btnApplyCrop')?.addEventListener('click', async () => {
      try {
        await window.PapelImages.cropActiveImage({
          top: Number(document.getElementById('cropTopRange').value) / 100,
          right: Number(document.getElementById('cropRightRange').value) / 100,
          bottom: Number(document.getElementById('cropBottomRange').value) / 100,
          left: Number(document.getElementById('cropLeftRange').value) / 100
        });
        closeModal('cropModal');
        showToast('Imagem recortada com sucesso!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Controles comuns (Opacidade, Ordem, Duplicar, Bloquear, Agrupar, Copiar/Colar, Excluir)
    document.getElementById('propOpacity')?.addEventListener('input', (e) => {
      window.PapelEditor.updateActiveStyle({ opacity: (Number(e.target.value) || 100) / 100 });
    });
    document.getElementById('btnBringFront')?.addEventListener('click', () => window.PapelEditor.bringToFront());
    document.getElementById('btnSendBack')?.addEventListener('click', () => window.PapelEditor.sendToBack());
    document.getElementById('btnDuplicateEl')?.addEventListener('click', () => window.PapelEditor.duplicateActive());
    document.getElementById('btnCopyEl')?.addEventListener('click', () => {
      if (window.PapelEditor.copyActive()) showToast('Elemento copiado.', 'info');
    });
    document.getElementById('btnPasteEl')?.addEventListener('click', () => {
      if (window.PapelEditor.pasteClipboard()) showToast('Elemento colado.', 'info');
    });
    document.getElementById('btnLockEl')?.addEventListener('click', () => {
      const locked = window.PapelEditor.toggleLockActive();
      showToast(locked ? 'Elemento bloqueado.' : 'Elemento desbloqueado.', 'info');
    });
    document.getElementById('btnGroupEl')?.addEventListener('click', () => {
      const res = window.PapelEditor.groupOrUngroupActive();
      if (res === 'grouped') showToast('Elementos agrupados.', 'success');
      else if (res === 'ungrouped') showToast('Grupo desfeito.', 'info');
      else showToast('Selecione 2 ou mais elementos para agrupar.', 'info');
    });
    document.getElementById('btnDeleteEl')?.addEventListener('click', () => window.PapelEditor.deleteActive());

    // --- MULTI-PÁGINA ---
    document.getElementById('btnPrevPage')?.addEventListener('click', () => {
      window.PapelEditor.goToPage(window.PapelEditor.getCurrentPageIndex() - 1);
    });
    document.getElementById('btnNextPage')?.addEventListener('click', () => {
      window.PapelEditor.goToPage(window.PapelEditor.getCurrentPageIndex() + 1);
    });
    document.getElementById('btnAddPage')?.addEventListener('click', () => {
      window.PapelEditor.addPage();
      showToast('Nova página adicionada.', 'success');
    });
    document.getElementById('btnDuplicatePage')?.addEventListener('click', () => {
      window.PapelEditor.duplicateCurrentPage();
      showToast('Página duplicada.', 'success');
    });
    document.getElementById('btnDeletePage')?.addEventListener('click', () => {
      if (window.PapelEditor.deleteCurrentPage()) {
        showToast('Página removida.', 'info');
      }
    });

    // --- MONTAGEM DE FOTOGRAFIAS ---
    const collagePresetSelect = document.getElementById('collageLayoutSelect');
    collagePresetSelect?.addEventListener('change', (e) => {
      const val = e.target.value;
      const preset = window.PapelCollage.LAYOUT_PRESETS[val];
      document.getElementById('collageCustomGridRow').style.display = val === 'custom' ? 'grid' : 'none';
      if (preset && val !== 'custom') {
        document.getElementById('collageRowsInput').value = preset.rows;
        document.getElementById('collageColsInput').value = preset.cols;
      }
    });

    document.getElementById('btnApplyCollage')?.addEventListener('click', async () => {
      try {
        const res = await window.PapelCollage.applyCollageToSheet({
          rows: document.getElementById('collageRowsInput').value,
          cols: document.getElementById('collageColsInput').value,
          marginMm: document.getElementById('collageMarginMm').value,
          gapMm: document.getElementById('collageGapMm').value,
          borderWidth: document.getElementById('collageBorderWidth').value,
          borderColor: document.getElementById('collageBorderColor').value,
          fitMode: document.getElementById('collageFitMode').value,
          files: document.getElementById('collageFilesInput').files
        });
        closeModal('collageModal');
        showToast(`Grade criada (${res.placedPhotos}/${res.totalSlots} fotos inseridas).`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // --- DIGITALIZAÇÃO DE DOCUMENTOS (SCANNER) ---
    setupScannerCornerDragging();
    document.getElementById('scannerFileInput')?.addEventListener('change', async (e) => {
      try {
        await window.PapelScanner.loadImageFromFile(e.target.files[0]);
        document.getElementById('scannerWorkspaceArea').style.display = 'block';
        renderScannerPreviewOverlay();
        const processed = window.PapelScanner.applyPerspectiveAndFilter('magic');
        document.getElementById('scannerResultImg').src = processed;
        showToast('Bordas detectadas! Ajuste os 4 cantos se desejar.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.querySelectorAll('[data-scan-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-scan-filter]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        try {
          const url = window.PapelScanner.applyPerspectiveAndFilter(btn.getAttribute('data-scan-filter'));
          document.getElementById('scannerResultImg').src = url;
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    document.getElementById('btnScanReprocess')?.addEventListener('click', () => {
      try {
        const activeFilter = document.querySelector('[data-scan-filter].active')?.getAttribute('data-scan-filter') || 'magic';
        const url = window.PapelScanner.applyPerspectiveAndFilter(activeFilter);
        document.getElementById('scannerResultImg').src = url;
        showToast('Perspectiva corrigida!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnScanInsertSheet')?.addEventListener('click', async () => {
      try {
        if (window.PapelAppState.activeView !== 'editorView') {
          const proj = window.PapelProjects.createNewProject({ title: 'Documento Digitalizado', formatId: 'A4' });
          await window.PapelStorage.saveProject(proj);
          await openProjectInEditor(proj);
        }
        await window.PapelScanner.insertScannedIntoCurrentSheet();
        closeModal('scannerModal');
        showToast('Digitalização inserida na folha!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnScanExportPdf')?.addEventListener('click', async () => {
      try {
        const fname = await window.PapelScanner.exportScannedDirectToPdf();
        showToast(`PDF gerado: ${fname}`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // --- EXPORTAÇÃO PDF, PREVIEW, SALVAR, COMPARTILHAR & IMPRIMIR ---
    async function generateAndShowPdfPreview() {
      const quality = document.getElementById('pdfQualitySelect')?.value || 'high';
      const statusText = document.getElementById('pdfPreviewMeta');
      const pagesGallery = document.getElementById('pdfPreviewPagesContainer');

      openModal('pdfExportModal');
      if (statusText) statusText.textContent = 'Gerando documento PDF real...';
      if (pagesGallery) pagesGallery.innerHTML = '<div class="loader-spinner">Processando páginas em alta definição...</div>';

      try {
        const result = await window.PapelPdfExport.buildPdfFromCurrentProject(quality, (pct, msg) => {
          if (statusText) statusText.textContent = `${msg} (${pct}%)`;
        });

        if (statusText) {
          statusText.textContent = `${result.filename} • ${result.widthMm}×${result.heightMm} mm • ${result.totalPages} página(s) • ${window.PapelPdfExport.formatBytes(result.sizeBytes)}`;
        }
        if (pagesGallery) {
          pagesGallery.innerHTML = result.pageImages
            .map(
              (imgUrl, i) => `
            <div class="pdf-preview-page-card">
              <img src="${imgUrl}" alt="Prévia Página ${i + 1}" />
              <span>Página ${i + 1}</span>
            </div>
          `
            )
            .join('');
        }
      } catch (err) {
        if (statusText) statusText.textContent = `Erro: ${err.message}`;
        showToast(err.message, 'error');
      }
    }

    document.getElementById('btnOpenExportModal')?.addEventListener('click', generateAndShowPdfPreview);
    document.getElementById('pdfQualitySelect')?.addEventListener('change', generateAndShowPdfPreview);

    document.getElementById('btnPdfSaveDevice')?.addEventListener('click', async () => {
      const pdfData = window.PapelPdfExport.getLastGeneratedPdf();
      if (!pdfData) return;
      try {
        const res = await window.PapelPdfExport.savePdfBlobToDevice(pdfData.blob, pdfData.filename);
        showToast(
          res.method === 'capacitor'
            ? `Salvo em Documentos/PapelStudio/${pdfData.filename}`
            : `PDF baixado: ${pdfData.filename}`,
          'success'
        );
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnPdfShare')?.addEventListener('click', async () => {
      const pdfData = window.PapelPdfExport.getLastGeneratedPdf();
      if (!pdfData) return;
      try {
        await window.PapelPdfExport.sharePdfBlob(pdfData.blob, pdfData.filename);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnDirectPrint')?.addEventListener('click', async () => {
      try {
        showToast('Preparando spooler de impressão...', 'info');
        await window.PapelPrint.printCurrentProject();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnModalPrint')?.addEventListener('click', async () => {
      closeModal('pdfExportModal');
      try {
        await window.PapelPrint.printCurrentProject();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // --- CONFIGURAÇÕES ---
    document.getElementById('btnSaveSettings')?.addEventListener('click', async () => {
      const next = await window.PapelStorage.saveSettings({
        theme: document.getElementById('settingTheme').value,
        autoSave: document.getElementById('settingAutoSave').checked,
        showMarginGuides: document.getElementById('settingMarginGuides').checked,
        snapToCenter: document.getElementById('settingSnapCenter').checked
      });
      window.PapelAppState.settings = next;
      document.documentElement.setAttribute('data-theme', next.theme);
      closeModal('settingsModal');
      showToast('Configurações salvas!', 'success');
    });
  }

  // --- INICIALIZAÇÃO DA APLICAÇÃO ---
  async function bootstrap() {
    try {
      // 1. Registra Service Worker para funcionamento 100% offline
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('./sw.js').catch(() => null);
      }

      // 2. Carrega bibliotecas offline (Fabric.js + jsPDF)
      await window.PapelVendorLoader.init();

      // 3. Inicializa IndexedDB e configurações do usuário
      await window.PapelStorage.openDB();
      const settings = await window.PapelStorage.getSettings();
      window.PapelAppState.settings = settings;
      document.documentElement.setAttribute('data-theme', settings.theme || 'light');

      document.getElementById('settingTheme').value = settings.theme || 'light';
      document.getElementById('settingAutoSave').checked = settings.autoSave !== false;
      document.getElementById('settingMarginGuides').checked = settings.showMarginGuides !== false;
      document.getElementById('settingSnapCenter').checked = settings.snapToCenter !== false;

      // 4. Inicializa motor gráfico Fabric.js
      window.PapelEditor.init('mainFabricCanvas', 'canvasWorkspace', {
        onAutoSave: () => window.PapelProjects.triggerDebouncedAutoSave(updateSaveStatusBadge),
        onSelectionChange: handleSelectionChange,
        onPageChange: handlePageChange,
        onLayersChange: renderLayersPanel
      });

      // 5. Vincula eventos e carrega tela inicial
      bindAllEvents();
      await refreshHomeLists();
    } catch (err) {
      console.error('[PAPEL STUDIO] Erro crítico na inicialização:', err);
      alert(`Erro ao inicializar PAPEL STUDIO: ${err.message}`);
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
