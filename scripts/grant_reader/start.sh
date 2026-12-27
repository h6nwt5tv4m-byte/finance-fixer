#!/bin/bash
set -eu
umask 077
cd "$HOME/.local/share/ff-grant-reader"
set -a
. "$HOME/.config/enara-sync/anthropic.env"
set +a
exec ./venv/bin/python -I current/reader.py
