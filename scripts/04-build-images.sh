#!/usr/bin/env bash
set -euo pipefail

cluster_name="${CLUSTER_NAME:-wg-istio-demo}"

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "building local demo images..."
docker build -t wg-istio-demo/receiver:local "${repo_root}/apps/receiver"
docker build -t wg-istio-demo/sender-ui:local "${repo_root}/apps/sender-ui"
docker build -t wg-istio-demo/sniffer:local "${repo_root}/apps/sniffer"

echo ""
echo "loading images into kind cluster: ${cluster_name}"
kind load docker-image --name "${cluster_name}" \
  wg-istio-demo/receiver:local \
  wg-istio-demo/sender-ui:local \
  wg-istio-demo/sniffer:local

echo ""
echo "done"
