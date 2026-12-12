/**
 * Módulo de Digitalização de Documentos (Scanner Mobile Offline)
 * - Importação de fotografia / câmera
 * - Detecção automática de bordas do documento (gradiente Sobel + região de contraste)
 * - Ajuste manual dos 4 cantos com correção real de perspectiva (Homografia 8x8)
 * - Filtros de melhoria de legibilidade: Original, Cor Mágica, Tons de Cinza, Preto & Branco Adaptativo
 * - Inserção direta na folha atual ou geração imediata de PDF validado
 */
window.PapelScanner = (function () {
  let sourceImage = null;
  let corners = [
    { x: 0.1, y: 0.1 },
    { x: 0.9, y: 0.1 },
    { x: 0.9, y: 0.9 },
    { x: 0.1, y: 0.9 }
  ];
  let currentFilter = 'magic';
  let processedDataUrl = null;

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('Selecione ou capture uma foto do documento.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          sourceImage = img;
          corners = detectDocumentCorners(img);
          resolve(img);
        };
        img.onerror = () => reject(new Error('Não foi possível abrir a imagem selecionada.'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Erro na leitura da fotografia.'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Detecção automática aproximada das bordas do documento via análise de gradiente e luminância
   */
  function detectDocumentCorners(img) {
    try {
      const sampleW = 180;
      const scale = sampleW / Math.max(img.naturalWidth, img.naturalHeight);
      const w = Math.max(40, Math.round(img.naturalWidth * scale));
      const h = Math.max(40, Math.round(img.naturalHeight * scale));

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);

      const gray = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const idx = i * 4;
        gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }

      // Encontra pontos de borda fortes nas 4 regiões quadrantes
      let bestTL = { score: -1, x: Math.round(w * 0.08), y: Math.round(h * 0.08) };
      let bestTR = { score: -1, x: Math.round(w * 0.92), y: Math.round(h * 0.08) };
      let bestBR = { score: -1, x: Math.round(w * 0.92), y: Math.round(h * 0.92) };
      let bestBL = { score: -1, x: Math.round(w * 0.08), y: Math.round(h * 0.92) };

      const marginX = Math.max(3, Math.round(w * 0.04));
      const marginY = Math.max(3, Math.round(h * 0.04));

      for (let y = marginY; y < h - marginY; y++) {
        for (let x = marginX; x < w - marginX; x++) {
          const gx = Math.abs(gray[y * w + (x + 1)] - gray[y * w + (x - 1)]);
          const gy = Math.abs(gray[(y + 1) * w + x] - gray[(y - 1) * w + x]);
          const edge = gx + gy;
          if (edge < 45) continue;

          const nx = x / w;
          const ny = y / h;

          // Score favorece bordas fortes próximas aos cantos externos do documento
          if (nx < 0.45 && ny < 0.45) {
            const s = edge * (1.2 - (nx + ny));
            if (s > bestTL.score) bestTL = { score: s, x, y };
          } else if (nx > 0.55 && ny < 0.45) {
            const s = edge * (1.2 - ((1 - nx) + ny));
            if (s > bestTR.score) bestTR = { score: s, x, y };
          } else if (nx > 0.55 && ny > 0.55) {
            const s = edge * (1.2 - ((1 - nx) + (1 - ny)));
            if (s > bestBR.score) bestBR = { score: s, x, y };
          } else if (nx < 0.45 && ny > 0.55) {
            const s = edge * (1.2 - (nx + (1 - ny)));
            if (s > bestBL.score) bestBL = { score: s, x, y };
          }
        }
      }

      return [
        { x: bestTL.x / w, y: bestTL.y / h },
        { x: bestTR.x / w, y: bestTR.y / h },
        { x: bestBR.x / w, y: bestBR.y / h },
        { x: bestBL.x / w, y: bestBL.y / h }
      ];
    } catch (_) {
      return [
        { x: 0.08, y: 0.08 },
        { x: 0.92, y: 0.08 },
        { x: 0.92, y: 0.92 },
        { x: 0.08, y: 0.92 }
      ];
    }
  }

  /**
   * Resolve matriz de homografia 3x3 (dest -> src) para correção real de perspectiva
   */
  function computeHomographyMatrix(srcPts, dstW, dstH) {
    const dstPts = [
      { x: 0, y: 0 },
      { x: dstW, y: 0 },
      { x: dstW, y: dstH },
      { x: 0, y: dstH }
    ];

    // Mapeia dstPts -> srcPts
    const A = [];
    const B = [];
    for (let i = 0; i < 4; i++) {
      const x = dstPts[i].x;
      const y = dstPts[i].y;
      const u = srcPts[i].x;
      const v = srcPts[i].y;
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      B.push(v);
    }

    // Eliminação de Gauss com pivoteamento parcial
    const n = 8;
    for (let col = 0; col < n; col++) {
      let maxRow = col;
      for (let row = col + 1; row < n; row++) {
        if (Math.abs(A[row][col]) > Math.abs(A[maxRow][col])) maxRow = row;
      }
      [A[col], A[maxRow]] = [A[maxRow], A[col]];
      [B[col], B[maxRow]] = [B[maxRow], B[col]];

      const pivot = A[col][col] || 1e-10;
      for (let row = col + 1; row < n; row++) {
        const factor = A[row][col] / pivot;
        for (let k = col; k < n; k++) {
          A[row][k] -= factor * A[col][k];
        }
        B[row] -= factor * B[col];
      }
    }

    const h = new Array(9);
    h[8] = 1;
    for (let row = n - 1; row >= 0; row--) {
      let sum = B[row];
      for (let col = row + 1; col < n; col++) {
        sum -= A[row][col] * h[col];
      }
      h[row] = sum / (A[row][row] || 1e-10);
    }
    return h;
  }

  function applyPerspectiveAndFilter(filterName = currentFilter) {
    if (!sourceImage) throw new Error('Nenhuma imagem carregada no scanner.');
    currentFilter = filterName;

    const maxSrcSide = 1600;
    const scale = Math.min(1, maxSrcSide / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight));
    const srcW = Math.round(sourceImage.naturalWidth * scale);
    const srcH = Math.round(sourceImage.naturalHeight * scale);

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = srcW;
    srcCanvas.height = srcH;
    const srcCtx = srcCanvas.getContext('2d');
    srcCtx.drawImage(sourceImage, 0, 0, srcW, srcH);
    const srcImgData = srcCtx.getImageData(0, 0, srcW, srcH);
    const sData = srcImgData.data;

    const pts = corners.map((c) => ({ x: c.x * srcW, y: c.y * srcH }));
    const topW = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const botW = Math.hypot(pts[2].x - pts[3].x, pts[2].y - pts[3].y);
    const leftH = Math.hypot(pts[3].x - pts[0].x, pts[3].y - pts[0].y);
    const rightH = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);

    const outW = Math.max(120, Math.round((topW + botW) / 2));
    const outH = Math.max(120, Math.round((leftH + rightH) / 2));

    const H = computeHomographyMatrix(pts, outW, outH);
    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = outW;
    dstCanvas.height = outH;
    const dstCtx = dstCanvas.getContext('2d');
    const dstImgData = dstCtx.createImageData(outW, outH);
    const dData = dstImgData.data;

    for (let y = 0; y < outH; y++) {
      for (let x = 0; x < outW; x++) {
        const denom = H[6] * x + H[7] * y + 1;
        const u = (H[0] * x + H[1] * y + H[2]) / denom;
        const v = (H[3] * x + H[4] * y + H[5]) / denom;

        const dIdx = (y * outW + x) * 4;
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);

        if (x0 < 0 || y0 < 0 || x0 >= srcW - 1 || y0 >= srcH - 1) {
          dData[dIdx] = 255;
          dData[dIdx + 1] = 255;
          dData[dIdx + 2] = 255;
          dData[dIdx + 3] = 255;
          continue;
        }

        // Interpolação bilinear para nitidez de texto
        const fx = u - x0;
        const fy = v - y0;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const i00 = (y0 * srcW + x0) * 4;
        const i10 = (y0 * srcW + (x0 + 1)) * 4;
        const i01 = ((y0 + 1) * srcW + x0) * 4;
        const i11 = ((y0 + 1) * srcW + (x0 + 1)) * 4;

        dData[dIdx] = sData[i00] * w00 + sData[i10] * w10 + sData[i01] * w01 + sData[i11] * w11;
        dData[dIdx + 1] = sData[i00 + 1] * w00 + sData[i10 + 1] * w10 + sData[i01 + 1] * w01 + sData[i11 + 1] * w11;
        dData[dIdx + 2] = sData[i00 + 2] * w00 + sData[i10 + 2] * w10 + sData[i01 + 2] * w01 + sData[i11 + 2] * w11;
        dData[dIdx + 3] = 255;
      }
    }

    applyEnhancementFilter(dData, outW, outH, filterName);
    dstCtx.putImageData(dstImgData, 0, 0);
    processedDataUrl = dstCanvas.toDataURL('image/jpeg', 0.94);
    return processedDataUrl;
  }

  function applyEnhancementFilter(data, w, h, filterName) {
    if (filterName === 'original') return;

    if (filterName === 'grayscale') {
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const boosted = Math.max(0, Math.min(255, (lum - 128) * 1.25 + 134));
        data[i] = data[i + 1] = data[i + 2] = boosted;
      }
      return;
    }

    if (filterName === 'magic') {
      // Clareamento de papel + aumento de contraste e nitidez das tintas
      for (let i = 0; i < data.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          let val = (data[i + c] - 115) * 1.38 + 142;
          if (val > 215) val = 255;
          data[i + c] = Math.max(0, Math.min(255, val));
        }
      }
      return;
    }

    if (filterName === 'bw') {
      // Limiarização adaptativa local (remove sombras de celular e deixa texto nítido)
      const total = w * h;
      const gray = new Uint8Array(total);
      const integral = new Float64Array((w + 1) * (h + 1));

      for (let y = 0; y < h; y++) {
        let rowSum = 0;
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const lum = Math.round(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
          gray[y * w + x] = lum;
          rowSum += lum;
          integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
        }
      }

      const radius = Math.max(12, Math.round(Math.min(w, h) / 24));
      const t = 0.12; // sensibilidade ao texto

      for (let y = 0; y < h; y++) {
        const y1 = Math.max(0, y - radius);
        const y2 = Math.min(h - 1, y + radius);
        for (let x = 0; x < w; x++) {
          const x1 = Math.max(0, x - radius);
          const x2 = Math.min(w - 1, x + radius);
          const count = (x2 - x1 + 1) * (y2 - y1 + 1);
          const sum =
            integral[(y2 + 1) * (w + 1) + (x2 + 1)] -
            integral[y1 * (w + 1) + (x2 + 1)] -
            integral[(y2 + 1) * (w + 1) + x1] +
            integral[y1 * (w + 1) + x1];
          const mean = sum / count;
          const isInk = gray[y * w + x] < mean * (1 - t);
          const val = isInk ? 12 : 255;
          const idx = (y * w + x) * 4;
          data[idx] = data[idx + 1] = data[idx + 2] = val;
        }
      }
    }
  }

  function insertScannedIntoCurrentSheet() {
    return new Promise((resolve, reject) => {
      if (!processedDataUrl) {
        reject(new Error('Processe o documento digitalizado primeiro.'));
        return;
      }
      const canvas = window.PapelEditor.getCanvas();
      const project = window.PapelEditor.getProject();
      if (!canvas || !project) {
        reject(new Error('Abra ou crie uma folha primeiro.'));
        return;
      }

      const sheetW = window.PapelConfig.mmToPx(project.widthMm);
      const sheetH = window.PapelConfig.mmToPx(project.heightMm);
      const margin = window.PapelConfig.mmToPx(10);

      fabric.Image.fromURL(processedDataUrl, (fImg) => {
        const availW = sheetW - margin * 2;
        const availH = sheetH - margin * 2;
        const scale = Math.min(availW / fImg.width, availH / fImg.height);
        fImg.set({
          left: Math.round((sheetW - fImg.width * scale) / 2),
          top: Math.round((sheetH - fImg.height * scale) / 2),
          scaleX: scale,
          scaleY: scale,
          layerName: 'Documento Digitalizado'
        });
        window.PapelEditor.ensureObjectMetadata(fImg);
        canvas.add(fImg);
        canvas.setActiveObject(fImg);
        canvas.requestRenderAll();
        resolve(fImg);
      });
    });
  }

  async function exportScannedDirectToPdf() {
    if (!processedDataUrl) {
      throw new Error('Processe uma digitalização antes de gerar o PDF.');
    }
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = processedDataUrl;
    });

    const pageW = 210;
    const pageH = 297;
    const margin = 8;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const ratio = Math.min(maxW / img.width, maxH / img.height);
    const drawW = img.width * ratio;
    const drawH = img.height * ratio;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    pdf.addImage(processedDataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
    const blob = pdf.output('blob');
    const filename = `Digitalizacao_PapelStudio_${Date.now()}.pdf`;
    await window.PapelPdfExport.savePdfBlobToDevice(blob, filename);
    return filename;
  }

  return {
    loadImageFromFile,
    getSourceImage: () => sourceImage,
    getCorners: () => corners,
    setCorner: (idx, nx, ny) => {
      if (corners[idx]) {
        corners[idx].x = Math.max(0, Math.min(1, nx));
        corners[idx].y = Math.max(0, Math.min(1, ny));
      }
    },
    applyPerspectiveAndFilter,
    getProcessedDataUrl: () => processedDataUrl,
    insertScannedIntoCurrentSheet,
    exportScannedDirectToPdf
  };
})();
