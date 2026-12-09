// Mantém a janela "Keshin2D Float" acima das outras em todos os workspaces e expõe,
// por D-Bus, a posição do cursor e o retângulo dessa janela (coisas que um app comum
// não consegue ler no Wayland).
//   gdbus call --session --dest org.gnome.Shell --object-path /org/keshin2d/Helper \
//     --method org.keshin2d.Helper.Track
import Gio from 'gi://Gio';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const WINDOW_TITLE = 'Keshin2D Float';
const IFACE = `
<node>
  <interface name="org.keshin2d.Helper">
    <method name="Track">
      <arg type="b" direction="out" name="found"/>
      <arg type="i" direction="out" name="cursorX"/>
      <arg type="i" direction="out" name="cursorY"/>
      <arg type="i" direction="out" name="winX"/>
      <arg type="i" direction="out" name="winY"/>
      <arg type="i" direction="out" name="winW"/>
      <arg type="i" direction="out" name="winH"/>
    </method>
  </interface>
</node>`;

const isKeshin = (w) => w && w.get_title() === WINDOW_TITLE;

export default class Keshin2DHelper extends Extension {
  enable() {
    this._pin = (w) => {
      if (!isKeshin(w)) return;
      if (!w.is_above()) w.make_above();
      if (!w.is_on_all_workspaces()) w.stick();
    };
    // O título chega depois da criação: fixa no primeiro "shown" e quando o título muda.
    this._watch = (w) => {
      w.connectObject('notify::title', () => this._pin(w), 'shown', () => this._pin(w), this);
      this._pin(w);
    };
    global.display.connectObject('window-created', (_d, w) => this._watch(w), this);
    for (const actor of global.get_window_actors()) this._watch(actor.meta_window);

    this._dbus = Gio.DBusExportedObject.wrapJSObject(IFACE, this);
    this._dbus.export(Gio.DBus.session, '/org/keshin2d/Helper');
  }

  disable() {
    global.display.disconnectObject(this);
    for (const actor of global.get_window_actors()) actor.meta_window.disconnectObject(this);
    this._dbus?.unexport();
    this._dbus = null;
  }

  Track() {
    const [cx, cy] = global.get_pointer();
    const win = global.get_window_actors().map((a) => a.meta_window).find(isKeshin);
    if (!win) return [false, cx, cy, 0, 0, 0, 0];
    const r = win.get_frame_rect();
    return [true, cx, cy, r.x, r.y, r.width, r.height];
  }
}
