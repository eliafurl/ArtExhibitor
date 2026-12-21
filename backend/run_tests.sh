#!/bin/bash
# Runs the backend tests with a coverage report. Works from any directory.
# Uses the active virtual environment, or else art_exhibitor/ in backend/ or in the project root.
set -e

cd "$(dirname "$0")"

if [ -z "$VIRTUAL_ENV" ]; then
    for venv in ./art_exhibitor ../art_exhibitor; do
        if [ -f "$venv/bin/activate" ]; then
            echo "Using the virtual environment in $venv"
            source "$venv/bin/activate"
            break
        fi
    done
    if [ -z "$VIRTUAL_ENV" ]; then
        echo "No virtual environment found: activate one, or create art_exhibitor/ in backend/ or the project root." >&2
        exit 1
    fi
fi

python -m pytest --cov=src --cov-report=term-missing "$@"
