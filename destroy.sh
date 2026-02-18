#!/usr/bin/env bash
set -euo pipefail

cluster_name="${CLUSTER_NAME:-wg-istio-demo}"

# set to 1 to keep the helm repo entries (cilium/istio) in local helm config
keep_helm_repos="${KEEP_HELM_REPOS:-0}"

echo "destroying demo resources for cluster: ${cluster_name}"
echo ""

# KILL IT WITH FIRE: stop a foreground/background port-forward from the demo ui if one is running
if command -v pkill >/dev/null 2>&1; then
    pkill -f "kubectl(.*)port-forward(.*)(svc/)?sender-ui(.*)8080:80" >/dev/null 2>&1 || true
fi

# delete the kind cluster (kind delete is intentionally idempotent ig?)
if command -v kind >/dev/null 2>&1; then
    if kind get clusters 2>/dev/null | grep -qx "${cluster_name}"; then
        echo "deleting kind cluster '${cluster_name}'..."
        kind delete cluster --name "${cluster_name}"
    else
        echo "kind cluster '${cluster_name}' not found; skipping kind delete"
    fi
else
    echo "kind not found; skipping kind delete"
fi

echo ""

# just in case: remove kubeconfig artifacts that kind creates (idempotent)
if command -v kubectl >/dev/null 2>&1; then
    ctx="kind-${cluster_name}"
    
    if kubectl config get-contexts -o name 2>/dev/null | grep -qx "${ctx}"; then
        echo "removing kubeconfig context '${ctx}'..."
        kubectl config delete-context "${ctx}" >/dev/null 2>&1 || true
    fi
    
    if kubectl config get-clusters -o name 2>/dev/null | grep -qx "${ctx}"; then
        echo "removing kubeconfig cluster entry '${ctx}'..."
        kubectl config delete-cluster "${ctx}" >/dev/null 2>&1 || true
    fi
    
    if kubectl config get-users -o name 2>/dev/null | grep -qx "${ctx}"; then
        echo "removing kubeconfig user entry '${ctx}'..."
        kubectl config delete-user "${ctx}" >/dev/null 2>&1 || true
    fi
fi

echo ""

# remove the local container images used by this (best-effort)
images=(
    "wg-istio-demo/receiver:local"
    "wg-istio-demo/sender-ui:local"
    "wg-istio-demo/sniffer:local"
)

container_cli="${CONTAINER_CLI:-}"
if [[ -z "${container_cli}" ]]; then
    if command -v docker >/dev/null 2>&1; then
        container_cli="docker"
        elif command -v nerdctl >/dev/null 2>&1; then
        container_cli="nerdctl"
        elif command -v podman >/dev/null 2>&1; then
        container_cli="podman"
    fi
fi

if [[ -n "${container_cli}" ]]; then
    echo "removing local images via ${container_cli}..."
    for img in "${images[@]}"; do
        "${container_cli}" image rm -f "${img}" >/dev/null 2>&1 || true
    done
else
    echo "no container cli found (docker/nerdctl/podman); skipping image removal"
fi

echo ""

# remove helm repos added by this
if [[ "${keep_helm_repos}" != "1" ]] && command -v helm >/dev/null 2>&1; then
    echo "removing helm repo entries (cilium, istio)..."
    helm repo remove cilium >/dev/null 2>&1 || true
    helm repo remove istio >/dev/null 2>&1 || true
else
    if [[ "${keep_helm_repos}" == "1" ]]; then
        echo "KEEP_HELM_REPOS=1; leaving helm repos untouched"
    fi
fi

echo ""

echo "done!"
