#!/usr/bin/env bash
# Setup script for a claude.ai/code cloud environment (Ubuntu, runs as root, before the session starts).
# Paste the contents into the environment's "Setup script" field; see README.md.
# Installs the .NET 11 SDK, plus asciinema and agg for recording visualizations.
set -euo pipefail

curl -fsSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh
bash /tmp/dotnet-install.sh --channel 11.0 --install-dir /usr/local/dotnet
ln -sf /usr/local/dotnet/dotnet /usr/local/bin/dotnet

arch="$(uname -m)"
curl -fsSL -o /usr/local/bin/asciinema \
  "https://github.com/asciinema/asciinema/releases/download/v3.2.1/asciinema-${arch}-unknown-linux-gnu"
curl -fsSL -o /usr/local/bin/agg \
  "https://github.com/asciinema/agg/releases/download/v1.9.0/agg-${arch}-unknown-linux-gnu"
chmod +x /usr/local/bin/asciinema /usr/local/bin/agg

dotnet --version
