#!/usr/bin/env bash
set -euo pipefail

istio_version="${ISTIO_VERSION:-1.29.0}"

echo "installing istio ${istio_version} via helm..."
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm repo update

# install crds and cluster roles
helm upgrade --install istio-base istio/base   --version "${istio_version}"   -n istio-system   --create-namespace   --set defaultRevision=default   --wait

# install istiod control-plane
helm upgrade --install istiod istio/istiod   --version "${istio_version}"   -n istio-system   --wait

echo ""
kubectl -n istio-system get pods -o wide
