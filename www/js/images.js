/**
 * Módulo de Importação, Otimização e Recorte de Imagens (JPG, JPEG, PNG, WebP)
 */
window.PapelImages = (function () {
  const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

  function readFileAsOptimizedDataURL(file, maxDimension = 2400) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('Nenhum arquivo selecionado.'));
        return;
      }
      const extOk = /\.(jpe?g|png|webp)$/i.test(file.name || '');
      if (!ALLOWED_TYPES.includes(file.type) && !extOk) {
        reject(new Error('Formato não suportado. Utilize JPG, JPEG, PNG ou WebP.'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.naturalWidth;
          let h = img.naturalHeight;
          if (w <= maxDimension && h <= maxDimension) {
            resolve({ dataUrl: e.target.result, width: w, height: h });
            return;
          }
          const scale = maxDimension / Math.max(w, h);
          const targetW = Math.round(w * scale);
          const targetH = Math.round(h * scale);
          const off = document.createElement('canvas');
          off.width = targetW;
          off.height = targetH;
          const ctx = off.getContext('2d');
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          resolve({
            dataUrl: off.toDataURL(outputMime, 0.92),
            width: targetW,
            height: targetH
          });
        };
        img.onerror = () => reject(new Error('Falha ao decodificar a imagem selecionada.'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo de imagem.'));
      reader.readAsDataURL(file);
    });
  }

  async function importFilesToCanvas(fileList) {
    const canvas = window.PapelEditor.getCanvas();
    const project = window.PapelEditor.getProject();
    if (!canvas || !project) return 0;

    if (window.PapelEditor.getPanMode()) {
      window.PapelEditor.setPanMode(false);
    }

    const files = Array.from(fileList || []);
    if (files.length === 0) return 0;

    const sheetW = window.PapelConfig.mmToPx(project.widthMm);
    const sheetH = window.PapelConfig.mmToPx(project.heightMm);
    const maxDim = window.PapelAppState?.settings?.maxImageDimensionPx || 2400;

    let addedCount = 0;
    for (let i = 0; i < files.length; i++) {
      const optimized = await readFileAsOptimizedDataURL(files[i], maxDim);
      await new Promise((resolve) => {
        fabric.Image.fromURL(optimized.dataUrl, (fImg) => {
          const maxTargetW = sheetW * 0.55;
          const maxTargetH = sheetH * 0.55;
          const scale = Math.min(maxTargetW / fImg.width, maxTargetH / fImg.height, 1);

          fImg.set({
            left: Math.round((sheetW - fImg.width * scale) / 2) + i * 18,
            top: Math.round((sheetH - fImg.height * scale) / 2) + i * 18,
            scaleX: scale,
            scaleY: scale,
            layerName: (files[i].name || `Imagem ${i + 1}`).replace(/\.[^/.]+$/, '').slice(0, 22)
          });
          window.PapelEditor.ensureObjectMetadata(fImg);
          canvas.add(fImg);
          canvas.setActiveObject(fImg);
          addedCount++;
          resolve();
        });
      });
    }
    canvas.requestRenderAll();
    return addedCount;
  }

  /**
   * Aplica recorte percentual (top, right, bottom, left entre 0 e 0.45) na imagem selecionada
   */
  function cropActiveImage(cropInsets) {
    return new Promise((resolve, reject) => {
      const canvas = window.PapelEditor.getCanvas();
      const active = canvas?.getActiveObject();
      if (!active || active.type !== 'image') {
        reject(new Error('Selecione uma imagem na folha antes de recortar.'));
        return;
      }

      const el = active.getElement();
      const natW = el.naturalWidth || el.width;
      const natH = el.naturalHeight || el.height;

      const leftPct = Math.max(0, Math.min(0.45, Number(cropInsets.left) || 0));
      const rightPct = Math.max(0, Math.min(0.45, Number(cropInsets.right) || 0));
      const topPct = Math.max(0, Math.min(0.45, Number(cropInsets.top) || 0));
      const bottomPct = Math.max(0, Math.min(0.45, Number(cropInsets.bottom) || 0));

      const sx = Math.round(natW * leftPct);
      const sy = Math.round(natH * topPct);
      const sw = Math.max(10, Math.round(natW * (1 - leftPct - rightPct)));
      const sh = Math.max(10, Math.round(natH * (1 - topPct - bottomPct)));

      const off = document.createElement('canvas');
      off.width = sw;
      off.height = sh;
      const ctx = off.getContext('2d');
      ctx.drawImage(el, sx, sy, sw, sh, 0, 0, sw, sh);

      const croppedDataUrl = off.toDataURL('image/png');
      const prevLeft = active.left;
      const prevTop = active.top;
      const prevAngle = active.angle;
      const prevOpacity = active.opacity;
      const prevName = active.layerName;
      const prevScaleX = active.scaleX;
      const prevScaleY = active.scaleY;

      fabric.Image.fromURL(croppedDataUrl, (newImg) => {
        newImg.set({
          left: prevLeft + sx * prevScaleX,
          top: prevTop + sy * prevScaleY,
          scaleX: prevScaleX,
          scaleY: prevScaleY,
          angle: prevAngle,
          opacity: prevOpacity,
          layerName: prevName
        });
        window.PapelEditor.ensureObjectMetadata(newImg);
        canvas.remove(active);
        canvas.add(newImg);
        canvas.setActiveObject(newImg);
        canvas.requestRenderAll();
        resolve(newImg);
      });
    });
  }

  return {
    readFileAsOptimizedDataURL,
    importFilesToCanvas,
    cropActiveImage
  };
})();
