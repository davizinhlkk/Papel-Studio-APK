# PAPEL STUDIO — Editor Gráfico de Documentos & Impressão (Android + Web)

Aplicativo completo, modular e **100% offline-first** especializado em criação, edição, organização, digitalização e impressão de documentos em tamanhos físicos reais (**A4, A3, A5, Carta, Ofício e Personalizado**).

---

## 1. Arquitetura Modular do Projeto

```text
papel-studio/
├── package.json                 # Dependências (Fabric.js, jsPDF, Capacitor Core/Android/Filesystem/Share)
├── capacitor.config.json        # Configuração nativa Android (com.papelstudio.editor)
├── scripts/
│   └── bundle-vendor.js         # Copia Fabric.js e jsPDF para www/vendor/ para uso 100% offline no APK
└── www/
    ├── index.html               # Interface principal mobile-first (Home, Projetos, Modelos, Editor)
    ├── manifest.json            # Manifesto PWA
    ├── sw.js                    # Service Worker para cache offline completo
    ├── vendor/
    │   └── loader.js            # Carregador offline-first com fallback automático
    ├── css/
    │   └── styles.css           # Design system responsivo (Tema Claro / Escuro + safe-area Android)
    └── js/
        ├── config.js            # Formatos físicos em mm, DPI, fontes, margens e cores
        ├── storage.js           # Persistência local em IndexedDB + recuperação de emergência
        ├── editor.js            # Motor Fabric.js multi-página, zoom por pinça, pan seguro, camadas, desfazer/refazer
        ├── images.js            # Importação múltipla (JPG/JPEG/PNG/WebP) e recorte percentual
        ├── collage.js           # Montagem de fotografias (1, 2, 4, 6, 9 ou grade personalizada)
        ├── scanner.js           # Digitalização com detecção de bordas, homografia 4 pontos e filtro P&B adaptativo
        ├── templates.js         # 10 modelos prontos editáveis (atividades, cartazes, convites, calendários, etc.)
        ├── pdf-export.js        # Geração real de PDF multi-página com jsPDF + preview + salvar/compartilhar
        ├── print.js             # Impressão física com regra @page em milímetros exatos
        ├── projects.js          # Gerenciamento de projetos (auto-save, renomear, duplicar, excluir)
        └── app.js               # Controlador de interface, modais e eventos
```

---

## 2. Como Executar no Navegador (Teste Rápido)

1. Instale as dependências (isso também executará automaticamente `scripts/bundle-vendor.js` para copiar o Fabric.js e o jsPDF para `www/vendor/`):
   ```bash
   npm install
   ```
2. Inicie um servidor HTTP local:
   ```bash
   npm run serve
   ```
3. Abra `http://localhost:8080` no navegador ou no Chrome do Android.

---

## 3. Como Empacotar e Compilar o APK Android (Capacitor)

### Pré-requisitos
- Node.js 18+
- Android SDK / Android Studio (ou ambiente Gradle no Linux/Termux)

### Passo a Passo de Compilação
1. Instale os pacotes e gere o bundle offline:
   ```bash
   npm install
   npm run bundle:vendor
   ```
2. Adicione a plataforma Android ao projeto Capacitor:
   ```bash
   npx cap add android
   ```
3. Sincronize os arquivos web e plugins nativos (`Filesystem` e `Share`):
   ```bash
   npx cap sync android
   ```
4. **Via Android Studio:**
   ```bash
   npx cap open android
   ```
   No Android Studio, aguarde o Gradle sincronizar e clique em **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

5. **Via Linha de Comando (Terminal / Gradle):**
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   O APK gerado estará em:
   `android/app/build/outputs/apk/debug/app-debug.apk`
