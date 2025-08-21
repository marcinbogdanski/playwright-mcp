#!/usr/bin/env bash

docker build -t playwright-mcp .

docker run -it --rm \
  --network host \
  -v /home/marcin/Genesis/playwright-mcp-output:/tmp/playwright-mcp-output \
  --env-file=secrets.env \
  playwright-mcp --port 8931 --host 0.0.0.0
