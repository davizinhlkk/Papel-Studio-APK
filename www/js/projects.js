/**
 * Módulo de Gerenciamento de Projetos Locais (CRUD + Auto-Save + Miniaturas)
 */
window.PapelProjects = (function () {
  let autoSaveTimeout = null;

  function createNewProject(config) {
    const dims = window.PapelConfig.getDimensionsMm(
      config.formatId || 'A4',
      config.orientation || 'portrait',
      config.customWidthMm,
      config.customHeightMm
    );

    const margins = {
      top: Math.max(0, Number(config.marginTop) || 0),
      right: Math.max(0, Number(config.marginRight) || 0),
      bottom: Math.max(0, Number(config.marginBottom) || 0),
      left: Math.max(0, Number(config.marginLeft) || 0)
    };

    const bg = config.backgroundColor || '#ffffff';
    const now = new Date().toISOString();

    return {
      id: window.PapelEditor.generateId('proj'),
      title: (config.title || '').trim() || `Folha ${config.formatId || 'A4'} — ${new Date().toLocaleDateString('pt-BR')}`,
      formatId: config.formatId || 'A4',
      orientation: dims.widthMm > dims.heightMm ? 'landscape' : 'portrait',
      widthMm: dims.widthMm,
      heightMm: dims.heightMm,
      margins,
      backgroundColor: bg,
      thumbnailDataUrl: null,
      createdAt: now,
      updatedAt: now,
      pages: [
        {
          id: window.PapelEditor.generateId('page'),
          backgroundColor: bg,
          canvasJson: { version: '5.3.0', objects: [] }
        }
      ]
    };
  }

  async function saveCurrentProject(withThumbnail = false) {
    const project = window.PapelEditor.getProject();
    if (!project) return null;

    window.PapelEditor.syncCurrentPageState();

    // Remove históricos pesados antes de persistir no IndexedDB para economizar espaço
    const cleanProject = {
      ...project,
      updatedAt: new Date().toISOString(),
      pages: project.pages.map((p) => ({
        id: p.id,
        backgroundColor: p.backgroundColor,
        canvasJson: p.canvasJson
      }))
    };

    if (withThumbnail) {
      try {
        cleanProject.thumbnailDataUrl = await window.PapelEditor.renderPageToDataURL(0, 48, 'jpeg', 0.72);
        project.thumbnailDataUrl = cleanProject.thumbnailDataUrl;
      } catch (_) {
        // Continua mesmo se miniatura falhar
      }
    }

    await window.PapelStorage.saveProject(cleanProject);
    return cleanProject;
  }

  function triggerDebouncedAutoSave(onStatusChange) {
    const settings = window.PapelAppState?.settings;
    if (settings && settings.autoSave === false) return;

    if (onStatusChange) onStatusChange('saving');
    clearTimeout(autoSaveTimeout);
    autoSaveTimeout = setTimeout(async () => {
      try {
        await saveCurrentProject(true);
        if (onStatusChange) onStatusChange('saved');
      } catch (err) {
        console.error('[PapelProjects] Erro no salvamento automático:', err);
        if (onStatusChange) onStatusChange('error');
      }
    }, settings?.autoSaveIntervalMs || 2200);
  }

  async function listProjects() {
    return window.PapelStorage.getAllProjects();
  }

  async function openProjectById(id) {
    const project = await window.PapelStorage.getProject(id);
    if (!project) throw new Error('Projeto não encontrado no armazenamento local.');
    return project;
  }

  async function renameProject(id, newTitle) {
    const cleanTitle = (newTitle || '').trim();
    if (!cleanTitle) throw new Error('O nome do projeto não pode ficar vazio.');
    const project = await window.PapelStorage.getProject(id);
    if (!project) throw new Error('Projeto não encontrado.');
    project.title = cleanTitle;
    await window.PapelStorage.saveProject(project);
    const active = window.PapelEditor.getProject();
    if (active && active.id === id) {
      active.title = cleanTitle;
    }
    return project;
  }

  async function duplicateProject(id) {
    const source = await window.PapelStorage.getProject(id);
    if (!source) throw new Error('Projeto original não encontrado.');
    const copy = JSON.parse(JSON.stringify(source));
    copy.id = window.PapelEditor.generateId('proj');
    copy.title = `${source.title} (Cópia)`;
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = new Date().toISOString();
    await window.PapelStorage.saveProject(copy);
    return copy;
  }

  async function removeProject(id) {
    return window.PapelStorage.deleteProject(id);
  }

  return {
    createNewProject,
    saveCurrentProject,
    triggerDebouncedAutoSave,
    listProjects,
    openProjectById,
    renameProject,
    duplicateProject,
    removeProject
  };
})();
