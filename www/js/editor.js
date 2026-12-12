/**
 * Módulo Principal do Editor Gráfico (Fabric.js + Multi-Página + Toque Mobile)
 * Gerencia a folha centralizada, zoom por pinça, pan seguro sem mover objetos por acidente,
 * ferramentas de texto, formas, camadas, bloqueio, agrupamento e desfazer/refazer.
 */
window.PapelEditor = (function () {
  const CUSTOM_PROPS = ['id', 'layerName', 'isLocked', 'isGuide', 'papelMeta'];

  let canvas = null;
  let workspaceEl = null;
  let currentProject = null;
  let currentPageIndex = 0;

  let isPanMode = false;
  let isHistoryPaused = false;
  let historyTimer = null;
  let autoSaveCallback = null;
  let selectionChangeCallback = null;
  let pageChangeCallback = null;
  let layersChangeCallback = null;

  // Clipboard interno para copiar/colar objetos editáveis
  let internalClipboard = null;

  // Estado de gestos multitoque (pinça e pan com 2 dedos)
  const touchState = {
    isPinching: false,
    isDraggingPan: false,
    lastDist: 0,
    lastMidX: 0,
    lastMidY: 0,
    lastSingleX: 0,
    lastSingleY: 0
  };

  function generateId(prefix = 'el') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function configureMobileControls() {
    if (!window.fabric) return;
    fabric.Object.prototype.set({
      transparentCorners: false,
      cornerColor: '#ffffff',
      cornerStrokeColor: '#2563eb',
      borderColor: '#2563eb',
      borderScaleFactor: 2,
      cornerSize: 24,
      touchCornerSize: 44,
      padding: 6,
      cornerStyle: 'circle',
      rotatingPointOffset: 38
    });
  }

  function init(canvasId, workspaceContainerId, callbacks = {}) {
    configureMobileControls();
    autoSaveCallback = callbacks.onAutoSave || null;
    selectionChangeCallback = callbacks.onSelectionChange || null;
    pageChangeCallback = callbacks.onPageChange || null;
    layersChangeCallback = callbacks.onLayersChange || null;

    workspaceEl = document.getElementById(workspaceContainerId);
    canvas = new fabric.Canvas(canvasId, {
      preserveObjectStacking: true,
      selection: true,
      stopContextMenu: true,
      fireRightClick: true,
      enableRetinaScaling: true
    });

    bindCanvasEvents();
    bindTouchAndZoomGestures();
    window.addEventListener('resize', handleResize);
    handleResize();
    return canvas;
  }

  function handleResize() {
    if (!canvas || !workspaceEl) return;
    const rect = workspaceEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      canvas.setWidth(rect.width);
      canvas.setHeight(rect.height);
      canvas.requestRenderAll();
    }
  }

  function bindCanvasEvents() {
    const notifySelection = () => {
      if (selectionChangeCallback) {
        selectionChangeCallback(canvas.getActiveObject());
      }
      if (layersChangeCallback) {
        layersChangeCallback(getLayersList());
      }
    };

    canvas.on('selection:created', notifySelection);
    canvas.on('selection:updated', notifySelection);
    canvas.on('selection:cleared', notifySelection);

    canvas.on('object:added', (e) => {
      if (e.target && e.target.isGuide) return;
      ensureObjectMetadata(e.target);
      scheduleHistorySnapshot();
      if (layersChangeCallback) layersChangeCallback(getLayersList());
    });

    canvas.on('object:modified', (e) => {
      if (e.target && e.target.isGuide) return;
      clearSnapLines();
      scheduleHistorySnapshot();
      if (layersChangeCallback) layersChangeCallback(getLayersList());
    });

    canvas.on('object:removed', (e) => {
      if (e.target && e.target.isGuide) return;
      scheduleHistorySnapshot();
      if (layersChangeCallback) layersChangeCallback(getLayersList());
    });

    canvas.on('text:changed', () => {
      scheduleHistorySnapshot();
      if (layersChangeCallback) layersChangeCallback(getLayersList());
    });

    // Guias inteligentes de centralização ao arrastar
    canvas.on('object:moving', (e) => {
      const obj = e.target;
      if (!obj || obj.isGuide || !currentProject) return;
      const settings = window.PapelAppState ? window.PapelAppState.settings : { snapToCenter: true };
      if (!settings.snapToCenter) return;

      const sheetW = window.PapelConfig.mmToPx(currentProject.widthMm);
      const sheetH = window.PapelConfig.mmToPx(currentProject.heightMm);
      const center = obj.getCenterPoint();
      const threshold = 10;

      clearSnapLines();
      if (Math.abs(center.x - sheetW / 2) < threshold) {
        obj.setPositionByOrigin(new fabric.Point(sheetW / 2, center.y), 'center', 'center');
        drawSnapLine(sheetW / 2, 0, sheetW / 2, sheetH);
      }
      const updatedCenter = obj.getCenterPoint();
      if (Math.abs(updatedCenter.y - sheetH / 2) < threshold) {
        obj.setPositionByOrigin(new fabric.Point(updatedCenter.x, sheetH / 2), 'center', 'center');
        drawSnapLine(0, sheetH / 2, sheetW, sheetH / 2);
      }
    });

    canvas.on('mouse:up', () => {
      clearSnapLines();
    });
  }

  function drawSnapLine(x1, y1, x2, y2) {
    const line = new fabric.Line([x1, y1, x2, y2], {
      stroke: '#ec4899',
      strokeWidth: 1.5,
      strokeDashArray: [6, 4],
      selectable: false,
      evented: false,
      excludeFromExport: true,
      isGuide: true,
      papelMeta: { guideType: 'snap' }
    });
    canvas.add(line);
  }

  function clearSnapLines() {
    if (!canvas) return;
    const guides = canvas.getObjects().filter((o) => o.isGuide && o.papelMeta?.guideType === 'snap');
    guides.forEach((g) => canvas.remove(g));
  }

  function ensureObjectMetadata(obj) {
    if (!obj) return;
    if (!obj.id) obj.id = generateId('obj');
    if (!obj.layerName) {
      if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') {
        const preview = (obj.text || 'Texto').trim().slice(0, 22);
        obj.layerName = preview || 'Texto';
      } else if (obj.type === 'image') {
        obj.layerName = 'Imagem';
      } else if (obj.type === 'rect') {
        obj.layerName = 'Retângulo';
      } else if (obj.type === 'circle') {
        obj.layerName = 'Círculo';
      } else if (obj.type === 'triangle') {
        obj.layerName = 'Triângulo';
      } else if (obj.type === 'line') {
        obj.layerName = 'Linha';
      } else if (obj.type === 'group') {
        obj.layerName = obj.papelMeta?.isArrow ? 'Seta' : 'Grupo';
      } else {
        obj.layerName = 'Elemento';
      }
    }
  }

  function bindTouchAndZoomGestures() {
    if (!workspaceEl) return;

    // Suporte a zoom por roda do mouse / trackpad
    workspaceEl.addEventListener(
      'wheel',
      (opt) => {
        if (!canvas) return;
        opt.preventDefault();
        const delta = opt.deltaY;
        let zoom = canvas.getZoom();
        zoom *= 0.999 ** delta;
        zoom = Math.max(0.15, Math.min(4.0, zoom));
        const rect = workspaceEl.getBoundingClientRect();
        const point = new fabric.Point(opt.clientX - rect.left, opt.clientY - rect.top);
        canvas.zoomToPoint(point, zoom);
        updateZoomIndicator();
      },
      { passive: false }
    );

    // Gestos touch nativos: pinça com 2 dedos + pan seguro
    workspaceEl.addEventListener(
      'touchstart',
      (e) => {
        if (!canvas) return;
        if (e.touches.length === 2) {
          e.preventDefault();
          touchState.isPinching = true;
          canvas.selection = false;
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          touchState.lastDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
          touchState.lastMidX = (t1.clientX + t2.clientX) / 2;
          touchState.lastMidY = (t1.clientY + t2.clientY) / 2;
        } else if (e.touches.length === 1 && isPanMode) {
          e.preventDefault();
          touchState.isDraggingPan = true;
          touchState.lastSingleX = e.touches[0].clientX;
          touchState.lastSingleY = e.touches[0].clientY;
        }
      },
      { passive: false }
    );

    workspaceEl.addEventListener(
      'touchmove',
      (e) => {
        if (!canvas) return;
        if (e.touches.length === 2 && touchState.isPinching) {
          e.preventDefault();
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;

          if (touchState.lastDist > 0) {
            const scaleFactor = dist / touchState.lastDist;
            let newZoom = canvas.getZoom() * scaleFactor;
            newZoom = Math.max(0.15, Math.min(4.0, newZoom));
            const rect = workspaceEl.getBoundingClientRect();
            const pt = new fabric.Point(midX - rect.left, midY - rect.top);
            canvas.zoomToPoint(pt, newZoom);
          }

          const dx = midX - touchState.lastMidX;
          const dy = midY - touchState.lastMidY;
          const vpt = canvas.viewportTransform;
          vpt[4] += dx;
          vpt[5] += dy;
          canvas.setViewportTransform(vpt);

          touchState.lastDist = dist;
          touchState.lastMidX = midX;
          touchState.lastMidY = midY;
          updateZoomIndicator();
        } else if (e.touches.length === 1 && isPanMode && touchState.isDraggingPan) {
          e.preventDefault();
          const dx = e.touches[0].clientX - touchState.lastSingleX;
          const dy = e.touches[0].clientY - touchState.lastSingleY;
          const vpt = canvas.viewportTransform;
          vpt[4] += dx;
          vpt[5] += dy;
          canvas.setViewportTransform(vpt);
          touchState.lastSingleX = e.touches[0].clientX;
          touchState.lastSingleY = e.touches[0].clientY;
        }
      },
      { passive: false }
    );

    workspaceEl.addEventListener('touchend', (e) => {
      if (e.touches.length < 2 && touchState.isPinching) {
        touchState.isPinching = false;
        touchState.lastDist = 0;
        if (!isPanMode) {
          canvas.selection = true;
        }
      }
      if (e.touches.length === 0) {
        touchState.isDraggingPan = false;
      }
    });

    // Suporte a pan com mouse quando Modo Navegar está ativo
    let mousePanning = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    workspaceEl.addEventListener('mousedown', (e) => {
      if (isPanMode || e.button === 1) {
        mousePanning = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    });
    window.addEventListener('mousemove', (e) => {
      if (!mousePanning || !canvas) return;
      const vpt = canvas.viewportTransform;
      vpt[4] += e.clientX - lastMouseX;
      vpt[5] += e.clientY - lastMouseY;
      canvas.setViewportTransform(vpt);
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    });
    window.addEventListener('mouseup', () => {
      mousePanning = false;
    });
  }

  function setPanMode(enabled) {
    isPanMode = Boolean(enabled);
    if (!canvas) return;
    canvas.discardActiveObject();
    canvas.selection = !isPanMode;
    canvas.forEachObject((obj) => {
      if (!obj.isGuide) {
        obj.selectable = !isPanMode && !obj.isLocked;
        obj.evented = !isPanMode && !obj.isLocked;
      }
    });
    canvas.requestRenderAll();
  }

  function getPanMode() {
    return isPanMode;
  }

  function updateZoomIndicator() {
    const badge = document.getElementById('zoomLevelBadge');
    if (badge && canvas) {
      badge.textContent = `${Math.round(canvas.getZoom() * 100)}%`;
    }
  }

  function fitSheetToScreen() {
    if (!canvas || !workspaceEl || !currentProject) return;
    handleResize();
    const sheetW = window.PapelConfig.mmToPx(currentProject.widthMm);
    const sheetH = window.PapelConfig.mmToPx(currentProject.heightMm);
    const padX = 48;
    const padY = 64;
    const availW = Math.max(120, canvas.getWidth() - padX);
    const availH = Math.max(120, canvas.getHeight() - padY);
    const zoom = Math.min(availW / sheetW, availH / sheetH, 1.5);

    const offsetX = (canvas.getWidth() - sheetW * zoom) / 2;
    const offsetY = (canvas.getHeight() - sheetH * zoom) / 2;

    canvas.setViewportTransform([zoom, 0, 0, zoom, offsetX, offsetY]);
    canvas.requestRenderAll();
    updateZoomIndicator();
  }

  function zoomBy(factor) {
    if (!canvas) return;
    const center = new fabric.Point(canvas.getWidth() / 2, canvas.getHeight() / 2);
    const next = Math.max(0.15, Math.min(4.0, canvas.getZoom() * factor));
    canvas.zoomToPoint(center, next);
    updateZoomIndicator();
  }

  function buildPaperBackgroundAndGuides() {
    if (!canvas || !currentProject) return;
    const sheetW = window.PapelConfig.mmToPx(currentProject.widthMm);
    const sheetH = window.PapelConfig.mmToPx(currentProject.heightMm);
    const page = currentProject.pages[currentPageIndex];
    const bgColor = (page && page.backgroundColor) || currentProject.backgroundColor || '#ffffff';

    // Remove guias antigas
    canvas.getObjects().filter((o) => o.isGuide).forEach((o) => canvas.remove(o));

    // Folha física com sombra realista
    const sheetRect = new fabric.Rect({
      left: 0,
      top: 0,
      width: sheetW,
      height: sheetH,
      fill: bgColor,
      selectable: false,
      evented: false,
      isGuide: true,
      papelMeta: { guideType: 'paperSheet' },
      shadow: new fabric.Shadow({
        color: 'rgba(15, 23, 42, 0.28)',
        blur: 24,
        offsetX: 0,
        offsetY: 8
      })
    });
    canvas.add(sheetRect);
    canvas.sendToBack(sheetRect);

    // Linhas de margem imprimível (não saem na exportação PDF)
    const margins = currentProject.margins || { top: 10, right: 10, bottom: 10, left: 10 };
    const showGuides = window.PapelAppState ? window.PapelAppState.settings.showMarginGuides : true;
    const hasMargin = margins.top > 0 || margins.right > 0 || margins.bottom > 0 || margins.left > 0;

    if (showGuides && hasMargin) {
      const mLeft = window.PapelConfig.mmToPx(margins.left);
      const mTop = window.PapelConfig.mmToPx(margins.top);
      const mW = Math.max(10, sheetW - mLeft - window.PapelConfig.mmToPx(margins.right));
      const mH = Math.max(10, sheetH - mTop - window.PapelConfig.mmToPx(margins.bottom));

      const marginBox = new fabric.Rect({
        left: mLeft,
        top: mTop,
        width: mW,
        height: mH,
        fill: 'transparent',
        stroke: 'rgba(37, 99, 235, 0.35)',
        strokeWidth: 1.5,
        strokeDashArray: [8, 6],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        isGuide: true,
        papelMeta: { guideType: 'marginBox' }
      });
      canvas.add(marginBox);
      marginBox.moveTo(1);
    }
  }

  function loadProject(project, pageIndex = 0) {
    currentProject = project;
    currentPageIndex = Math.max(0, Math.min(pageIndex, (project.pages?.length || 1) - 1));
    loadPageIntoCanvas(currentPageIndex, true);
  }

  function loadPageIntoCanvas(index, resetZoom = false) {
    if (!canvas || !currentProject || !currentProject.pages[index]) return;
    isHistoryPaused = true;
    currentPageIndex = index;
    const page = currentProject.pages[index];

    canvas.clear();
    buildPaperBackgroundAndGuides();

    const loadDone = () => {
      // Garante ordem correta das guias e estado de bloqueio
      buildPaperBackgroundAndGuides();
      canvas.getObjects().forEach((obj) => {
        if (!obj.isGuide) {
          ensureObjectMetadata(obj);
          if (obj.isLocked) {
            applyLockState(obj, true);
          }
        }
      });

      if (!page.history) {
        page.history = { stack: [serializeCurrentCanvas()], pointer: 0 };
      }

      isHistoryPaused = false;
      if (resetZoom) fitSheetToScreen();
      canvas.requestRenderAll();
      if (pageChangeCallback) pageChangeCallback(currentPageIndex, currentProject.pages.length);
      if (layersChangeCallback) layersChangeCallback(getLayersList());
      if (selectionChangeCallback) selectionChangeCallback(null);
    };

    if (page.canvasJson && Array.isArray(page.canvasJson.objects) && page.canvasJson.objects.length > 0) {
      fabric.util.enlivenObjects(page.canvasJson.objects, (enlivenedObjects) => {
        enlivenedObjects.forEach((obj) => {
          if (!obj.isGuide) {
            canvas.add(obj);
          }
        });
        loadDone();
      });
    } else {
      loadDone();
    }
  }

  function serializeCurrentCanvas() {
    if (!canvas) return { version: '5.3.0', objects: [] };
    const userObjects = canvas
      .getObjects()
      .filter((o) => !o.isGuide)
      .map((o) => o.toObject(CUSTOM_PROPS));
    return {
      version: fabric.version || '5.3.0',
      objects: userObjects
    };
  }

  function syncCurrentPageState() {
    if (!currentProject || !currentProject.pages[currentPageIndex] || !canvas) return;
    currentProject.pages[currentPageIndex].canvasJson = serializeCurrentCanvas();
  }

  function scheduleHistorySnapshot() {
    if (isHistoryPaused || !currentProject) return;
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => {
      pushHistorySnapshot();
      if (autoSaveCallback) autoSaveCallback();
    }, 280);
  }

  function pushHistorySnapshot() {
    if (isHistoryPaused || !currentProject) return;
    const page = currentProject.pages[currentPageIndex];
    if (!page) return;
    const snapshot = serializeCurrentCanvas();
    page.canvasJson = snapshot;

    if (!page.history) {
      page.history = { stack: [], pointer: -1 };
    }
    const { stack, pointer } = page.history;
    const nextStack = stack.slice(0, pointer + 1);
    const serializedStr = JSON.stringify(snapshot);
    if (nextStack.length > 0 && JSON.stringify(nextStack[nextStack.length - 1]) === serializedStr) {
      return;
    }
    nextStack.push(snapshot);
    if (nextStack.length > 35) {
      nextStack.shift();
    }
    page.history.stack = nextStack;
    page.history.pointer = nextStack.length - 1;
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    const page = currentProject?.pages?.[currentPageIndex];
    const undoBtn = document.getElementById('btnUndo');
    const redoBtn = document.getElementById('btnRedo');
    if (!page || !page.history) return;
    if (undoBtn) undoBtn.disabled = page.history.pointer <= 0;
    if (redoBtn) redoBtn.disabled = page.history.pointer >= page.history.stack.length - 1;
  }

  function undo() {
    const page = currentProject?.pages?.[currentPageIndex];
    if (!page || !page.history || page.history.pointer <= 0) return false;
    page.history.pointer -= 1;
    page.canvasJson = JSON.parse(JSON.stringify(page.history.stack[page.history.pointer]));
    loadPageIntoCanvas(currentPageIndex, false);
    updateHistoryButtons();
    if (autoSaveCallback) autoSaveCallback();
    return true;
  }

  function redo() {
    const page = currentProject?.pages?.[currentPageIndex];
    if (!page || !page.history || page.history.pointer >= page.history.stack.length - 1) return false;
    page.history.pointer += 1;
    page.canvasJson = JSON.parse(JSON.stringify(page.history.stack[page.history.pointer]));
    loadPageIntoCanvas(currentPageIndex, false);
    updateHistoryButtons();
    if (autoSaveCallback) autoSaveCallback();
    return true;
  }

  // --- FERRAMENTAS DE TEXTO ---
  function addText(options = {}) {
    if (!canvas || !currentProject) return null;
    if (isPanMode) setPanMode(false);
    const sheetW = window.PapelConfig.mmToPx(currentProject.widthMm);
    const sheetH = window.PapelConfig.mmToPx(currentProject.heightMm);

    const textbox = new fabric.Textbox(options.text || 'Toque duas vezes para editar', {
      left: options.left ?? Math.round(sheetW * 0.15),
      top: options.top ?? Math.round(sheetH * 0.15),
      width: options.width ?? Math.round(sheetW * 0.7),
      fontFamily: options.fontFamily || 'Arial, Helvetica, sans-serif',
      fontSize: options.fontSize || 28,
      fontWeight: options.fontWeight || 'normal',
      fontStyle: options.fontStyle || 'normal',
      underline: Boolean(options.underline),
      textAlign: options.textAlign || 'left',
      fill: options.fill || '#0f172a',
      charSpacing: options.charSpacing || 0,
      lineHeight: options.lineHeight || 1.2,
      opacity: options.opacity ?? 1,
      splitByGrapheme: false
    });
    ensureObjectMetadata(textbox);
    canvas.add(textbox);
    canvas.setActiveObject(textbox);
    canvas.requestRenderAll();
    return textbox;
  }

  function updateActiveText(props) {
    const obj = canvas?.getActiveObject();
    if (!obj || !['textbox', 'i-text', 'text'].includes(obj.type)) return;
    obj.set(props);
    if (props.text !== undefined) {
      obj.layerName = props.text.trim().slice(0, 22) || 'Texto';
    }
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
  }

  // --- FERRAMENTAS DE FORMAS ---
  function addShape(shapeType, options = {}) {
    if (!canvas || !currentProject) return null;
    if (isPanMode) setPanMode(false);
    const sheetW = window.PapelConfig.mmToPx(currentProject.widthMm);
    const sheetH = window.PapelConfig.mmToPx(currentProject.heightMm);
    const cx = options.left ?? Math.round(sheetW * 0.35);
    const cy = options.top ?? Math.round(sheetH * 0.35);
    const fill = options.fill !== undefined ? options.fill : '#2563eb';
    const stroke = options.stroke !== undefined ? options.stroke : '#1e3a8a';
    const strokeWidth = options.strokeWidth !== undefined ? options.strokeWidth : 2;

    let shape = null;
    switch (shapeType) {
      case 'square':
        shape = new fabric.Rect({
          left: cx,
          top: cy,
          width: 160,
          height: 160,
          fill,
          stroke,
          strokeWidth,
          rx: 4,
          ry: 4,
          layerName: 'Quadrado'
        });
        break;
      case 'rect':
        shape = new fabric.Rect({
          left: cx,
          top: cy,
          width: 260,
          height: 140,
          fill,
          stroke,
          strokeWidth,
          rx: 6,
          ry: 6,
          layerName: 'Retângulo'
        });
        break;
      case 'border':
        shape = new fabric.Rect({
          left: Math.round(sheetW * 0.08),
          top: Math.round(sheetH * 0.08),
          width: Math.round(sheetW * 0.84),
          height: Math.round(sheetH * 0.84),
          fill: 'transparent',
          stroke: '#0f172a',
          strokeWidth: 4,
          layerName: 'Borda / Moldura'
        });
        break;
      case 'circle':
        shape = new fabric.Circle({
          left: cx,
          top: cy,
          radius: 85,
          fill,
          stroke,
          strokeWidth,
          layerName: 'Círculo'
        });
        break;
      case 'triangle':
        shape = new fabric.Triangle({
          left: cx,
          top: cy,
          width: 170,
          height: 150,
          fill,
          stroke,
          strokeWidth,
          layerName: 'Triângulo'
        });
        break;
      case 'line':
        shape = new fabric.Line([cx, cy, cx + 260, cy], {
          stroke: '#0f172a',
          strokeWidth: 4,
          layerName: 'Linha'
        });
        break;
      case 'arrow': {
        const line = new fabric.Line([0, 12, 200, 12], {
          stroke: '#0f172a',
          strokeWidth: 4,
          originX: 'left',
          originY: 'center'
        });
        const head = new fabric.Triangle({
          width: 22,
          height: 24,
          fill: '#0f172a',
          left: 208,
          top: 12,
          angle: 90,
          originX: 'center',
          originY: 'center'
        });
        shape = new fabric.Group([line, head], {
          left: cx,
          top: cy,
          layerName: 'Seta',
          papelMeta: { isArrow: true }
        });
        break;
      }
      default:
        return null;
    }

    ensureObjectMetadata(shape);
    canvas.add(shape);
    canvas.setActiveObject(shape);
    canvas.requestRenderAll();
    return shape;
  }

  function updateActiveStyle(props) {
    const obj = canvas?.getActiveObject();
    if (!obj) return;

    if (obj.papelMeta?.isArrow && obj.type === 'group') {
      obj.getObjects().forEach((child) => {
        if (child.type === 'line' && props.stroke) child.set('stroke', props.stroke);
        if (child.type === 'line' && props.strokeWidth !== undefined) child.set('strokeWidth', props.strokeWidth);
        if (child.type === 'triangle' && props.stroke) child.set('fill', props.stroke);
      });
      if (props.opacity !== undefined) obj.set('opacity', props.opacity);
    } else {
      obj.set(props);
    }
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
  }

  // --- ORGANIZAÇÃO, CAMADAS, BLOQUEIO, AGRUPAMENTO, CLIPBOARD ---
  function bringToFront() {
    const obj = canvas?.getActiveObject();
    if (!obj) return;
    canvas.bringToFront(obj);
    keepGuidesAtBack();
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
    if (layersChangeCallback) layersChangeCallback(getLayersList());
  }

  function sendToBack() {
    const obj = canvas?.getActiveObject();
    if (!obj) return;
    canvas.sendToBack(obj);
    keepGuidesAtBack();
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
    if (layersChangeCallback) layersChangeCallback(getLayersList());
  }

  function keepGuidesAtBack() {
    if (!canvas) return;
    const guides = canvas.getObjects().filter((o) => o.isGuide);
    guides.forEach((g, i) => g.moveTo(i));
  }

  function duplicateActive() {
    const obj = canvas?.getActiveObject();
    if (!obj) return;
    obj.clone((cloned) => {
      canvas.discardActiveObject();
      cloned.set({
        left: (obj.left || 0) + 24,
        top: (obj.top || 0) + 24,
        evented: true,
        selectable: true,
        isLocked: false,
        id: generateId('dup'),
        layerName: `${obj.layerName || 'Elemento'} (cópia)`
      });
      if (cloned.type === 'activeSelection') {
        cloned.canvas = canvas;
        cloned.forEachObject((sub) => {
          sub.id = generateId('dup');
          canvas.add(sub);
        });
        cloned.setCoords();
      } else {
        canvas.add(cloned);
      }
      canvas.setActiveObject(cloned);
      canvas.requestRenderAll();
    }, CUSTOM_PROPS);
  }

  function copyActive() {
    const obj = canvas?.getActiveObject();
    if (!obj) return false;
    obj.clone((cloned) => {
      internalClipboard = cloned;
    }, CUSTOM_PROPS);
    return true;
  }

  function pasteClipboard() {
    if (!internalClipboard || !canvas) return false;
    internalClipboard.clone((cloned) => {
      canvas.discardActiveObject();
      cloned.set({
        left: (cloned.left || 40) + 28,
        top: (cloned.top || 40) + 28,
        evented: true,
        selectable: true,
        isLocked: false,
        id: generateId('paste')
      });
      if (cloned.type === 'activeSelection') {
        cloned.canvas = canvas;
        cloned.forEachObject((sub) => {
          sub.id = generateId('paste');
          canvas.add(sub);
        });
        cloned.setCoords();
      } else {
        canvas.add(cloned);
      }
      internalClipboard.top += 28;
      internalClipboard.left += 28;
      canvas.setActiveObject(cloned);
      canvas.requestRenderAll();
    }, CUSTOM_PROPS);
    return true;
  }

  function deleteActive() {
    const active = canvas?.getActiveObject();
    if (!active) return;
    if (active.type === 'activeSelection') {
      active.forEachObject((obj) => canvas.remove(obj));
      canvas.discardActiveObject();
    } else {
      canvas.remove(active);
    }
    canvas.requestRenderAll();
  }

  function applyLockState(obj, locked) {
    obj.isLocked = locked;
    obj.selectable = !locked && !isPanMode;
    obj.evented = !locked && !isPanMode;
    obj.lockMovementX = locked;
    obj.lockMovementY = locked;
    obj.lockRotation = locked;
    obj.lockScalingX = locked;
    obj.lockScalingY = locked;
    obj.hasControls = !locked;
  }

  function toggleLockActive() {
    const obj = canvas?.getActiveObject();
    if (!obj) return false;
    const nextState = !obj.isLocked;
    applyLockState(obj, nextState);
    if (nextState) canvas.discardActiveObject();
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
    if (layersChangeCallback) layersChangeCallback(getLayersList());
    return nextState;
  }

  function toggleLockById(id) {
    const obj = canvas?.getObjects().find((o) => o.id === id);
    if (!obj) return;
    applyLockState(obj, !obj.isLocked);
    if (obj.isLocked && canvas.getActiveObject() === obj) {
      canvas.discardActiveObject();
    }
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
    if (layersChangeCallback) layersChangeCallback(getLayersList());
  }

  function groupOrUngroupActive() {
    const active = canvas?.getActiveObject();
    if (!active) return null;
    if (active.type === 'activeSelection') {
      const group = active.toGroup();
      group.id = generateId('grp');
      group.layerName = 'Grupo';
      canvas.requestRenderAll();
      scheduleHistorySnapshot();
      return 'grouped';
    }
    if (active.type === 'group' && !active.papelMeta?.isArrow) {
      active.toActiveSelection();
      canvas.requestRenderAll();
      scheduleHistorySnapshot();
      return 'ungrouped';
    }
    return null;
  }

  function getLayersList() {
    if (!canvas) return [];
    const active = canvas.getActiveObject();
    return canvas
      .getObjects()
      .filter((o) => !o.isGuide)
      .map((obj, idx) => ({
        id: obj.id,
        name: obj.layerName || `Camada ${idx + 1}`,
        type: obj.type,
        locked: Boolean(obj.isLocked),
        visible: obj.visible !== false,
        selected: active === obj
      }))
      .reverse(); // Topo primeiro
  }

  function selectLayerById(id) {
    const obj = canvas?.getObjects().find((o) => o.id === id);
    if (!obj) return;
    if (obj.isLocked) {
      applyLockState(obj, false);
    }
    if (isPanMode) setPanMode(false);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  }

  function toggleVisibilityById(id) {
    const obj = canvas?.getObjects().find((o) => o.id === id);
    if (!obj) return;
    obj.visible = obj.visible === false;
    if (!obj.visible && canvas.getActiveObject() === obj) {
      canvas.discardActiveObject();
    }
    canvas.requestRenderAll();
    scheduleHistorySnapshot();
    if (layersChangeCallback) layersChangeCallback(getLayersList());
  }

  // --- GERENCIAMENTO DE MÚLTIPLAS PÁGINAS ---
  function addPage() {
    if (!currentProject) return;
    syncCurrentPageState();
    currentProject.pages.push({
      id: generateId('page'),
      backgroundColor: currentProject.backgroundColor || '#ffffff',
      canvasJson: { version: '5.3.0', objects: [] }
    });
    loadPageIntoCanvas(currentProject.pages.length - 1, false);
    if (autoSaveCallback) autoSaveCallback();
  }

  function duplicateCurrentPage() {
    if (!currentProject) return;
    syncCurrentPageState();
    const source = currentProject.pages[currentPageIndex];
    const clonedJson = JSON.parse(JSON.stringify(source.canvasJson || { version: '5.3.0', objects: [] }));
    currentProject.pages.splice(currentPageIndex + 1, 0, {
      id: generateId('page'),
      backgroundColor: source.backgroundColor || currentProject.backgroundColor || '#ffffff',
      canvasJson: clonedJson
    });
    loadPageIntoCanvas(currentPageIndex + 1, false);
    if (autoSaveCallback) autoSaveCallback();
  }

  function deleteCurrentPage() {
    if (!currentProject || currentProject.pages.length <= 1) return false;
    currentProject.pages.splice(currentPageIndex, 1);
    const nextIdx = Math.max(0, currentPageIndex - 1);
    loadPageIntoCanvas(nextIdx, false);
    if (autoSaveCallback) autoSaveCallback();
    return true;
  }

  function goToPage(index) {
    if (!currentProject || index < 0 || index >= currentProject.pages.length) return;
    syncCurrentPageState();
    loadPageIntoCanvas(index, false);
  }

  // Renderiza uma página específica em DataURL limpo (sem guias nem alças) para PDF / Impressão / Miniatura
  function renderPageToDataURL(pageIndex, targetDpi = 220, format = 'jpeg', quality = 0.92) {
    return new Promise((resolve, reject) => {
      if (!currentProject || !currentProject.pages[pageIndex]) {
        reject(new Error('Página não encontrada.'));
        return;
      }
      if (pageIndex === currentPageIndex) {
        syncCurrentPageState();
      }
      const page = currentProject.pages[pageIndex];
      const logicalW = window.PapelConfig.mmToPx(currentProject.widthMm);
      const logicalH = window.PapelConfig.mmToPx(currentProject.heightMm);
      const multiplier = Math.max(0.25, targetDpi / 96);

      const offscreenEl = document.createElement('canvas');
      offscreenEl.width = logicalW;
      offscreenEl.height = logicalH;
      const tempCanvas = new fabric.StaticCanvas(offscreenEl, {
        width: logicalW,
        height: logicalH,
        backgroundColor: page.backgroundColor || currentProject.backgroundColor || '#ffffff'
      });

      const objs = (page.canvasJson && page.canvasJson.objects) || [];
      fabric.util.enlivenObjects(objs, (enlivened) => {
        enlivened.forEach((o) => {
          if (!o.isGuide) tempCanvas.add(o);
        });
        tempCanvas.renderAll();
        const dataUrl = tempCanvas.toDataURL({
          format,
          quality,
          multiplier
        });
        tempCanvas.dispose();
        resolve(dataUrl);
      });
    });
  }

  return {
    init,
    getCanvas: () => canvas,
    getProject: () => currentProject,
    getCurrentPageIndex: () => currentPageIndex,
    loadProject,
    syncCurrentPageState,
    fitSheetToScreen,
    zoomBy,
    setPanMode,
    getPanMode,
    addText,
    updateActiveText,
    addShape,
    updateActiveStyle,
    bringToFront,
    sendToBack,
    duplicateActive,
    copyActive,
    pasteClipboard,
    deleteActive,
    toggleLockActive,
    toggleLockById,
    groupOrUngroupActive,
    getLayersList,
    selectLayerById,
    toggleVisibilityById,
    undo,
    redo,
    addPage,
    duplicateCurrentPage,
    deleteCurrentPage,
    goToPage,
    renderPageToDataURL,
    generateId,
    ensureObjectMetadata
  };
})();
