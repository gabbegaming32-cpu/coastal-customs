#!/usr/bin/env bash
# Coastal Customs — one-command setup on a Linux server (boxd, any VPS).
#   bash setup.sh
# Installs Node.js if needed, then runs the site on port 8000 and keeps it running after restarts.
set -e
cd "$(dirname "$0")"
APP="$PWD"
PORT="${PORT:-8000}"

has_node() { command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]; }
if ! has_node; then
  echo "→ Installing Node.js 22…"
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt-get install -y nodejs
  else
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
    export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm install 22
  fi
fi
NODE="$(command -v node)"
echo "→ Using Node $("$NODE" -v)"
mkdir -p "$APP/data"

if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ]; then
  echo "→ Installing as a service (starts on boot, restarts if it crashes)"
  sudo tee /etc/systemd/system/coastal.service >/dev/null <<EOF
[Unit]
Description=Coastal Customs website
After=network-online.target

[Service]
WorkingDirectory=$APP
Environment=PORT=$PORT
ExecStart=$NODE $APP/server.js
Restart=always
RestartSec=2
User=$(id -un)

[Install]
WantedBy=multi-user.target
EOF
  sudo systemctl daemon-reload
  sudo systemctl enable coastal >/dev/null 2>&1
  sudo systemctl restart coastal
else
  echo "→ Starting in the background"
  pkill -f "$APP/server.js" 2>/dev/null || true
  PORT="$PORT" nohup "$NODE" "$APP/server.js" >> "$APP/server.log" 2>&1 &
  ( crontab -l 2>/dev/null | grep -v coastal-customs; echo "@reboot cd $APP && PORT=$PORT $NODE $APP/server.js >> $APP/server.log 2>&1 # coastal-customs" ) | crontab - 2>/dev/null || true
fi

sleep 2
if curl -fsS "http://localhost:$PORT/api/health" >/dev/null; then
  echo ""
  echo "✅ Coastal Customs is running on port $PORT"
  [ -n "$(hostname)" ] && echo "   On boxd it's live at https://$(hostname).boxd.sh"
else
  echo "⚠️  It didn't start. Check: sudo journalctl -u coastal -n 50   (or: cat $APP/server.log)"
  exit 1
fi
