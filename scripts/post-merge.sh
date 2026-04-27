#!/bin/bash
set -e
npm install
printf '\n' | npx drizzle-kit push --force
