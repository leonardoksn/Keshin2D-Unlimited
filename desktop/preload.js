// No Wayland a janela não pode se mover sozinha: o arraste usa uma alça nativa
// (-webkit-app-region: drag) no topo, que aparece ao passar o mouse.
// O resto da janela continua recebendo eventos (mouse, zoom, Shift+arrastar move o avatar).
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = `
    #k2d-handle { position: fixed; top: 0; left: 0; right: 0; height: 28px; z-index: 99999;
      -webkit-app-region: drag; cursor: grab; opacity: 0; transition: opacity .15s;
      background: rgba(20, 22, 30, .55); color: #e8e8ee; font: 12px sans-serif;
      display: flex; align-items: center; justify-content: center; border-radius: 0 0 8px 8px; }
    html:hover #k2d-handle { opacity: 1; }`;
  document.head.appendChild(style);
  const handle = document.createElement('div');
  handle.id = 'k2d-handle';
  handle.textContent = '⠿ arraste aqui · clique direito = menu';
  document.body.appendChild(handle);
});

// Arrastar sem Shift não move o avatar dentro da janela (evita tirar ele do lugar sem querer).
window.addEventListener('pointerdown', (e) => {
  if (e.button === 0 && !e.shiftKey) e.stopImmediatePropagation();
}, true);

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  ipcRenderer.send('menu');
});

// Posição global do cursor vinda da extensão GNOME: vira um pointermove sintético
// (input.js mapeia clientX/innerWidth para -1..1). Enquanto chegam, os pointermove
// reais sem botão pressionado são ignorados para os dois não brigarem.
let lastGlobal = 0;
ipcRenderer.on('cursor', (_e, { x, y }) => {
  lastGlobal = performance.now();
  window.dispatchEvent(new PointerEvent('pointermove', {
    clientX: (x + 1) / 2 * window.innerWidth,
    clientY: (y + 1) / 2 * window.innerHeight,
  }));
});
window.addEventListener('pointermove', (e) => {
  if (e.isTrusted && e.buttons === 0 && performance.now() - lastGlobal < 500) e.stopImmediatePropagation();
}, true);
