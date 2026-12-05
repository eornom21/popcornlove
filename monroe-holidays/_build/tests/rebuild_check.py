"""Is what is committed what build.py would make? (index.html from _build/src, and the list of file hashes in sw.js.)
Writes nothing. A picture replaced without running build.py, or a source file edited without rebuilding, shows up here."""
import os, subprocess, sys
here = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))) + '/_build'
r = subprocess.run([sys.executable, os.path.join(here, 'build.py'), '--check'], capture_output=True, text=True)
print((r.stdout or r.stderr).strip())
sys.exit(r.returncode)
