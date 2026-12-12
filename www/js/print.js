/**
 * Módulo de Impressão Física (Android Print Spooler & Web Print)
 * Injeta regra @page com dimensões exatas em milímetros (mm) e renderiza todas as páginas
 * em alta resolução para impressão sem distorções ou cabeçalhos indesejados.
 */
window.PapelPrint = (function () {
  async function printCurrentProject() {
    const project = window.PapelEditor.getProject();
    if (!project) throw new Error('Nenhum projeto aberto para imprimir.');

    window.PapelEditor.syncCurrentPageState();
    const widthMm = Number(project.widthMm);
    const heightMm = Number(project.heightMm);
    const totalPages = project.pages.length;

    const pageUrls = [];
    for (let i = 0; i < totalPages; i++) {
      const url = await window.PapelEditor.renderPageToDataURL(i, 260, 'png', 1.0);
      pageUrls.push(url);
    }

    // Cria área de impressão dedicada no DOM com CSS @page exato
    let printRoot = document.getElementById('papelPrintRoot');
    if (!printRoot) {
      printRoot = document.createElement('div');
      printRoot.id = 'papelPrintRoot';
      document.body.appendChild(printRoot);
    }

    let dynamicStyle = document.getElementById('papelDynamicPageStyle');
    if (!dynamicStyle) {
      dynamicStyle = document.createElement('style');
      dynamicStyle.id = 'papelDynamicPageStyle';
      document.head.appendChild(dynamicStyle);
    }

    dynamicStyle.textContent = `
      @media print {
        @page {
          size: ${widthMm}mm ${heightMm}mm;
          margin: 0 !important;
        }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
        }
        body > *:not(#papelPrintRoot) {
          display: none !important;
        }
        #papelPrintRoot {
          display: block !important;
          width: ${widthMm}mm;
        }
        .papel-print-page {
          width: ${widthMm}mm;
          height: ${heightMm}mm;
          page-break-after: always;
          break-after: page;
          overflow: hidden;
          margin: 0;
          padding: 0;
        }
        .papel-print-page:last-child {
          page-break-after: auto;
          break-after: auto;
        }
        .papel-print-page img {
          width: 100%;
          height: 100%;
          object-fit: fill;
          display: block;
        }
      }
    `;

    printRoot.innerHTML = pageUrls
      .map(
        (src, idx) =>
          `<div class="papel-print-page"><img src="${src}" alt="Página ${idx + 1}" /></div>`
      )
      .join('');

    // Aguarda carregamento das imagens no DOM antes de chamar o spooler de impressão
    const imgs = Array.from(printRoot.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise((res) => {
            if (img.complete) res();
            else {
              img.onload = res;
              img.onerror = res;
            }
          })
      )
    );

    window.print();
  }

  return {
    printCurrentProject
  };
})();
