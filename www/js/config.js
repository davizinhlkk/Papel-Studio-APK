/**
 * Módulo de Configuração e Constantes Físicas (PAPEL STUDIO)
 * Define dimensões reais em milímetros (mm), fator de conversão DPI,
 * fontes seguras para impressão e paletas de cores.
 */
window.PapelConfig = (function () {
  // 96 DPI padrão CSS -> 3.7795275591 pixels lógicos por milímetro
  const PX_PER_MM = 96 / 25.4;

  const PAPER_FORMATS = {
    A4: {
      id: 'A4',
      name: 'A4',
      label: 'A4 (210 × 297 mm)',
      widthMm: 210,
      heightMm: 297,
      description: 'Padrão internacional para documentos, provas e relatórios'
    },
    A3: {
      id: 'A3',
      name: 'A3',
      label: 'A3 (297 × 420 mm)',
      widthMm: 297,
      heightMm: 420,
      description: 'Cartazes, pôsteres, tabelas amplas e diagramas'
    },
    A5: {
      id: 'A5',
      name: 'A5',
      label: 'A5 (148 × 210 mm)',
      widthMm: 148,
      heightMm: 210,
      description: 'Folhetos, convites, blocos de notas e cadernos'
    },
    CARTA: {
      id: 'CARTA',
      name: 'Carta',
      label: 'Carta / Letter (215,9 × 279,4 mm)',
      widthMm: 215.9,
      heightMm: 279.4,
      description: 'Padrão comercial norte-americano'
    },
    OFICIO: {
      id: 'OFICIO',
      name: 'Ofício',
      label: 'Ofício / Legal (215,9 × 355,6 mm)',
      widthMm: 215.9,
      heightMm: 355.6,
      description: 'Contratos, documentos jurídicos e formulários longos'
    },
    CUSTOM: {
      id: 'CUSTOM',
      name: 'Personalizado',
      label: 'Tamanho Personalizado',
      widthMm: 210,
      heightMm: 297,
      description: 'Defina largura e altura exatas em milímetros'
    }
  };

  const MARGIN_PRESETS = {
    none: { label: 'Sem margem (0 mm)', top: 0, right: 0, bottom: 0, left: 0 },
    narrow: { label: 'Estreita (5 mm)', top: 5, right: 5, bottom: 5, left: 5 },
    normal: { label: 'Normal (10 mm)', top: 10, right: 10, bottom: 10, left: 10 },
    wide: { label: 'Ampla (20 mm)', top: 20, right: 20, bottom: 20, left: 20 }
  };

  const PAPER_COLORS = [
    { name: 'Branco Puro', hex: '#ffffff' },
    { name: 'Marfim Suave', hex: '#fdfbf7' },
    { name: 'Creme Quente', hex: '#fef3c7' },
    { name: 'Azul Pastel', hex: '#eff6ff' },
    { name: 'Verde Menta', hex: '#ecfdf5' },
    { name: 'Rosa Suave', hex: '#fdf2f8' },
    { name: 'Cinza Claro', hex: '#f1f5f9' },
    { name: 'Preto Fosco', hex: '#0f172a' }
  ];

  const FONT_FAMILIES = [
    { label: 'Sans-Serif Moderna (Arial / Helvetica)', value: 'Arial, Helvetica, sans-serif' },
    { label: 'Serifada Clássica (Times New Roman)', value: '"Times New Roman", Times, Georgia, serif' },
    { label: 'Editorial (Georgia)', value: 'Georgia, "Times New Roman", serif' },
    { label: 'Geométrica (Verdana)', value: 'Verdana, Geneva, sans-serif' },
    { label: 'Compacta (Trebuchet MS)', value: '"Trebuchet MS", Helvetica, sans-serif' },
    { label: 'Monoespaçada (Courier New)', value: '"Courier New", Courier, monospace' },
    { label: 'Impacto (Impact)', value: 'Impact, Charcoal, sans-serif' },
    { label: 'Manuscrita (Comic Sans / Cursiva)', value: '"Comic Sans MS", cursive, sans-serif' }
  ];

  const SWATCH_COLORS = [
    '#0f172a', '#334155', '#64748b', '#94a3b8', '#ffffff',
    '#dc2626', '#ea580c', '#d97706', '#eab308', '#16a34a',
    '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed',
    '#db2777', '#fee2e2', '#fef3c7', '#dcfce7', '#dbeafe'
  ];

  const EXPORT_QUALITIES = {
    draft: { id: 'draft', label: 'Rascunho Rápido (150 DPI)', dpi: 150, jpegQuality: 0.82 },
    standard: { id: 'standard', label: 'Padrão Escritório (220 DPI)', dpi: 220, jpegQuality: 0.92 },
    high: { id: 'high', label: 'Alta Impressão (300 DPI)', dpi: 300, jpegQuality: 0.98 }
  };

  const DEFAULT_SETTINGS = {
    theme: 'light',
    autoSave: true,
    autoSaveIntervalMs: 2500,
    showMarginGuides: true,
    snapToCenter: true,
    defaultPaperFormat: 'A4',
    defaultOrientation: 'portrait',
    defaultExportQuality: 'high',
    maxImageDimensionPx: 2400
  };

  function mmToPx(mm) {
    return Math.round(Number(mm) * PX_PER_MM);
  }

  function pxToMm(px) {
    return Number((Number(px) / PX_PER_MM).toFixed(2));
  }

  function getDimensionsMm(formatId, orientation = 'portrait', customW = 210, customH = 297) {
    const fmt = PAPER_FORMATS[formatId] || PAPER_FORMATS.A4;
    let w = formatId === 'CUSTOM' ? Math.max(20, Math.min(2000, Number(customW) || 210)) : fmt.widthMm;
    let h = formatId === 'CUSTOM' ? Math.max(20, Math.min(2000, Number(customH) || 297)) : fmt.heightMm;
    if (orientation === 'landscape') {
      return { widthMm: Math.max(w, h), heightMm: Math.min(w, h) };
    }
    return { widthMm: Math.min(w, h), heightMm: Math.max(w, h) };
  }

  return {
    PX_PER_MM,
    PAPER_FORMATS,
    MARGIN_PRESETS,
    PAPER_COLORS,
    FONT_FAMILIES,
    SWATCH_COLORS,
    EXPORT_QUALITIES,
    DEFAULT_SETTINGS,
    mmToPx,
    pxToMm,
    getDimensionsMm
  };
})();
