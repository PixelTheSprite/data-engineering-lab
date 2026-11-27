/* DE Coach: all teaching content lives here so it can be edited without touching the UI code.
 * Inline formatting supported in every string: `code`, **bold**, and a blank line = new paragraph. */
globalThis.DECOACH_DATA = {
  /* ------------------------------------------------------------------ hover tooltips
   * selectors: first matching ancestor of the hovered element wins.
   * JupyterLab 4 / Notebook 7 selectors first, classic Notebook 6 after. */
  tooltips: [
    {
      id: 'run',
      selectors: ['[data-command="notebook:run-cell-and-select-next"]', '#run_int button'],
      title: 'Run cell',
      jupyter: 'Sends the selected cell to the **kernel** and moves to the next cell. Shortcut: `Shift+Enter` (`Ctrl+Enter` runs without moving).',
      snowflake: 'The ▶ button on each cell, or `Cmd/Ctrl+Enter`. SQL cells execute on the notebook\'s **virtual warehouse**; Python runs in the notebook runtime.',
      databricks: 'Same `Shift+Enter` shortcut. Runs on the **compute** the notebook is attached to (cluster, serverless or SQL warehouse).',
      tip: 'Run order, not page order, determines state. The `[n]` counter left of each cell shows the order.'
    },
    {
      id: 'interrupt',
      selectors: ['[data-command="notebook:interrupt-kernel"]', '#interrupt_b'],
      title: 'Interrupt (stop)',
      jupyter: 'Stops the cell that is running but **keeps** variables in memory. Shortcut: `I, I` in command mode.',
      snowflake: 'Stop button on the running cell. A long SQL query can also be cancelled from **Query History**.',
      databricks: '**Interrupt** / Cancel. Spark jobs already submitted are cancelled on the cluster.',
      tip: 'On the platforms a stuck query still burns credits/DBUs until it is cancelled.'
    },
    {
      id: 'restart',
      selectors: ['[data-command="notebook:restart-kernel"]', '#restart_kernel'],
      title: 'Restart kernel',
      jupyter: 'Kills the Python process and starts a fresh one. **All variables, imports and connections are lost.** Shortcut: `0, 0`.',
      snowflake: 'Ending and restarting the notebook **session** (or the container on Container Runtime) gives the same clean slate.',
      databricks: '**Clear state** / detach and re-attach, or `dbutils.library.restartPython()` after `%pip install`.',
      tip: 'Restarting is how you prove a notebook will work as a scheduled job.'
    },
    {
      id: 'restart-run-all',
      selectors: ['[data-command="notebook:restart-run-all"]'],
      title: 'Restart & run all',
      jupyter: 'Fresh kernel, then every cell top-to-bottom. The best test that the notebook is reproducible.',
      snowflake: '**Run all**. A scheduled Snowflake notebook always runs like this, top-to-bottom in a fresh session.',
      databricks: '**Run all**. A notebook task in a Databricks **Job** also runs top-to-bottom on fresh state.'
    },
    {
      id: 'insert',
      selectors: ['[data-command="notebook:insert-cell-below"]', '[data-command="notebook:insert-cell-above"]', '#insert_below_b'],
      title: 'Add a cell',
      jupyter: 'Adds a cell. Its language comes from the **kernel** (Python here). Use `%%sql` at the top of a cell to run SQL. Shortcuts: `A` above, `B` below.',
      snowflake: 'Pick **+ SQL**, **+ Python** or **+ Markdown**: every cell has its own type, no magics needed.',
      databricks: 'The notebook has a default language; switch a single cell with a magic (`%sql`, `%python`, `%md`, `%scala`, `%r`) or the language picker.'
    },
    {
      id: 'cell-type',
      selectors: ['.jp-Notebook-toolbarCellType', '#cell_type'],
      title: 'Cell type',
      jupyter: '**Code** (run by the kernel), **Markdown** (formatted notes) or **Raw**. There is no "SQL" type; SQL comes from the `jupysql` magic.',
      snowflake: 'SQL, Python and Markdown are first-class types. A SQL cell\'s result can be used in Python by the cell\'s name, e.g. `cell3.to_pandas()`.',
      databricks: 'Code cells take the notebook\'s default language; `%md` makes a Markdown cell.'
    },
    {
      id: 'kernel-name',
      selectors: ['.jp-Toolbar-kernelName', '.jp-KernelName', '#kernel_indicator'],
      title: 'Kernel (your compute)',
      jupyter: 'The **kernel** is the process that runs your code, here a Python process on your own laptop. Click to switch kernels.',
      snowflake: 'Compute is a **virtual warehouse** (sized XS…6XL) for the Warehouse Runtime, or a **compute pool** for Container Runtime. Chosen in notebook settings.',
      databricks: 'Compute is picked from the **Connect** dropdown: an all-purpose cluster, **serverless**, or a SQL warehouse.',
      tip: 'Locally compute is free. On the platforms it is billed while it is running, which is why auto-suspend and auto-termination exist.'
    },
    {
      id: 'kernel-status',
      selectors: ['.jp-Notebook-ExecutionIndicator', '.jp-Toolbar-kernelStatus', '#kernel_indicator_icon'],
      title: 'Kernel status',
      jupyter: 'Empty circle = idle, filled = busy. Hover to see how many cells are queued.',
      snowflake: 'Each cell shows its own status and duration. The warehouse auto-suspends after its idle timeout.',
      databricks: 'The compute indicator shows starting / running. Clusters auto-terminate after their inactivity timeout; serverless starts in seconds.'
    },
    {
      id: 'save',
      selectors: ['[data-command="docmanager:save"]', '#save-notbook'],
      title: 'Save',
      jupyter: 'Writes the `.ipynb` file (JSON with code **and outputs**) to disk and creates a checkpoint. `Ctrl+S`.',
      snowflake: 'Notebooks autosave inside Snowflake. Use the **Git** integration for real version control.',
      databricks: 'Autosaves, with **revision history**. Use **Git folders** to commit, branch and open PRs.',
      tip: 'Clear outputs before committing `.ipynb` files to Git; outputs can contain data you shouldn\'t share.'
    },
    {
      id: 'prompt',
      selectors: ['.jp-InputPrompt', '.input_prompt'],
      title: 'Execution counter  [ n ]',
      jupyter: 'The number is **when** this cell last ran. `[*]` = running or queued. Gaps or out-of-order numbers mean hidden state.',
      snowflake: 'Cells show run status and duration instead of a counter.',
      databricks: 'Each command shows when it ran and "Command took …".'
    },
    {
      id: 'output',
      selectors: ['.jp-OutputArea-output', '.output_area'],
      title: 'Cell output',
      jupyter: 'Whatever the last line returns is rendered here. DataFrames render as HTML tables (`%sql` results too). Charts need a library such as matplotlib.',
      snowflake: 'SQL cells return an interactive **results grid** with a built-in chart tab. Python uses `st.` (Streamlit) or matplotlib.',
      databricks: '`display(df)` gives a sortable table with a built-in **visualization** editor.'
    },
    {
      id: 'markdown',
      selectors: ['.jp-MarkdownCell .jp-RenderedMarkdown', '.text_cell_render'],
      title: 'Markdown cell',
      jupyter: 'Notes, headings and tables. Double-click to edit, `Shift+Enter` to render.',
      snowflake: 'Markdown cells work the same way.',
      databricks: 'A cell starting with `%md`.'
    },
    {
      id: 'filebrowser',
      selectors: ['li.lm-TabBar-tab[data-id="filebrowser"]', '.jp-DirListing-content', '#notebook_list'],
      title: 'Files',
      jupyter: 'Your **local disk**. Notebooks, CSVs and scripts are ordinary files. `pd.read_csv("data.csv")` just works.',
      snowflake: 'Files live in **stages** (internal, or external on S3/Azure/GCS) and are loaded with `COPY INTO` or `PUT`. Notebooks themselves are Snowflake objects.',
      databricks: '**Workspace files** for code, **Unity Catalog Volumes** (`/Volumes/catalog/schema/volume/…`) for data files.'
    },
    {
      id: 'running',
      selectors: ['li.lm-TabBar-tab[data-id="jp-running-sessions"]'],
      title: 'Running kernels',
      jupyter: 'Every open notebook keeps a kernel (and its RAM) alive until you shut it down.',
      snowflake: 'The analogue is running **warehouses**: check them in Admin → Warehouses. Idle ones auto-suspend.',
      databricks: 'The analogue is **Compute** → running clusters. Terminate what you aren\'t using.'
    },
    {
      id: 'toc',
      selectors: ['li.lm-TabBar-tab[data-id="table-of-contents"]'],
      title: 'Table of contents',
      jupyter: 'Built from your Markdown headings. Good headings = navigable notebooks.',
      snowflake: 'Notebook outline is built from Markdown headings too.',
      databricks: 'The notebook **Table of contents** panel uses `%md` headings.'
    },
    {
      id: 'launcher',
      selectors: ['.jp-Launcher-cardContainer .jp-LauncherCard', '[data-command="launcher:create"]'],
      title: 'Launcher',
      jupyter: 'Start a notebook, console or terminal with a chosen kernel.',
      snowflake: 'Snowsight → **Projects → Notebooks → + Notebook**: choose database/schema, runtime and warehouse.',
      databricks: 'Workspace → **New → Notebook**, then attach compute.'
    }
  ],

  /* ------------------------------------------------------------------ guided tours */
  tours: [
    {
      id: 'basics',
      title: 'Notebook basics',
      summary: 'Find your way around JupyterLab: cells, running, the kernel, saving.',
      minutes: 3,
      steps: [
        { title: 'Welcome!', body: 'This tour walks through the JupyterLab screen and names the matching parts of **Snowflake** and **Databricks** notebooks.\n\nUse **Next** / **Back**, or `←` `→`. `Esc` exits.' },
        { selectors: ['li.lm-TabBar-tab[data-id="filebrowser"]', '.jp-FileBrowser'], title: 'File browser', body: 'Notebooks are ordinary `.ipynb` files on your disk. Starter notebooks `00`, `01`, `02` are here.', snowflake: 'Data files live in stages; notebooks are stored in a database & schema.', databricks: 'Notebooks are in the Workspace; data files go in UC Volumes.' },
        { selectors: ['.jp-Notebook .jp-Cell'], requires: 'notebook', title: 'Cells', body: 'A notebook is a list of **cells**. Click one to select it (blue bar on the left). Press `Enter` to edit, `Esc` to leave edit mode.' },
        { selectors: ['[data-command="notebook:run-cell-and-select-next"]'], requires: 'notebook', title: 'Run', body: 'Runs the selected cell. You\'ll mostly use `Shift+Enter` instead.', snowflake: '▶ on the cell or `Cmd/Ctrl+Enter`.', databricks: '`Shift+Enter`, identical.' },
        { selectors: ['.jp-Notebook .jp-InputPrompt'], requires: 'notebook', title: 'Execution order', body: '`[3]` means "third thing this kernel ran". Running cells out of order is the #1 source of "it worked yesterday" bugs.' },
        { selectors: ['.jp-Toolbar-kernelName'], requires: 'notebook', title: 'The kernel = your compute', body: 'This Python process on your laptop is doing the work.', snowflake: 'A virtual warehouse (or a container compute pool).', databricks: 'A cluster, serverless compute or a SQL warehouse.' },
        { selectors: ['.jp-Notebook-ExecutionIndicator'], requires: 'notebook', title: 'Busy / idle', body: 'Filled circle = busy. If it stays busy forever, use **Interrupt** (■).' },
        { selectors: ['[data-command="notebook:restart-run-all"]'], requires: 'notebook', title: 'Restart & run all', body: 'The single most important habit: before sharing, restart and run everything top-to-bottom. Scheduled jobs on both platforms run notebooks exactly this way.' },
        { selectors: ['[data-command="docmanager:save"]'], requires: 'notebook', title: 'Save', body: '`Ctrl+S`. Outputs are saved inside the file too.', snowflake: 'Autosave + Git integration.', databricks: 'Autosave + revision history + Git folders.' },
        { title: 'Done 🎉', body: 'Next, try the **Compute & cost** tour, or open `00_welcome_and_connect.ipynb` and run it.' }
      ]
    },
    {
      id: 'compute',
      title: 'Compute & cost',
      summary: 'Kernel vs warehouse vs cluster, and why the platforms bill by the second.',
      minutes: 3,
      steps: [
        { title: 'Where does code run?', body: 'Locally, **everything** runs on your laptop: Python in the kernel, SQL in Postgres. On the platforms, compute is a separate, rented resource you attach to.' },
        { selectors: ['.jp-Toolbar-kernelName'], requires: 'notebook', title: 'Local: the kernel', body: 'Free, limited by your RAM and CPU, and only you can see it.' },
        { title: 'Snowflake: virtual warehouses', body: 'A **warehouse** is a cluster of compute sized XS → 6XL. Each size up roughly doubles speed and credits per hour.\n\n`USE WAREHOUSE analytics_wh;` picks one. Warehouses **auto-suspend** when idle and **auto-resume** on the next query. Storage and compute are billed separately.', snowflake: 'Notebooks: Warehouse Runtime (SQL + Python on a warehouse) or Container Runtime (compute pools, CPU/GPU, pip).' },
        { title: 'Databricks: compute', body: '**All-purpose clusters** for interactive work, **job clusters** for scheduled work, **serverless** for instant start, **SQL warehouses** for SQL/BI. Billed in **DBUs** plus cloud VM cost (unless serverless).', databricks: 'Set auto-termination on every interactive cluster.' },
        { selectors: ['li.lm-TabBar-tab[data-id="jp-running-sessions"]'], title: 'Running things', body: 'Locally, an idle kernel only costs RAM. On the platforms an idle cluster/warehouse that hasn\'t suspended costs money. Get in the habit of shutting things down.' },
        { title: 'Rule of thumb', body: '**Push work to the engine, pull back small results.** Aggregate in SQL / Snowpark / Spark, then `.to_pandas()` / `.toPandas()` only the summary.' }
      ]
    },
    {
      id: 'sql',
      title: 'SQL in notebooks',
      summary: '%%sql locally vs SQL cells in Snowflake vs %sql in Databricks.',
      minutes: 3,
      steps: [
        { title: 'Three ways to write SQL', body: '**Here:** a `%%sql` cell (jupysql) sends SQL to Postgres.\n\n**Snowflake:** choose a **SQL cell**.\n\n**Databricks:** start a cell with `%sql` (Spark SQL on your compute).' },
        { selectors: ['.jp-Notebook .jp-CodeCell'], requires: 'notebook', title: 'A %%sql cell', body: 'In `00_welcome_and_connect` you\'ll see `%load_ext sql` then `%sql engine`, which connects the magic once per kernel. After a restart, run it again.' },
        { title: 'Names: three levels', body: 'Postgres: `database.schema.table`, but you can only query the database you\'re connected to.\n\nSnowflake: `DATABASE.SCHEMA.TABLE`, cross-database joins OK.\n\nDatabricks: `catalog.schema.table` (Unity Catalog).' },
        { title: 'Dialect gotchas', body: 'No `QUALIFY`, no `CREATE OR REPLACE TABLE`, no `VARIANT` in Postgres. Open the **SQL** tab in this panel for a side-by-side cheat sheet.' },
        { title: 'SQL ↔ Python hand-off', body: 'Here: `df = %sql SELECT …` or `pd.read_sql(query, engine)`.', snowflake: 'Reference a SQL cell by name in Python: `df = cell2.to_pandas()`. Use `{{var}}` to inject Python values into SQL cells.', databricks: '`df = spark.sql("SELECT …")`, or the implicit `_sqldf` from the previous `%sql` cell.' },
        { title: 'Use DBeaver too', body: 'DBeaver is your **Snowsight worksheet / Databricks SQL editor**: browse schemas, preview data, view ER diagrams, explain plans. Notebooks are for the narrative + Python.' }
      ]
    },
    {
      id: 'dataframes',
      title: 'DataFrames: pandas vs Snowpark vs Spark',
      summary: 'Eager vs lazy, and what .collect() / .to_pandas() really do.',
      minutes: 2,
      steps: [
        { title: 'pandas is eager', body: 'Each line runs now, in your notebook\'s memory. Great up to a few million rows.' },
        { title: 'Snowpark & Spark are lazy', body: 'Each line **adds to a plan**. Nothing runs until an **action**: `.show()`, `.count()`, `.collect()`, `.to_pandas()` / `.toPandas()`, `display()` or a write.\n\nThe engine optimises the whole plan, and the data never has to fit on your laptop.' },
        { title: 'The API looks similar', body: 'pandas `df.groupby("x").agg(...)`\nSnowpark `df.group_by("X").agg(...)`\nPySpark `df.groupBy("x").agg(...)`\n\nNotebook `02_dataframes` has all three side-by-side.' },
        { title: 'Danger zone', body: '`.collect()` / `.to_pandas()` / `.toPandas()` on a big table pulls **every row** into notebook memory. Filter and aggregate first; `.limit(1000)` while exploring.' }
      ]
    },
    {
      id: 'production',
      title: 'From notebook to production',
      summary: 'Scheduling, parameters, secrets, packages and version control.',
      minutes: 3,
      steps: [
        { title: 'Scheduling', body: 'Locally: Windows Task Scheduler, cron, or `papermill` to run notebooks.', snowflake: 'Schedule the notebook from Snowsight (creates a **task**), or orchestrate with **Tasks** & task graphs.', databricks: 'Add the notebook as a task in a **Job** (Lakeflow Jobs), with retries, dependencies and alerts.' },
        { title: 'Parameters', body: 'Locally: `papermill -p run_date 2026-01-01` or environment variables.', snowflake: 'Pass arguments when executing (`EXECUTE NOTEBOOK … (\'arg\')`), or read from a config table.', databricks: '`dbutils.widgets.text("run_date", "")` + Job parameters.' },
        { title: 'Secrets', body: 'Never paste passwords in cells. Locally: environment variables (Start-Lab sets `LAB_DATABASE_URL`).', snowflake: '**SECRET** objects + external access integrations.', databricks: '`dbutils.secrets.get(scope, key)`; values are redacted in output.' },
        { title: 'Packages', body: 'Locally: `%pip install x` into the lab\'s virtual environment.', snowflake: 'Warehouse Runtime: **Packages** picker (Anaconda channel). Container Runtime: `pip install` (with external access).', databricks: '`%pip install x` (notebook-scoped) or cluster libraries / environments.' },
        { title: 'Version control', body: '`.ipynb` is JSON; use Git and clear outputs before committing. Consider `jupytext` for diff-friendly `.py` copies.', snowflake: 'Git repository integration in Snowsight.', databricks: '**Git folders** (repos) with branches & PRs.' }
      ]
    }
  ],

  /* ------------------------------------------------------------------ concept comparison (Compare tab) */
  glossary: [
    { term: 'Notebook', tags: 'ipynb file document', jupyter: '`.ipynb` JSON file on disk with code, Markdown and saved outputs.', snowflake: 'Snowflake Notebook object in a database/schema, edited in Snowsight.', databricks: 'Workspace notebook (stored as source; exportable as `.ipynb`).' },
    { term: 'Compute', tags: 'kernel warehouse cluster serverless runtime', jupyter: '**Kernel**: a local Python process.', snowflake: '**Virtual warehouse** (Warehouse Runtime) or **compute pool** (Container Runtime).', databricks: '**Cluster**, **serverless**, or **SQL warehouse**.' },
    { term: 'Session & state', tags: 'variables restart memory', jupyter: 'Variables live in the kernel until restart.', snowflake: 'Notebook session holds Python state; `get_active_session()` returns the Snowpark session.', databricks: 'State lives on the attached compute; `spark` session pre-created.' },
    { term: 'Cell languages', tags: 'magic sql python markdown', jupyter: 'Kernel language + magics (`%%sql`, `%%bash`, `%pip`).', snowflake: 'Per-cell type: SQL, Python, Markdown.', databricks: 'Default language + `%sql`, `%python`, `%scala`, `%r`, `%md`, `%sh`, `%run`.' },
    { term: 'Running SQL', tags: 'query jupysql', jupyter: '`%%sql` (jupysql) or `pd.read_sql(q, engine)`.', snowflake: 'SQL cell, or `session.sql("…")` in Python.', databricks: '`%sql` cell, or `spark.sql("…")`.' },
    { term: 'DataFrame API', tags: 'pandas snowpark spark pyspark', jupyter: '**pandas**: eager, in memory.', snowflake: '**Snowpark**: lazy, compiles to SQL; also pandas on Snowflake (`modin`).', databricks: '**PySpark**: lazy, distributed; also pandas API on Spark.' },
    { term: 'Object names', tags: 'namespace catalog database schema', jupyter: 'Postgres `database.schema.table`, one database per connection.', snowflake: '`DATABASE.SCHEMA.OBJECT`.', databricks: '`catalog.schema.object` (Unity Catalog).' },
    { term: 'Table storage', tags: 'format delta micro-partition heap', jupyter: 'Postgres heap files + indexes you create.', snowflake: 'Managed columnar **micro-partitions**; Iceberg tables optional.', databricks: '**Delta Lake** files in cloud storage (Iceberg also supported).' },
    { term: 'Files & landing data', tags: 'csv stage volume dbfs upload', jupyter: 'Local folders; `pd.read_csv`, `COPY` in Postgres.', snowflake: '**Stages** + `COPY INTO`, Snowpipe for streaming files.', databricks: '**UC Volumes**, Auto Loader, `COPY INTO`.' },
    { term: 'Performance tuning', tags: 'index clustering partition explain', jupyter: 'Indexes, `EXPLAIN ANALYZE`, `VACUUM`/`ANALYZE`.', snowflake: 'No indexes: pruning, clustering keys, warehouse size, Query Profile.', databricks: 'Liquid clustering / Z-ORDER, file compaction (`OPTIMIZE`), Spark UI.' },
    { term: 'Time travel', tags: 'history undo restore version', jupyter: 'Not built in (backups / history tables).', snowflake: '`AT(OFFSET => -60)`, `BEFORE(STATEMENT => …)`, `UNDROP`.', databricks: '`VERSION AS OF n`, `TIMESTAMP AS OF …`, `RESTORE`.' },
    { term: 'Copying tables', tags: 'clone copy', jupyter: '`CREATE TABLE b AS TABLE a` (full copy).', snowflake: '`CREATE TABLE b CLONE a` (zero-copy).', databricks: '`SHALLOW CLONE` (metadata) / `DEEP CLONE` (data).' },
    { term: 'Access control', tags: 'grant role permission security', jupyter: 'Postgres roles & `GRANT`.', snowflake: 'Role-based: `GRANT … TO ROLE`, `USE ROLE`.', databricks: 'Unity Catalog `GRANT … TO group`; workspace permissions.' },
    { term: 'Packages', tags: 'pip conda library install', jupyter: '`%pip install` into the lab venv.', snowflake: 'Packages picker (Anaconda) or pip on Container Runtime.', databricks: '`%pip install`, cluster libraries, environments.' },
    { term: 'Secrets', tags: 'password credential key', jupyter: 'Environment variables, `.env` files (never commit).', snowflake: 'SECRET objects.', databricks: '`dbutils.secrets`.' },
    { term: 'Scheduling', tags: 'job task orchestration cron airflow', jupyter: 'Task Scheduler / cron + `papermill`; Airflow/Dagster in real teams.', snowflake: 'Notebook schedules, **Tasks**, task graphs.', databricks: '**Jobs** (Lakeflow Jobs), Lakeflow Declarative Pipelines.' },
    { term: 'Visualization', tags: 'chart plot display', jupyter: 'matplotlib, seaborn, plotly.', snowflake: 'Chart tab on SQL results; Streamlit (`st.`) in notebooks.', databricks: '`display(df)` visualizations; AI/BI dashboards.' },
    { term: 'Parameters', tags: 'widgets arguments papermill', jupyter: '`papermill` parameters, env vars, `ipywidgets`.', snowflake: 'Notebook arguments; Jinja `{{var}}` in SQL cells.', databricks: '`dbutils.widgets`, Job parameters.' }
  ],

  /* ------------------------------------------------------------------ SQL dialect sheet */
  dialect: {
    columns: ['Task', 'Postgres (this lab)', 'Snowflake', 'Databricks SQL'],
    rows: [
      ['Unquoted identifier case', '`MyTbl` → `mytbl`', '`MyTbl` → `MYTBL`', 'case-insensitive (stored lower)'],
      ['Fully-qualified name', '`schema.table` (current db)', '`DB.SCHEMA.TABLE`', '`catalog.schema.table`'],
      ['Switch context', '`SET search_path TO raw;` (reconnect for another db)', '`USE DATABASE d; USE SCHEMA s; USE WAREHOUSE w;`', '`USE CATALOG c; USE SCHEMA s;`'],
      ['Replace a table', '`DROP TABLE IF EXISTS t; CREATE TABLE t AS …`', '`CREATE OR REPLACE TABLE t AS …`', '`CREATE OR REPLACE TABLE t AS …`'],
      ['Filter on a window fn', 'subquery `WHERE rn = 1` (or `DISTINCT ON`)', '`QUALIFY ROW_NUMBER() OVER (…) = 1`', '`QUALIFY ROW_NUMBER() OVER (…) = 1`'],
      ['JSON field', '`col->>\'k\'` (jsonb)', '`col:k::string` (VARIANT)', '`col:k` / `get_json_object(col,\'$.k\')`'],
      ['Explode an array', '`jsonb_array_elements(col)` / `unnest(arr)`', '`LATERAL FLATTEN(input => col)`', '`explode(arr)` / `LATERAL VIEW explode`'],
      ['Upsert', '`MERGE` (PG 15+) or `INSERT … ON CONFLICT`', '`MERGE INTO`', '`MERGE INTO` (Delta)'],
      ['Auto-increment key', '`GENERATED ALWAYS AS IDENTITY`', '`AUTOINCREMENT` / `IDENTITY`', '`GENERATED ALWAYS AS IDENTITY`'],
      ['Cast', '`x::int`, `CAST(x AS int)`', '`x::int`, `TRY_CAST`', '`x::int`, `try_cast`'],
      ['Truncate date', '`date_trunc(\'month\', ts)`', '`DATE_TRUNC(\'MONTH\', ts)`', '`date_trunc(\'MONTH\', ts)`'],
      ['Add to a date', '`ts + interval \'7 days\'`', '`DATEADD(day, 7, ts)`', '`date_add(ts, 7)` / `ts + INTERVAL 7 DAYS`'],
      ['Case-insensitive match', '`ILIKE`', '`ILIKE`', '`ILIKE`'],
      ['List tables', '`\\dt` (psql) / `information_schema.tables`', '`SHOW TABLES;`', '`SHOW TABLES;`'],
      ['Time travel', 'n/a', '`SELECT … AT(OFFSET => -3600)`', '`SELECT … VERSION AS OF 3`'],
      ['Copy a table', '`CREATE TABLE b AS TABLE a`', '`CREATE TABLE b CLONE a`', '`CREATE TABLE b DEEP CLONE a`'],
      ['Query plan', '`EXPLAIN ANALYZE …`', '`EXPLAIN …` + Query Profile', '`EXPLAIN …` + query profile']
    ]
  },

  /* ------------------------------------------------------------------ practice checklist */
  practice: [
    { id: 'p-connect', title: 'Connect from a notebook', detail: 'Run the connect cell in `00_welcome_and_connect` and query `version()`.' },
    { id: 'p-dbeaver', title: 'Find your schemas in DBeaver', detail: 'Refresh the Training Lab connection; locate `raw`, `staging`, `analytics`.' },
    { id: 'p-state', title: 'Break and fix kernel state', detail: 'Restart the kernel and watch `print(counter)` fail, then Run All.' },
    { id: 'p-load', title: 'Land raw data', detail: 'Load `raw.customers` and `raw.orders` with `to_sql` (notebook 01).' },
    { id: 'p-qualify', title: 'Translate a QUALIFY query', detail: 'Top 3 orders per region, in Postgres syntax.' },
    { id: 'p-json', title: 'Query semi-structured data', detail: 'Group orders by `attributes->>\'channel\'`, then write the Snowflake `:` version on paper.' },
    { id: 'p-merge', title: 'Write a MERGE upsert', detail: 'Build `analytics.customer_totals`; re-run it and confirm nothing duplicates.' },
    { id: 'p-explain', title: 'Read a query plan', detail: 'Compare `EXPLAIN ANALYZE` before/after the index, and try DBeaver\'s explain (`Ctrl+Shift+E`).' },
    { id: 'p-pushdown', title: 'Push down vs pull up', detail: 'Notebook 02: compare `read_sql("SELECT *")` + pandas against aggregating in SQL.' },
    { id: 'p-view', title: 'Ship a gold view', detail: 'Create `analytics.v_monthly_revenue` and open it in DBeaver.' },
    { id: 'p-erd', title: 'Generate an ER diagram', detail: 'DBeaver → right-click `raw` → View Diagram.' },
    { id: 'p-runall', title: 'Make a notebook job-ready', detail: 'Restart & Run All on notebook 02 with zero errors.' }
  ],

  /* ------------------------------------------------------------------ cell coach (pattern hints) */
  cellHints: [
    { id: 'spark', pattern: '\\bspark\\.(read|sql|table|createDataFrame|range)\\b|\\bfrom\\s+pyspark|\\bimport\\s+pyspark', title: 'PySpark / Databricks code', body: '`spark` is the SparkSession Databricks creates for you. There is no Spark in this lab: use `pd.read_sql(query, engine)` or a `%%sql` cell. Spark is **lazy**: nothing runs until `.show()`, `.count()`, `display()` or a write.' },
    { id: 'dbutils', pattern: '\\bdbutils\\.', title: 'dbutils is Databricks-only', body: 'Local equivalents: secrets → `os.environ`, files → `pathlib`, widgets → `papermill` parameters or `ipywidgets`.' },
    { id: 'display', pattern: '(^|\\n)\\s*display\\s*\\(', title: 'display()', body: 'In Databricks `display(df)` draws an interactive table + chart builder. In Jupyter it\'s IPython\'s `display`: it renders the object once. Use `display(df.head(20))` for large frames.' },
    { id: 'snowpark', pattern: 'get_active_session|snowflake\\.snowpark|\\bsession\\.(sql|table|create_dataframe)\\b', title: 'Snowpark code', body: 'Snowpark DataFrames are **lazy** and run in your warehouse. Locally the closest thing is SQL pushed to Postgres via `pd.read_sql` / `%%sql`. `.to_pandas()` pulls results into notebook memory, so filter first.' },
    { id: 'sqlmagic', pattern: '^\\s*%%?sql\\b', title: 'SQL magic', body: 'This runs in **Postgres**, not Python. Snowflake would use a SQL cell; Databricks a `%sql` cell running Spark SQL. If you see "no connection", re-run the connect cell (`%sql engine`).' },
    { id: 'qualify', pattern: '\\bQUALIFY\\b', flags: 'i', title: 'QUALIFY isn\'t Postgres', body: 'Works in Snowflake and Databricks. In Postgres wrap the window function in a subquery: `SELECT * FROM (SELECT …, ROW_NUMBER() OVER (…) rn FROM t) x WHERE rn = 1`.' },
    { id: 'cort', pattern: 'CREATE\\s+OR\\s+REPLACE\\s+TABLE', flags: 'i', title: 'CREATE OR REPLACE TABLE', body: 'Not in Postgres. Use `DROP TABLE IF EXISTS t;` then `CREATE TABLE t AS …`. (`CREATE OR REPLACE VIEW` does work.)' },
    { id: 'use', pattern: '\\bUSE\\s+(WAREHOUSE|ROLE|DATABASE|CATALOG)\\b', flags: 'i', title: 'USE … is platform context', body: 'Postgres has no warehouses and switches databases only by reconnecting. For schemas use `SET search_path TO raw, public;`.' },
    { id: 'variant', pattern: '\\b\\w+:\\w+::\\w+|\\bVARIANT\\b|LATERAL\\s+FLATTEN', flags: 'i', title: 'Snowflake semi-structured syntax', body: 'Postgres uses `jsonb`: `col->>\'key\'` for text, `col->\'key\'` for JSON, `jsonb_array_elements(col)` instead of `FLATTEN`.' },
    { id: 'timetravel', pattern: '\\b(AT|BEFORE)\\s*\\(\\s*(OFFSET|TIMESTAMP|STATEMENT)|\\b(VERSION|TIMESTAMP)\\s+AS\\s+OF\\b', flags: 'i', title: 'Time travel', body: 'Snowflake `AT/BEFORE` and Delta `VERSION AS OF` have no Postgres equivalent. Practise the idea with a history table.' },
    { id: 'collect', pattern: '\\.(collect|toPandas|to_pandas)\\s*\\(', title: 'Pulling data to the notebook', body: 'These move **every row** from the engine into notebook memory. Aggregate or `.limit()` first on real platforms.' },
    { id: 'readsql', pattern: 'read_sql(_query)?\\s*\\(\\s*["\']\\s*SELECT\\s+\\*', flags: 'i', title: 'SELECT * into pandas', body: 'pandas is eager: the whole table lands in RAM. Push filters/aggregations into the SQL, a habit that maps directly to Snowpark and Spark.' },
    { id: 'pip', pattern: '^\\s*[%!]pip\\s+install', title: 'Installing packages', body: 'Installs into the lab venv. Databricks: `%pip` is notebook-scoped (restart Python after). Snowflake: use the Packages picker (Warehouse Runtime) or pip on Container Runtime.' },
    { id: 'clone', pattern: '\\bTABLE\\s+[\\w.]+\\s+(SHALLOW\\s+|DEEP\\s+)?CLONE\\b', flags: 'i', title: 'CLONE', body: 'Snowflake zero-copy clone / Delta shallow & deep clone. Postgres: `CREATE TABLE b AS TABLE a` makes a full copy.' }
  ]
};
