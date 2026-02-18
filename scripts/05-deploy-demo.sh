#!/usr/bin/env bash
set -euo pipefail

kubectl apply -k manifests/

echo ""
echo "waiting for demo workloads..."
kubectl -n demo-mesh rollout status deploy/receiver --timeout=240s
kubectl -n demo-mesh rollout status deploy/sender-ui --timeout=240s
kubectl -n demo-sniffer rollout status deploy/sniffer --timeout=240s

echo ""
echo "pods:"
kubectl get pods -n demo-mesh -o wide
kubectl get pods -n demo-sniffer -o wide
