A virtual environment keeps `fastapi`, `uvicorn`, and `PyJWT` isolated inside your `backend` project.

### How to set it up inside `backend`

Run these commands in your terminal:

```bash
cd backend
python3 -m venv .venv

```

Next, **activate** the virtual environment so your terminal uses its Python and `pip`:

- **macOS / Linux:**

```bash
source .venv/bin/activate

```

Once activated, you will usually see `(.venv)` at the start of your prompt. Now install your dependencies:

```bash
pip install fastapi uvicorn "PyJWT[crypto]"

```

### Quick tips for keeping it clean

- **Add `.venv/` to `.gitignore**` so you don't commit hundreds of megabytes of installed packages to Git.
- **Save your exact versions** once things work:

```bash
pip freeze > requirements.txt

```

- **Leave the environment** anytime with `deactivate`.

Whenever you come back to work on this backend later, just `cd backend` and activate `.venv` again before running `uvicorn` or `pip`.

### What `venv` actually helps with

1. **Stops global package pollution:** Project A can use `fastapi==0.115.0` while Project B uses an older version without clashing.
2. **Avoids OS/system Python breakage:** Many Linux distros and Python setups block global `pip install` (`externally-managed-environment`) so you don't accidentally overwrite packages system tools rely on.
3. **Keeps `pip list` clean and accurate:** Inside an active `.venv`, `pip freeze` shows only the packages for _this_ backend—not every tool or script you ever tried on your machine.
4. **Makes reproduction easier:** Pair `.venv` (ignored in Git) with a `requirements.txt` (committed to Git) so you or a teammate can recreate the same environment on another machine.
