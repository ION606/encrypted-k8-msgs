#!/usr/bin/env bash
set -euo pipefail

cilium_version="${CILIUM_VERSION:-1.19.1}"

echo "installing cilium ${cilium_version} with wireguard encryption enabled..."
helm repo add cilium https://helm.cilium.io/
helm repo update

# note: kind nodes stay NotReady until cilium is installed when disableDefaultCNI=true
helm upgrade --install cilium cilium/cilium   --version "${cilium_version}"   --namespace kube-system   --set image.pullPolicy=IfNotPresent   --set ipam.mode=kubernetes   --set encryption.enabled=true   --set encryption.type=wireguard   --wait

echo ""
kubectl -n kube-system get pods -l k8s-app=cilium -o wide
