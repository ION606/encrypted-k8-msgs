#!/usr/bin/env bash
set -euo pipefail

kubectl -n demo-mesh port-forward svc/sender-ui 8080:80
