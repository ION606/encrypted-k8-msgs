#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'


if [[ "$OSTYPE" == "darwin"* ]]; then
    echo "you seem to be on a mac! Please note there may be some differences:"
    echo "please use the following command after running the Cilium install script to make sure wireguard is actually running:"
    echo ">	kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep -i Encryption"
    
    elif [[ "$OSTYPE" == "cygwin"* || "$OSTYPE" == "msys"* ]]; then
    echo "Ewwwwwwwwwwww...Windows? Really? Ok..."
    echo "check out this guide for kind help: https://kind.sigs.k8s.io/docs/user/using-wsl2/"
    echo "also, Docker’s docs note that Docker Desktop’s WSL2 backend runs on a full Linux kernel, and that if you’re in “Windows container mode” you should switch to Linux containers"
    echo "run the scripts from ubuntu in WLS2"
    echo "also also, please use the following command after running the Cilium install script to make sure wireguard is actually running:"
    echo "> kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg status | grep Encryption"
    
    elif [[ "$OSTYPE" == "freebsd"* ]]; then
    echo "you scare me..."
    exit 1
    
    elif [[ "$OSTYPE" != "linux-gnu"* ]]; then
    echo "what...what are you running this on? Please send it to me at os@ion606.com"
    exit 1
fi


# check required commands
required=(docker kind kubectl helm)
missing=()
for cmd in "${required[@]}"; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
        printf "ERROR: %s not found in PATH\n" "$cmd"
        missing+=("$cmd")
        continue
    fi
    
    # show a one-line version if available
    ver=$("$cmd" --version 2>/dev/null | head -n1) || ver=$("$cmd" version 2>/dev/null | head -n1) || ver=""
    printf "OK:    %-7s %s\n" "$cmd" "${ver:-$(command -v "$cmd")}"
done

if [ "${#missing[@]}" -ne 0 ]; then
    printf "\nMissing dependencies: %s\n" "${missing[*]}"
    printf "Please install the missing tools and re-run the script.\n"
    exit 1
fi

echo "everything looks good!"