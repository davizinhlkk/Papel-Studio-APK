/**
 * Carregador Offline-First para Fabric.js e jsPDF.
 * Prioriza arquivos locais em ./vendor/ (APK Capacitor offline).
 * Caso ainda não tenham sido copiados localmente em ambiente de desenvolvimento web,
 * carrega via fallback e permite cacheamento pelo Service Worker.
 */
window.PapelVendorLoader = (function () {
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = () => resolve(src);
      script.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
      document.head.appendChild(script);
    });
  }

  async function loadWithFallback(localPath, fallbackUrl, checkGlobal) {
    if (window[checkGlobal]) return true;
    try {
      await loadScript(localPath);
      if (window[checkGlobal]) return true;
    } catch (_) {
      // Tenta fallback caso esteja rodando fora do pacote empacotado
    }
    await loadScript(fallbackUrl);
    return Boolean(window[checkGlobal]);
  }

  async function init() {
    await loadWithFallback(
      './vendor/fabric.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js',
      'fabric'
    );
    await loadWithFallback(
      './vendor/jspdf.umd.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
      'jspdf'
    );
  }

  return { init };
})();
