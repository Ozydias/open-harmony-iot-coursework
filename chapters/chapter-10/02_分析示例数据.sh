#!/usr/bin/env bash
cd "$(dirname "$0")"
python3 tools/analyze_log.py --input tools/sample_data.csv --plot out.png
