# Data Training Lab

A free, local practice environment for people learning data engineering on **Snowflake** or **Databricks**.

| Piece | What it is | Stands in for |
|---|---|---|
| JupyterLab | Notebooks, in an isolated Python environment | Snowflake Notebooks / Databricks notebooks |
| PostgreSQL | A blank, lab-only database server (port 5433) | The warehouse / lakehouse SQL engine |
| DBeaver CE | SQL editor + object browser, pre-connected | Snowsight worksheets / Databricks SQL editor & Catalog Explorer |
| **DE Coach** extension | Tooltips, guided tours and cheat sheets inside Jupyter | Your mentor 🙂 |

```
data-training-lab/
├── README.md
├── setup/
│   ├── Setup-DataTrainingLab.ps1   ← run this
│   └── notebooks/                  ← starter notebooks (copied into the lab)
└── extension/                      ← load this folder in Chrome or Edge
```

---

## 1. Run the setup script (Windows 10/11)

Open **PowerShell** in the `setup` folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\Setup-DataTrainingLab.ps1
```

It first asks **where to create the lab**. Press Enter for the suggested folder (`%USERPROFILE%\DataTrainingLab`, or the existing lab's folder on a re-run), or type another path such as `D:\Training\DataLab`. It warns about OneDrive-synced folders and offers a subfolder if the one you pick already has other files.

It takes 5–10 minutes the first time and is safe to re-run. It will:

1. **Jupyter**: find Python 3.9+ (or install Python 3.12 with `winget`), then create a `venv` in the lab folder with JupyterLab, Notebook, `jupysql`, pandas, SQLAlchemy and psycopg2. An existing Jupyter install is left alone.
2. **PostgreSQL**: reuse any Postgres binaries already on the machine, or download the official EDB Windows binaries (no installer, no admin, no Windows service). It then creates a **new, blank cluster** that listens on `localhost:5433` only, with an empty `practice` database and a random `postgres` password. Your existing Postgres servers are not touched.
3. **DBeaver CE**: installs it with `winget` if it's missing, then adds a **"Training Lab - Local Postgres"** connection (in a *Training Lab* folder) with the password saved. All other DBeaver connections are kept, and backups are written as `*.bak`. DBeaver must be closed during this step; the script will ask.
4. Writes `Start-Lab.ps1`, `Stop-Lab.ps1`, `lab-config.json` and a **Start Menu → Data Training Lab** shortcut.

### Options

| Parameter | Default | Purpose |
|---|---|---|
| `-LabRoot` | *(asks)* | Where everything goes; passing it skips the question |
| `-AcceptDefaults` | off | Don't ask; use the suggested folder (for unattended installs) |
| `-PgPort` | `5433` | Lab Postgres port |
| `-PracticeDb` | `practice` | Name of the empty database |
| `-PgVersion` / `-PgBinariesUrl` | `17.6-1` | Which EDB binaries zip to download |
| `-AutoStart` | off | Start the lab's Postgres at logon (per-user scheduled task, no admin) |
| `-NoShortcut` | off | Skip the Start Menu shortcut |
| `-SkipJupyter` / `-SkipDBeaver` / `-SkipPostgres` | off | Skip a component |

## 2. Load the DE Coach extension (Chrome or Edge)

1. Go to `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Pin **DE Coach** to the toolbar.

It only runs on `http://localhost` / `127.0.0.1` pages that are Jupyter, and it needs no permissions beyond storing its own settings.

## 3. Daily use

1. **Start Menu → Data Training Lab**: starts Postgres and opens JupyterLab.
2. Open `00_welcome_and_connect.ipynb` → `01_sql_practice.ipynb` → `02_dataframes.ipynb`.
3. In DBeaver, connect to **Training Lab - Local Postgres**. On first connect, click **Download** when it offers the PostgreSQL driver.

### What DE Coach does

- **Hover tips**: hover any notebook toolbar button, the kernel name, the `[n]` counter, outputs or sidebar tabs to see what it does in Jupyter and the matching control in Snowflake and Databricks.
- **Guided tours** (5): Notebook basics · Compute & cost · SQL in notebooks · DataFrames · From notebook to production.
- **Compare tab**: a searchable glossary of 18 concepts (compute, namespaces, time travel, secrets, scheduling…).
- **SQL tab**: a Postgres / Snowflake / Databricks dialect cheat sheet.
- **Practice tab**: a 12-item checklist that saves progress.
- **Cell coach**: while you type, it spots Snowflake or Databricks idioms (`spark.`, `dbutils`, `QUALIFY`, `CREATE OR REPLACE TABLE`, `.toPandas()`…) and explains the local equivalent.
- **Focus switch**: show Both, Snowflake-only or Databricks-only comparisons.

Shortcuts: **Alt+Shift+C** opens the panel, **Alt+Shift+T** toggles hover tips. All teaching content is in `extension/data.js`; edit it to add your team's own conventions.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `running scripts is disabled` | Use the `-ExecutionPolicy Bypass` command above |
| `winget is not recognized` | Install **App Installer** from the Microsoft Store, or install Python/DBeaver manually and re-run |
| Postgres binaries download fails | Pick a current version from enterprisedb.com/download-postgresql-binaries and pass `-PgVersion 17.x-1` (or the full `-PgBinariesUrl`) |
| Postgres won't start | Check `logs\postgres.log` in the lab folder; something else may be using port 5433. Re-run with `-PgPort 5440` |
| DBeaver connection is missing | DBeaver was open during setup. Close it and re-run the script |
| `ModuleNotFoundError: No module named 'psycopg2'` (or `sql`) | The notebook is running on a different Python. **Kernel → Change Kernel → Data Training Lab (Python)**, and open Jupyter from the Start Menu shortcut. Re-running the setup script registers that kernel and repairs the lab's packages |
| `%sql` says no connection | Re-run the notebook's connect cell (needed after every kernel restart) |
| Coach doesn't appear | Make sure the URL is `localhost` or `127.0.0.1`, then reload the tab |

**Connection details** (including the password) are in `lab-config.json` in the lab folder. The folder's location is saved in the `DATA_TRAINING_LAB` user environment variable.

> **Security note:** this is a training setup. Postgres only listens on localhost. DBeaver Community encrypts saved passwords with a key that is public in its source code, so treat the lab password as low-value and never reuse it.

## Uninstall

1. Run `Stop-Lab.ps1`, then delete the lab folder and the `DATA_TRAINING_LAB` user environment variable.
2. Delete the Start Menu shortcut and, if used, the **DataTrainingLab Postgres** scheduled task.
3. In DBeaver, delete the *Training Lab* connection.
4. Remove the extension, and the `localhost:5433` line from `%APPDATA%\postgresql\pgpass.conf`.
5. DBeaver/Python can be removed from *Apps & features* if they were installed only for the lab.
