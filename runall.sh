# runs ALL the scripts!

echo "RUNNING ALL THE SCRIPTS"

for f in scripts/*; do
	echo "running $f"
    bash $f || echo
done
