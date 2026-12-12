/**
 * Módulo de Armazenamento Local Offline (IndexedDB + Recuperação de Emergência)
 * Armazena projetos completos com múltiplas páginas, objetos vetoriais, imagens e configurações.
 */
window.PapelStorage = (function () {
  const DB_NAME = 'PapelStudioDB';
  const DB_VERSION = 1;
  const STORE_PROJECTS = 'projects';
  const STORE_SETTINGS = 'settings';
  const EMERGENCY_KEY = 'papel_studio_emergency_backup_v1';

  let dbInstance = null;

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB não suportado neste navegador/WebView.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          const projectStore = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
          projectStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          projectStore.createIndex('title', 'title', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
          db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
        }
      };

      request.onsuccess = (event) => {
        dbInstance = event.target.result;
        dbInstance.onversionchange = () => {
          dbInstance.close();
          dbInstance = null;
        };
        resolve(dbInstance);
      };

      request.onerror = (event) => {
        reject(event.target.error || new Error('Erro ao abrir banco de dados local.'));
      };
    });
  }

  async function saveProject(project) {
    if (!project || !project.id) {
      throw new Error('Projeto inválido para salvamento.');
    }
    const record = {
      ...project,
      schemaVersion: 1,
      updatedAt: new Date().toISOString()
    };

    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PROJECTS], 'readwrite');
        const store = tx.objectStore(STORE_PROJECTS);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      // Salva metadados de recuperação rápida
      try {
        localStorage.setItem(
          EMERGENCY_KEY,
          JSON.stringify({
            lastProjectId: record.id,
            title: record.title,
            updatedAt: record.updatedAt
          })
        );
      } catch (_) {
        // Ignora limite de quota do localStorage caso ocorra
      }
      return record;
    } catch (err) {
      console.error('[PapelStorage] Falha ao salvar projeto no IndexedDB:', err);
      throw err;
    }
  }

  async function getProject(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS], 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function getAllProjects() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS], 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteProject(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS], 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async function getSettings() {
    try {
      const db = await openDB();
      const saved = await new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_SETTINGS], 'readonly');
        const store = tx.objectStore(STORE_SETTINGS);
        const req = store.get('app_settings');
        req.onsuccess = () => resolve(req.result ? req.result.value : null);
        req.onerror = () => reject(req.error);
      });
      return { ...window.PapelConfig.DEFAULT_SETTINGS, ...(saved || {}) };
    } catch (_) {
      return { ...window.PapelConfig.DEFAULT_SETTINGS };
    }
  }

  async function saveSettings(newSettings) {
    const merged = { ...window.PapelConfig.DEFAULT_SETTINGS, ...newSettings };
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_SETTINGS], 'readwrite');
      const store = tx.objectStore(STORE_SETTINGS);
      const req = store.put({ key: 'app_settings', value: merged });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return merged;
  }

  function getRecoveryInfo() {
    try {
      const raw = localStorage.getItem(EMERGENCY_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  return {
    openDB,
    saveProject,
    getProject,
    getAllProjects,
    deleteProject,
    getSettings,
    saveSettings,
    getRecoveryInfo
  };
})();
