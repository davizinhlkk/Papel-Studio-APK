/**
 * Copia bibliotecas locais (Fabric.js e jsPDF) de node_modules para www/vendor
 * garantindo funcionamento 100% offline no APK Android via Capacitor.
 */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const vendorDir = path.join(rootDir, 'www', 'vendor');

if (!fs.existsSync(vendorDir)) {
  fs.mkdirSync(vendorDir, { recursive: true });
}

const filesToCopy = [
  {
    src: path.join(rootDir, 'node_modules', 'fabric', 'dist', 'fabric.min.js'),
    dest: path.join(vendorDir, 'fabric.min.js')
  },
  {
    src: path.join(rootDir, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'),
    dest: path.join(vendorDir, 'jspdf.umd.min.js')
  }
];

let copied = 0;
for (const item of filesToCopy) {
  if (fs.existsSync(item.src)) {
    fs.copyFileSync(item.src, item.dest);
    console.log(`[PAPEL STUDIO] Copiado offline: ${path.basename(item.dest)}`);
    copied++;
  } else {
    console.warn(`[PAPEL STUDIO] Aviso: ${item.src} não encontrado. Execute npm install.`);
  }
}

console.log(`[PAPEL STUDIO] Bundle offline concluído (${copied}/${filesToCopy.length} arquivos).`);
