#!/usr/bin/env bash
set -euo pipefail

cluster_name="${CLUSTER_NAME:-wg-istio-demo}"

kind create cluster --name "${cluster_name}" --config kind/kind-config.yaml

echo ""
echo "kubectl context:"
kubectl config current-context

echo ""
echo "labeling nodes so the demo forces cross-node traffic (needed to demo wireguard):"
workers="$(kubectl get nodes -o name | grep worker || true)"
server_node="$(echo "${workers}" | sed -n '1p')"
client_node="$(echo "${workers}" | sed -n '2p')"

if [[ -z "${server_node}" || -z "${client_node}" ]]; then
    echo "error: expected at least 2 worker nodes, got:"
    kubectl get nodes -o wide
    exit 1
fi

kubectl label "${server_node}" demo-role=server --overwrite
kubectl label "${client_node}" demo-role=client --overwrite

echo ""
kubectl get nodes -L demo-role -o wide
