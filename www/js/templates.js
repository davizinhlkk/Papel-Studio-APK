/**
 * Módulo de Modelos Prontos Editáveis (PAPEL STUDIO)
 * Todos os 10 modelos são construídos como elementos vetoriais e textos reais no Fabric.js,
 * permitindo edição livre de cada linha, título, caixa e forma.
 */
window.PapelTemplates = (function () {
  const CATEGORIES = [
    'Todos',
    'Atividades escolares',
    'Folhas de exercícios',
    'Cartazes',
    'Avisos',
    'Etiquetas',
    'Convites',
    'Calendários',
    'Listas',
    'Fichas de cadastro',
    'Montagens de fotografias'
  ];

  const TEMPLATES = [
    {
      id: 'tpl_atividade_escolar',
      title: 'Atividade Escolar Avaliativa',
      category: 'Atividades escolares',
      format: 'A4',
      orientation: 'portrait',
      accent: '#2563eb',
      description: 'Cabeçalho institucional completo com campos de aluno, turma, data, nota e questões pautadas.'
    },
    {
      id: 'tpl_folha_exercicios',
      title: 'Folha de Exercícios Práticos',
      category: 'Folhas de exercícios',
      format: 'A4',
      orientation: 'portrait',
      accent: '#0d9488',
      description: 'Lista numerada em blocos estruturados com caixas de resolução e gabarito rápido.'
    },
    {
      id: 'tpl_cartaz_evento',
      title: 'Cartaz de Evento / Divulgação',
      category: 'Cartazes',
      format: 'A4',
      orientation: 'portrait',
      accent: '#dc2626',
      description: 'Layout de alto impacto visual com título grande, destaque central e informações de horário/local.'
    },
    {
      id: 'tpl_aviso_importante',
      title: 'Aviso / Comunicado Oficial',
      category: 'Avisos',
      format: 'A4',
      orientation: 'portrait',
      accent: '#d97706',
      description: 'Moldura de atenção com faixa superior, ícone de alerta e corpo de mensagem legível à distância.'
    },
    {
      id: 'tpl_etiquetas_2x4',
      title: 'Etiquetas de Identificação (2×4)',
      category: 'Etiquetas',
      format: 'A4',
      orientation: 'portrait',
      accent: '#4f46e5',
      description: '8 etiquetas organizadas em grade 2×4 prontas para impressão e recorte.'
    },
    {
      id: 'tpl_convite_especial',
      title: 'Convite Elegante',
      category: 'Convites',
      format: 'A5',
      orientation: 'portrait',
      accent: '#be185d',
      description: 'Moldura dupla clássica com tipografia serifada para eventos, formaturas e celebrações.'
    },
    {
      id: 'tpl_calendario_mensal',
      title: 'Calendário Planejador Mensal',
      category: 'Calendários',
      format: 'A4',
      orientation: 'landscape',
      accent: '#0284c7',
      description: 'Grade completa de Domingo a Sábado com 35 células diárias e coluna de metas do mês.'
    },
    {
      id: 'tpl_lista_checklist',
      title: 'Lista de Tarefas & Checklist',
      category: 'Listas',
      format: 'A4',
      orientation: 'portrait',
      accent: '#16a34a',
      description: 'Checklist organizado por prioridade com caixas de marcação e anotações.'
    },
    {
      id: 'tpl_ficha_cadastro',
      title: 'Ficha de Cadastro Completa',
      category: 'Fichas de cadastro',
      format: 'A4',
      orientation: 'portrait',
      accent: '#334155',
      description: 'Formulário profissional com dados pessoais, endereço, foto 3×4 e campo de assinatura.'
    },
    {
      id: 'tpl_montagem_fotos',
      title: 'Álbum / Montagem de Fotos (2×2)',
      category: 'Montagens de fotografias',
      format: 'A4',
      orientation: 'portrait',
      accent: '#7c3aed',
      description: '4 molduras proporcionais com legenda inferior estilo polaroid para impressão fotográfica.'
    }
  ];

  function createProjectFromTemplate(templateId) {
    const tpl = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
    const dims = window.PapelConfig.getDimensionsMm(tpl.format, tpl.orientation);
    const W = window.PapelConfig.mmToPx(dims.widthMm);
    const H = window.PapelConfig.mmToPx(dims.heightMm);
    const objects = buildTemplateObjects(tpl.id, W, H);

    return {
      id: window.PapelEditor.generateId('proj'),
      title: tpl.title,
      formatId: tpl.format,
      orientation: tpl.orientation,
      widthMm: dims.widthMm,
      heightMm: dims.heightMm,
      margins: { top: 10, right: 10, bottom: 10, left: 10 },
      backgroundColor: '#ffffff',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pages: [
        {
          id: window.PapelEditor.generateId('page'),
          backgroundColor: '#ffffff',
          canvasJson: {
            version: '5.3.0',
            objects
          }
        }
      ]
    };
  }

  function makeText(text, opts) {
    return new fabric.Textbox(text, {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fill: '#0f172a',
      ...opts
    }).toObject(['id', 'layerName']);
  }

  function makeRect(opts) {
    return new fabric.Rect({
      fill: 'transparent',
      stroke: '#0f172a',
      strokeWidth: 1.5,
      ...opts
    }).toObject(['id', 'layerName']);
  }

  function makeLine(coords, opts) {
    return new fabric.Line(coords, {
      stroke: '#64748b',
      strokeWidth: 1.2,
      ...opts
    }).toObject(['id', 'layerName']);
  }

  function buildTemplateObjects(id, W, H) {
    const pad = Math.round(W * 0.065);
    const innerW = W - pad * 2;
    const objs = [];

    switch (id) {
      case 'tpl_atividade_escolar': {
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: 135, stroke: '#1e293b', strokeWidth: 2, layerName: 'Quadro Cabeçalho' }));
        objs.push(makeText('ESCOLA ESTADUAL / INSTITUIÇÃO DE ENSINO', { left: pad + 16, top: pad + 14, width: innerW - 32, fontSize: 18, fontWeight: 'bold', textAlign: 'center', layerName: 'Nome da Escola' }));
        objs.push(makeText('Aluno(a): ___________________________________________   Nº: ______', { left: pad + 16, top: pad + 48, width: innerW - 32, fontSize: 14, layerName: 'Campo Aluno' }));
        objs.push(makeText('Série/Turma: ______________   Data: ___/___/2026   Nota: ________', { left: pad + 16, top: pad + 78, width: innerW - 32, fontSize: 14, layerName: 'Campo Turma e Data' }));
        objs.push(makeText('ATIVIDADE AVALIATIVA — TEMA DA AULA', { left: pad, top: pad + 155, width: innerW, fontSize: 20, fontWeight: 'bold', fill: '#1d4ed8', textAlign: 'center', layerName: 'Título da Atividade' }));

        let y = pad + 205;
        for (let q = 1; q <= 4; q++) {
          objs.push(makeText(`${q}. Escreva aqui o enunciado completo da questão ${q}:`, { left: pad, top: y, width: innerW, fontSize: 15, fontWeight: 'bold', layerName: `Questão ${q}` }));
          y += 32;
          for (let l = 0; l < 3; l++) {
            objs.push(makeLine([pad, y, pad + innerW, y], { stroke: '#94a3b8', layerName: `Linha Q${q}-${l + 1}` }));
            y += 28;
          }
          y += 18;
        }
        break;
      }

      case 'tpl_folha_exercicios': {
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: 64, fill: '#0d9488', stroke: '#0d9488', rx: 6, ry: 6, layerName: 'Faixa Título' }));
        objs.push(makeText('LISTA DE EXERCÍCIOS — PRÁTICA DIRIGIDA', { left: pad + 14, top: pad + 18, width: innerW - 28, fontSize: 21, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', layerName: 'Título Lista' }));

        const colW = (innerW - 20) / 2;
        let y = pad + 90;
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 2; col++) {
            const num = row * 2 + col + 1;
            const x = pad + col * (colW + 20);
            objs.push(makeRect({ left: x, top: y, width: colW, height: 220, stroke: '#cbd5e1', fill: '#f8fafc', rx: 6, ry: 6, layerName: `Bloco Exercício ${num}` }));
            objs.push(makeText(`Exercício 0${num}`, { left: x + 12, top: y + 10, width: colW - 24, fontSize: 15, fontWeight: 'bold', fill: '#0f766e', layerName: `Título Ex ${num}` }));
            objs.push(makeText('Resolva o problema proposto abaixo demonstrando os cálculos:', { left: x + 12, top: y + 34, width: colW - 24, fontSize: 13, fill: '#334155', layerName: `Enunciado Ex ${num}` }));
            objs.push(makeText('R: ________________________', { left: x + 12, top: y + 185, width: colW - 24, fontSize: 14, fontWeight: 'bold', layerName: `Resposta Ex ${num}` }));
          }
          y += 240;
        }
        break;
      }

      case 'tpl_cartaz_evento': {
        objs.push(makeRect({ left: 0, top: 0, width: W, height: H, fill: '#0f172a', stroke: '#0f172a', layerName: 'Fundo Escuro' }));
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: H - pad * 2, fill: 'transparent', stroke: '#f59e0b', strokeWidth: 5, layerName: 'Moldura Dourada' }));
        objs.push(makeText('EVENTO ESPECIAL', { left: pad + 20, top: pad + 55, width: innerW - 40, fontSize: 22, fontWeight: 'bold', fill: '#f59e0b', textAlign: 'center', charSpacing: 180, layerName: 'Subtítulo Superior' }));
        objs.push(makeText('GRANDE FEIRA CULTURAL & TECNOLOGIA', { left: pad + 24, top: pad + 125, width: innerW - 48, fontSize: 48, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', lineHeight: 1.15, layerName: 'Título Principal' }));
        objs.push(makeRect({ left: pad + 40, top: Math.round(H * 0.48), width: innerW - 80, height: 180, fill: '#1e293b', stroke: '#38bdf8', strokeWidth: 2, rx: 12, ry: 12, layerName: 'Caixa Destaques' }));
        objs.push(makeText(`• Palestras e Oficinas Práticas
• Apresentações ao Vivo
• Entrada Gratuita para toda a Comunidade`, { left: pad + 60, top: Math.round(H * 0.48) + 28, width: innerW - 120, fontSize: 20, fill: '#e2e8f0', lineHeight: 1.45, layerName: 'Lista Destaques' }));
        objs.push(makeText(`DATA: 25 DE NOVEMBRO • HORÁRIO: 14H00
LOCAL: AUDITÓRIO CENTRAL`, { left: pad + 20, top: Math.round(H * 0.76), width: innerW - 40, fontSize: 22, fontWeight: 'bold', fill: '#38bdf8', textAlign: 'center', lineHeight: 1.4, layerName: 'Data e Local' }));
        break;
      }

      case 'tpl_aviso_importante': {
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: H - pad * 2, fill: '#fffbeb', stroke: '#d97706', strokeWidth: 6, layerName: 'Borda Aviso' }));
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: 110, fill: '#d97706', stroke: '#d97706', layerName: 'Faixa Topo' }));
        objs.push(makeText('AVISO IMPORTANTE', { left: pad + 16, top: pad + 28, width: innerW - 32, fontSize: 42, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', layerName: 'Título Aviso' }));
        objs.push(makeText('ATENÇÃO TODOS OS COLABORADORES E VISITANTES', { left: pad + 24, top: pad + 150, width: innerW - 48, fontSize: 22, fontWeight: 'bold', fill: '#92400e', textAlign: 'center', layerName: 'Subtítulo Aviso' }));
        objs.push(makeText(`Informamos que neste local é obrigatório o cumprimento das normas de organização e segurança.

Toque aqui para editar o texto completo do seu comunicado, horários de funcionamento ou instruções específicas.`, { left: pad + 32, top: pad + 240, width: innerW - 64, fontSize: 20, fill: '#1e293b', textAlign: 'center', lineHeight: 1.5, layerName: 'Corpo do Aviso' }));
        objs.push(makeText('A DIREÇÃO / ADMINISTRAÇÃO', { left: pad + 24, top: H - pad - 90, width: innerW - 48, fontSize: 18, fontWeight: 'bold', fill: '#78350f', textAlign: 'center', layerName: 'Assinatura Aviso' }));
        break;
      }

      case 'tpl_etiquetas_2x4': {
        const cols = 2;
        const rows = 4;
        const gap = 18;
        const cardW = (innerW - gap) / cols;
        const cardH = (H - pad * 2 - gap * (rows - 1)) / rows;
        let idx = 1;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = pad + c * (cardW + gap);
            const y = pad + r * (cardH + gap);
            objs.push(makeRect({ left: x, top: y, width: cardW, height: cardH, fill: '#ffffff', stroke: '#4f46e5', strokeWidth: 2, rx: 10, ry: 10, layerName: `Etiqueta ${idx}` }));
            objs.push(makeRect({ left: x, top: y, width: cardW, height: 34, fill: '#4f46e5', stroke: '#4f46e5', layerName: `Topo Etiqueta ${idx}` }));
            objs.push(makeText(`ETIQUETA #0${idx}`, { left: x + 12, top: y + 8, width: cardW - 24, fontSize: 14, fontWeight: 'bold', fill: '#ffffff', layerName: `Título Etiqueta ${idx}` }));
            objs.push(makeText(`Item / Destinatário:
_________________________
Código / Data: ____/____/2026`, { left: x + 12, top: y + 48, width: cardW - 24, fontSize: 14, lineHeight: 1.45, layerName: `Texto Etiqueta ${idx}` }));
            idx++;
          }
        }
        break;
      }

      case 'tpl_convite_especial': {
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: H - pad * 2, fill: '#fdf2f8', stroke: '#be185d', strokeWidth: 3, layerName: 'Fundo Convite' }));
        objs.push(makeRect({ left: pad + 14, top: pad + 14, width: innerW - 28, height: H - pad * 2 - 28, fill: 'transparent', stroke: '#f472b6', strokeWidth: 1.5, layerName: 'Borda Interna' }));
        objs.push(makeText('VOCÊ É NOSSO CONVIDADO ESPECIAL', { left: pad + 24, top: pad + 60, width: innerW - 48, fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 16, fontWeight: 'bold', fill: '#9d174d', textAlign: 'center', charSpacing: 120, layerName: 'Chamada Convite' }));
        objs.push(makeText('Celebração & Encontro', { left: pad + 24, top: pad + 130, width: innerW - 48, fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 36, fontStyle: 'italic', fontWeight: 'bold', fill: '#831843', textAlign: 'center', layerName: 'Título Convite' }));
        objs.push(makeText('Temos a honra de convidar você e sua família para compartilharem conosco este momento inesquecível.', { left: pad + 32, top: pad + 230, width: innerW - 64, fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 17, fill: '#334155', textAlign: 'center', lineHeight: 1.5, layerName: 'Mensagem Convite' }));
        objs.push(makeText(`Sábado, 20 de Dezembro de 2026
às 19h30
Salão Nobre Primavera`, { left: pad + 24, top: pad + 360, width: innerW - 48, fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 18, fontWeight: 'bold', fill: '#9d174d', textAlign: 'center', lineHeight: 1.5, layerName: 'Data e Local Convite' }));
        break;
      }

      case 'tpl_calendario_mensal': {
        objs.push(makeText('PLANEJADOR MENSAL — MÊS / 2026', { left: pad, top: pad, width: innerW, fontSize: 26, fontWeight: 'bold', fill: '#0284c7', layerName: 'Título Calendário' }));
        const days = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
        const gridTop = pad + 52;
        const cellW = innerW / 7;
        const headerH = 34;
        const rows = 5;
        const cellH = (H - gridTop - pad - headerH) / rows;

        for (let c = 0; c < 7; c++) {
          const x = pad + c * cellW;
          objs.push(makeRect({ left: x, top: gridTop, width: cellW, height: headerH, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1, layerName: `Dia ${days[c]}` }));
          objs.push(makeText(days[c], { left: x, top: gridTop + 8, width: cellW, fontSize: 14, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', layerName: `Texto ${days[c]}` }));
        }

        let dayNum = 1;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < 7; c++) {
            const x = pad + c * cellW;
            const y = gridTop + headerH + r * cellH;
            objs.push(makeRect({ left: x, top: y, width: cellW, height: cellH, fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1, layerName: `Célula ${r}-${c}` }));
            if (dayNum <= 31) {
              objs.push(makeText(String(dayNum), { left: x + 8, top: y + 6, width: 32, fontSize: 14, fontWeight: 'bold', fill: '#334155', layerName: `Dia ${dayNum}` }));
              dayNum++;
            }
          }
        }
        break;
      }

      case 'tpl_lista_checklist': {
        objs.push(makeText('CHECKLIST & LISTA DE TAREFAS', { left: pad, top: pad, width: innerW, fontSize: 26, fontWeight: 'bold', fill: '#15803d', layerName: 'Título Checklist' }));
        objs.push(makeText('Data: ____/____/2026    Objetivo Principal: __________________________________', { left: pad, top: pad + 40, width: innerW, fontSize: 14, fill: '#475569', layerName: 'Subtítulo Checklist' }));

        let y = pad + 85;
        for (let i = 1; i <= 12; i++) {
          objs.push(makeRect({ left: pad, top: y, width: 22, height: 22, fill: '#ffffff', stroke: '#16a34a', strokeWidth: 2, rx: 4, ry: 4, layerName: `Check ${i}` }));
          objs.push(makeText(`Tarefa prioritária #${i} — toque para editar descrição`, { left: pad + 34, top: y + 2, width: innerW - 40, fontSize: 15, fill: '#1e293b', layerName: `Item ${i}` }));
          objs.push(makeLine([pad + 34, y + 28, pad + innerW, y + 28], { stroke: '#e2e8f0', layerName: `Divisor ${i}` }));
          y += 44;
        }
        break;
      }

      case 'tpl_ficha_cadastro': {
        objs.push(makeRect({ left: pad, top: pad, width: innerW, height: 56, fill: '#1e293b', stroke: '#1e293b', layerName: 'Cabeçalho Ficha' }));
        objs.push(makeText('FICHA DE CADASTRO INDIVIDUAL', { left: pad + 14, top: pad + 16, width: innerW - 28, fontSize: 20, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', layerName: 'Título Ficha' }));

        // Espaço Foto 3x4
        objs.push(makeRect({ left: pad + innerW - 110, top: pad + 74, width: 110, height: 140, fill: '#f8fafc', stroke: '#64748b', strokeDashArray: [5, 4], layerName: 'Quadro Foto 3x4' }));
        objs.push(makeText(`FOTO
3×4`, { left: pad + innerW - 110, top: pad + 124, width: 110, fontSize: 14, fill: '#64748b', textAlign: 'center', layerName: 'Label Foto' }));

        const fields = [
          'Nome Completo: ____________________________________________',
          'Data de Nascimento: ___/___/_____   CPF/RG: ___________________',
          'Telefone / WhatsApp: (___) _________-________',
          'E-mail: ____________________________________________________',
          'Endereço: __________________________________________________',
          'Bairro: ______________________  Cidade/UF: ___________________',
          `Observações Gerais:
___________________________________________________________
___________________________________________________________`
        ];
        let y = pad + 82;
        fields.forEach((f, idx) => {
          const w = idx < 3 ? innerW - 125 : innerW;
          objs.push(makeText(f, { left: pad, top: y, width: w, fontSize: 15, lineHeight: 1.5, layerName: `Campo ${idx + 1}` }));
          y += idx === 6 ? 110 : 48;
        });

        objs.push(makeLine([pad + 80, H - pad - 60, pad + innerW - 80, H - pad - 60], { stroke: '#0f172a', layerName: 'Linha Assinatura' }));
        objs.push(makeText('Assinatura do Responsável / Declarante', { left: pad, top: H - pad - 48, width: innerW, fontSize: 14, textAlign: 'center', layerName: 'Label Assinatura' }));
        break;
      }

      case 'tpl_montagem_fotos': {
        objs.push(makeText('RECORDACÕES & MOMENTOS', { left: pad, top: pad, width: innerW, fontSize: 22, fontWeight: 'bold', fill: '#6d28d9', textAlign: 'center', layerName: 'Título Álbum' }));
        const gap = 22;
        const cardW = (innerW - gap) / 2;
        const cardH = (H - pad * 2 - 60 - gap) / 2;
        let n = 1;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            const x = pad + c * (cardW + gap);
            const y = pad + 50 + r * (cardH + gap);
            objs.push(makeRect({ left: x, top: y, width: cardW, height: cardH, fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 2, layerName: `Moldura Polaroid ${n}` }));
            objs.push(makeRect({ left: x + 14, top: y + 14, width: cardW - 28, height: cardH - 64, fill: '#f3e8ff', stroke: '#a855f7', strokeDashArray: [6, 4], layerName: `Área Foto ${n}` }));
            objs.push(makeText(`Legenda da Foto #0${n}`, { left: x + 14, top: y + cardH - 38, width: cardW - 28, fontSize: 14, fontStyle: 'italic', fill: '#4c1d95', textAlign: 'center', layerName: `Legenda ${n}` }));
            n++;
          }
        }
        break;
      }
    }

    return objs;
  }

  return {
    CATEGORIES,
    TEMPLATES,
    createProjectFromTemplate
  };
})();
