# Keshin2D flutuante (desktop)

Wrapper Electron que mostra o avatar numa janela **transparente, sem borda**, em
**corpo inteiro**, por cima da área de trabalho. Sobe o `tools/serve.py` sozinho e o
encerra junto. Não altera nada do Keshin2D original.

Feito e testado em Ubuntu 26.04 / GNOME 50 / Wayland.

## Instalar

```sh
cd desktop && ./install.sh
keshin2d
```

Requer Node.js 22+ e Python 3.8+.

## Uso

| Ação | Efeito |
|---|---|
| Arrastar a alça do topo (aparece no hover) | Move a janela |
| Shift + arrastar | Move o avatar dentro da janela |
| Roda do mouse | Zoom do avatar |
| Clique direito | Menu: modelo, movimento, enquadramento, tamanho, sair |

Preferências ficam em `~/.config/keshin2d-desktop/state.json`; erros em
`~/.local/state/keshin2d.log`.

## Wayland: topo e cursor global

No Wayland um app comum não consegue ficar "sempre no topo" nem ler o cursor fora
das próprias janelas. A extensão GNOME em `gnome-extension/keshin2d-helper@local`
resolve os dois:

- fixa a janela de título `Keshin2D Float` acima das outras e em todos os workspaces;
- expõe `org.keshin2d.Helper.Track` em `/org/keshin2d/Helper` (cursor + retângulo da
  janela), que o `cursor-tracker.js` lê a ~30 Hz para o avatar seguir o mouse na tela toda.

O GNOME só carrega extensão nova após **sair e entrar na sessão**. Sem ela o app
funciona, mas segue o mouse apenas em cima da janela e não fica no topo.

Conferir:

```sh
gnome-extensions info keshin2d-helper@local
gdbus call --session --dest org.gnome.Shell --object-path /org/keshin2d/Helper \
  --method org.keshin2d.Helper.Track
```

Sensibilidade do olhar: `REACH_X` / `REACH_Y` em `cursor-tracker.js`.
