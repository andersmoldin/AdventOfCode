#!/usr/bin/env bash
# Setup script for a claude.ai/code cloud environment (Ubuntu, runs as root, before the session starts).
# Paste the contents into the environment's "Setup script" field; see README.md.
# Installs the .NET 11 SDK, plus asciinema and agg for recording visualizations.
set -euo pipefail

curl -fsSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh
bash /tmp/dotnet-install.sh --channel 11.0 --install-dir /usr/local/dotnet
ln -sf /usr/local/dotnet/dotnet /usr/local/bin/dotnet

# Pinned versions with their SHA-256, so a tampered download is refused instead of run as root.
install_binary() {
  local name="$1" url="$2" sha256="$3"
  curl -fsSL -o "/tmp/$name" "$url"
  echo "$sha256  /tmp/$name" | sha256sum --check --quiet
  install -m 0755 "/tmp/$name" "/usr/local/bin/$name"
}

case "$(uname -m)" in
  x86_64)
    install_binary asciinema https://github.com/asciinema/asciinema/releases/download/v3.2.1/asciinema-x86_64-unknown-linux-gnu \
      1b405bbda565b33c3c4718de67fedc3535580603c0694b1ff3fb04f363430a20
    install_binary agg https://github.com/asciinema/agg/releases/download/v1.9.0/agg-x86_64-unknown-linux-gnu \
      f111e315cd71056b116302342553dd765b7297579ed511f111d0cedb442aeda6
    ;;
  aarch64)
    install_binary asciinema https://github.com/asciinema/asciinema/releases/download/v3.2.1/asciinema-aarch64-unknown-linux-gnu \
      b516a6d896844c0ffbc96e0a55afe4cbcc79216abde0fc64fdda4e39bee421ea
    install_binary agg https://github.com/asciinema/agg/releases/download/v1.9.0/agg-aarch64-unknown-linux-gnu \
      2b4be407b97e00e1c313a41d154ced8fa3d02c560c8f47a0db4950a2576444c9
    ;;
  *)
    echo "Okänd arkitektur $(uname -m); asciinema och agg installeras inte." >&2
    ;;
esac

dotnet --version
