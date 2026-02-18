#!/usr/bin/env bash
set -euo pipefail

echo "cilium wireguard status:"
kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep -i Encryption || true

echo ""
echo "workloads (sender-ui and sniffer should be on demo-role=client, receiver on demo-role=server):"
kubectl get pods -n demo-mesh -o wide
kubectl get pods -n demo-sniffer -o wide
