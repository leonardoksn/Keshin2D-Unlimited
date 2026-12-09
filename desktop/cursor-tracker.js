// Lê cursor + retângulo da janela pela extensão GNOME "keshin2d-helper@local" (D-Bus)
// e entrega a posição normalizada (-1..1, relativa ao centro da janela) ao callback.
// Sem a extensão, não faz nada (o avatar segue o mouse só em cima da janela).
const dbus = require('dbus-next');

// Distância (px) do centro da janela em que o olhar chega ao máximo.
const REACH_X = 900;
const REACH_Y = 600;
const clamp = (v) => Math.max(-1, Math.min(1, v));

async function startCursorTracker(onPosition, intervalMs = 33) {
  let helper;
  try {
    const bus = dbus.sessionBus();
    const obj = await bus.getProxyObject('org.gnome.Shell', '/org/keshin2d/Helper');
    helper = obj.getInterface('org.keshin2d.Helper');
    await helper.Track();
  } catch {
    return null; // extensão ausente ou desativada
  }
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const [found, cx, cy, wx, wy, ww, wh] = await helper.Track();
      if (found) onPosition({ x: clamp((cx - (wx + ww / 2)) / REACH_X), y: clamp((cy - (wy + wh * 0.25)) / REACH_Y) });
    } catch { /* shell reiniciando; tenta no próximo ciclo */ }
    busy = false;
  }, intervalMs);
  return () => clearInterval(timer);
}

module.exports = { startCursorTracker };
