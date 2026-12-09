#!/bin/sh
# Instala o Keshin2D flutuante para o usuário atual (sem sudo):
#   - dependências do Electron
#   - comando `keshin2d` em ~/.local/bin
#   - extensão GNOME keshin2d-helper@local (topo + cursor global; vale após novo login)
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
EXT=keshin2d-helper@local
EXT_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"

cd "$DIR" && npm install

mkdir -p "$HOME/.local/bin"
cat > "$HOME/.local/bin/keshin2d" <<LAUNCHER
#!/bin/sh
cd "$DIR" || exit 1
exec ./node_modules/.bin/electron . --no-sandbox --ozone-platform=wayland "\$@" 2>>"\${XDG_STATE_HOME:-\$HOME/.local/state}/keshin2d.log" >/dev/null
LAUNCHER
chmod +x "$HOME/.local/bin/keshin2d"

if command -v gnome-extensions >/dev/null 2>&1; then
  mkdir -p "$EXT_DIR"
  ln -sfn "$DIR/gnome-extension/$EXT" "$EXT_DIR/$EXT"
  gnome-extensions enable "$EXT" 2>/dev/null || echo "Extensão instalada: saia e entre na sessão, depois rode: gnome-extensions enable $EXT"
fi
echo "Pronto. Rode: keshin2d"
