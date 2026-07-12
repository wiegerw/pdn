#!/usr/bin/env python3

import shutil
import subprocess
from pathlib import Path

import pytest

GAMES_DIR = Path(__file__).parent.parent.parent / 'games'
SCRIPT = Path(__file__).parent.parent / 'pdn_reading_javascript.js'

pytestmark = pytest.mark.skipif(
    shutil.which('node') is None,
    reason='Node.js not available; install node to run the JavaScript parser tests',
)


def _parse(path):
    return subprocess.run(['node', str(SCRIPT), str(path)], capture_output=True).returncode


@pytest.mark.parametrize('path', sorted((GAMES_DIR / 'succeed').glob('*.pdn')), ids=lambda p: p.name)
def test_parse_succeed(path):
    assert _parse(path) == 0


@pytest.mark.parametrize('path', sorted((GAMES_DIR / 'fail').glob('*.pdn')), ids=lambda p: p.name)
def test_parse_fail(path):
    assert _parse(path) != 0
