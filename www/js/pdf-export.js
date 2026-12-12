/**
 * Módulo Real de Exportação PDF (jsPDF + Multi-Página + Capacitor Android + Preview)
 * Respeita dimensões físicas exatas em milímetros (mm), preserva proporções,
 * suporta múltiplas páginas, qualidade selecionável e visualização prévia.
 */
window.PapelPdfExport = (function () {
  let lastGeneratedPdf = null; // { blob, filename, pageImages, widthMm, heightMm, sizeBytes }

  function sanitizeFilename(name) {
    const clean = (name || 'Documento_PapelStudio')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `${clean || 'Documento'}.pdf`;
  }

  async function buildPdfFromCurrentProject(qualityKey = 'high', onProgress = null) {
    const project = window.PapelEditor.getProject();
    if (!project) throw new Error('Nenhum projeto aberto para exportar.');
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('Biblioteca jsPDF não carregada. Verifique a instalação offline.');
    }

    window.PapelEditor.syncCurrentPageState();
    const qCfg = window.PapelConfig.EXPORT_QUALITIES[qualityKey] || window.PapelConfig.EXPORT_QUALITIES.high;

    const widthMm = Number(project.widthMm);
    const heightMm = Number(project.heightMm);
    const orientation = widthMm > heightMm ? 'landscape' : 'portrait';

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: [widthMm, heightMm],
      compress: true
    });

    const totalPages = project.pages.length;
    const pageImages = [];

    for (let i = 0; i < totalPages; i++) {
      if (onProgress) {
        onProgress(Math.round(((i + 0.5) / totalPages) * 100), `Renderizando página ${i + 1} de ${totalPages}...`);
      }
      const dataUrl = await window.PapelEditor.renderPageToDataURL(
        i,
        qCfg.dpi,
        'jpeg',
        qCfg.jpegQuality
      );
      pageImages.push(dataUrl);

      if (i > 0) {
        pdf.addPage([widthMm, heightMm], orientation);
      }
      pdf.addImage(dataUrl, 'JPEG', 0, 0, widthMm, heightMm, `page_${i + 1}`, 'FAST');
    }

    if (onProgress) onProgress(100, 'Gerando arquivo PDF binário...');

    const blob = pdf.output('blob');
    const filename = sanitizeFilename(project.title);

    lastGeneratedPdf = {
      blob,
      filename,
      pageImages,
      widthMm,
      heightMm,
      totalPages,
      sizeBytes: blob.size,
      qualityLabel: qCfg.label
    };

    return lastGeneratedPdf;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result || '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function savePdfBlobToDevice(blob, filename) {
    // 1. Integração nativa Capacitor Android (se disponível)
    const capPlugins = window.Capacitor?.Plugins;
    if (window.Capacitor?.isNativePlatform?.() && capPlugins?.Filesystem) {
      const base64Data = await blobToBase64(blob);
      const saved = await capPlugins.Filesystem.writeFile({
        path: `PapelStudio/${filename}`,
        data: base64Data,
        directory: 'DOCUMENTS',
        recursive: true
      });
      return { method: 'capacitor', uri: saved.uri, filename };
    }

    // 2. Download direto padrão HTML5 (funciona em WebView Android moderno e navegadores)
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
    return { method: 'download', filename };
  }

  async function sharePdfBlob(blob, filename) {
    // 1. Capacitor Share + Filesystem no Android
    const capPlugins = window.Capacitor?.Plugins;
    if (window.Capacitor?.isNativePlatform?.() && capPlugins?.Filesystem && capPlugins?.Share) {
      const base64Data = await blobToBase64(blob);
      const written = await capPlugins.Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: 'CACHE'
      });
      await capPlugins.Share.share({
        title: filename,
        text: 'Documento criado no PAPEL STUDIO',
        url: written.uri,
        dialogTitle: 'Compartilhar PDF'
      });
      return true;
    }

    // 2. Web Share API Level 2 (arquivos)
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      await navigator.share({
        title: filename,
        text: 'Documento criado no PAPEL STUDIO',
        files: [file]
      });
      return true;
    }

    // 3. Fallback seguro: baixa o arquivo caso o dispositivo não suporte compartilhamento direto
    await savePdfBlobToDevice(blob, filename);
    return false;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 1024) return `${bytes || 0} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return {
    buildPdfFromCurrentProject,
    savePdfBlobToDevice,
    sharePdfBlob,
    getLastGeneratedPdf: () => lastGeneratedPdf,
    formatBytes
  };
})();
