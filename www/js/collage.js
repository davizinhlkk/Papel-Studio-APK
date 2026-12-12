/**
 * Módulo de Montagem de Fotografias (Colagem / Grade Imprimível)
 * Suporta layouts de 1, 2, 4, 6, 9 fotos ou grade personalizada (linhas x colunas),
 * com controle de margens, espaçamento entre fotos, bordas, cor de moldura e recorte proporcional.
 */
window.PapelCollage = (function () {
  const LAYOUT_PRESETS = {
    '1': { label: '1 Foto (Página Inteira)', rows: 1, cols: 1 },
    '2': { label: '2 Fotos (1×2 Vertical)', rows: 2, cols: 1 },
    '4': { label: '4 Fotos (Grade 2×2)', rows: 2, cols: 2 },
    '6': { label: '6 Fotos (Grade 3×2)', rows: 3, cols: 2 },
    '9': { label: '9 Fotos (Grade 3×3)', rows: 3, cols: 3 },
    'custom': { label: 'Grade Personalizada', rows: 2, cols: 3 }
  };

  function renderFittedCellImage(imgElement, cellW, cellH, borderWidth, borderColor, fitMode = 'cover') {
    const outW = Math.max(40, Math.round(cellW * 2)); // 2x supersampling para nitidez na impressão
    const outH = Math.max(40, Math.round(cellH * 2));
    const bw = Math.round((Number(borderWidth) || 0) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);

    const innerX = bw;
    const innerY = bw;
    const innerW = Math.max(10, outW - bw * 2);
    const innerH = Math.max(10, outH - bw * 2);

    const srcW = imgElement.naturalWidth || imgElement.width;
    const srcH = imgElement.naturalHeight || imgElement.height;

    if (fitMode === 'contain') {
      const scale = Math.min(innerW / srcW, innerH / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = innerX + (innerW - drawW) / 2;
      const dy = innerY + (innerH - drawH) / 2;
      ctx.drawImage(imgElement, 0, 0, srcW, srcH, dx, dy, drawW, drawH);
    } else {
      // Cover mantendo proporção exata sem distorcer rostos ou objetos
      const srcRatio = srcW / srcH;
      const dstRatio = innerW / innerH;
      let sx = 0, sy = 0, sw = srcW, sh = srcH;
      if (srcRatio > dstRatio) {
        sw = Math.round(srcH * dstRatio);
        sx = Math.round((srcW - sw) / 2);
      } else {
        sh = Math.round(srcW / dstRatio);
        sy = Math.round((srcH - sh) / 2);
      }
      ctx.drawImage(imgElement, sx, sy, sw, sh, innerX, innerY, innerW, innerH);
    }

    if (bw > 0) {
      ctx.strokeStyle = borderColor || '#ffffff';
      ctx.lineWidth = bw;
      ctx.strokeRect(bw / 2, bw / 2, outW - bw, outH - bw);
    }

    return canvas.toDataURL('image/jpeg', 0.94);
  }

  function loadImageElement(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Falha ao carregar foto da montagem.'));
      img.src = dataUrl;
    });
  }

  async function applyCollageToSheet(options) {
    const canvas = window.PapelEditor.getCanvas();
    const project = window.PapelEditor.getProject();
    if (!canvas || !project) throw new Error('Nenhum documento aberto no editor.');

    if (window.PapelEditor.getPanMode()) {
      window.PapelEditor.setPanMode(false);
    }

    const rows = Math.max(1, Math.min(8, Number(options.rows) || 2));
    const cols = Math.max(1, Math.min(8, Number(options.cols) || 2));
    const marginMm = Math.max(0, Math.min(50, Number(options.marginMm) ?? 10));
    const gapMm = Math.max(0, Math.min(30, Number(options.gapMm) ?? 4));
    const borderWidth = Math.max(0, Math.min(20, Number(options.borderWidth) ?? 2));
    const borderColor = options.borderColor || '#cbd5e1';
    const fitMode = options.fitMode || 'cover';
    const files = Array.from(options.files || []);

    const sheetW = window.PapelConfig.mmToPx(project.widthMm);
    const sheetH = window.PapelConfig.mmToPx(project.heightMm);
    const marginPx = window.PapelConfig.mmToPx(marginMm);
    const gapPx = window.PapelConfig.mmToPx(gapMm);

    const usableW = Math.max(40, sheetW - marginPx * 2 - gapPx * (cols - 1));
    const usableH = Math.max(40, sheetH - marginPx * 2 - gapPx * (rows - 1));
    const cellW = usableW / cols;
    const cellH = usableH / rows;

    const totalSlots = rows * cols;
    const loadedPhotos = [];
    for (let i = 0; i < Math.min(files.length, totalSlots); i++) {
      const opt = await window.PapelImages.readFileAsOptimizedDataURL(files[i], 2400);
      const el = await loadImageElement(opt.dataUrl);
      loadedPhotos.push(el);
    }

    let slotIndex = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const left = Math.round(marginPx + c * (cellW + gapPx));
        const top = Math.round(marginPx + r * (cellH + gapPx));

        if (slotIndex < loadedPhotos.length) {
          const fittedUrl = renderFittedCellImage(
            loadedPhotos[slotIndex],
            cellW,
            cellH,
            borderWidth,
            borderColor,
            fitMode
          );
          await new Promise((resolve) => {
            fabric.Image.fromURL(fittedUrl, (fImg) => {
              fImg.set({
                left,
                top,
                scaleX: cellW / fImg.width,
                scaleY: cellH / fImg.height,
                layerName: `Foto Grade #${slotIndex + 1}`
              });
              window.PapelEditor.ensureObjectMetadata(fImg);
              canvas.add(fImg);
              resolve();
            });
          });
        } else {
          // Cria moldura editável caso o usuário tenha enviado menos fotos que células
          const placeholder = new fabric.Rect({
            left,
            top,
            width: Math.round(cellW),
            height: Math.round(cellH),
            fill: '#f1f5f9',
            stroke: borderColor || '#94a3b8',
            strokeWidth: Math.max(1, borderWidth),
            strokeDashArray: [6, 4],
            layerName: `Espaço Foto #${slotIndex + 1}`
          });
          window.PapelEditor.ensureObjectMetadata(placeholder);
          canvas.add(placeholder);
        }
        slotIndex++;
      }
    }

    canvas.requestRenderAll();
    return { totalSlots, placedPhotos: loadedPhotos.length };
  }

  return {
    LAYOUT_PRESETS,
    applyCollageToSheet
  };
})();
