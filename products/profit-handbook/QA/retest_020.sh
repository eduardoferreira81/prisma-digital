#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python QA/check_core.py
python -m unittest discover -v -s QA -p 'test_*.py'
