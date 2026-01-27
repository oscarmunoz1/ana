#!/bin/bash
# Deploy workflow to n8n
# Usage: ./scripts/deploy-workflow.sh [workflow-file]

WORKFLOW=${1:-"workflows/whatsapp-conversational.workflow.json"}

if [ ! -f "$WORKFLOW" ]; then
  echo "Error: $WORKFLOW not found"
  exit 1
fi

echo "Deploying $WORKFLOW..."

# Copy to container
docker cp "$WORKFLOW" ana-n8n:/home/node/wf.json

# Import workflow
docker exec ana-n8n n8n import:workflow --input=/home/node/wf.json

# Restart to apply
docker restart ana-n8n

echo "Waiting for n8n to start..."
sleep 5

# Verify
docker logs ana-n8n --tail 3

echo "Done! Workflow deployed."
