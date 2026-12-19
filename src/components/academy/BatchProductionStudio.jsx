import React, {
  useEffect,
  useState,
  useCallback
} from "react";

import {
  Layers,
  BookOpen,
  Presentation,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertCircle,
  Search,
  Play,
  X
} from "lucide-react";

import {
  batchAPI,
  academyProductionAPI
} from "../../services/api";

import "./BatchProductionStudio.css";

const activeStatuses = ["queued", "processing"];

export default function BatchProductionStudio() {

  const [projects, setProjects] = useState([]);
  const [batches, setBatches] = useState([]);
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState(
    "First Tech Academy production"
  );

  const [depth, setDepth] = useState("standard");
  const [profile, setProfile] = useState("standard");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const refresh = useCallback(async () => {

    try {

      const response = await batchAPI.list();

      setBatches(
        Array.isArray(response.data)
          ? response.data
          : response.data.results || []
      );

    } catch {

      setError("Unable to refresh production batches.");
    }

  }, []);

  useEffect(() => {

    refresh();

    const timer = setInterval(refresh, 4000);

    return () => clearInterval(timer);

  }, [refresh]);

  useEffect(() => {

    let active = true;

    const timer = setTimeout(async () => {

      try {

        const response =
          await academyProductionAPI.projects({
            search,
            page
          });

        if (!active) return;

        const data = response.data;

        const items = Array.isArray(data)
          ? data
          : data.results || [];

        setProjects(items);
        setTotal(data.count ?? items.length);

      } catch {

        if (active) {
          setError("Unable to load lesson projects.");
        }
      }

    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };

  }, [search, page]);

  const running = batches.some(
    item => activeStatuses.includes(item.status)
  );

  function toggle(id) {

    setSelected(previous => {

      if (previous.includes(id)) {

        return previous.filter(item => item !== id);
      }

      if (previous.length >= 20) return previous;

      return [...previous, id];
    });
  }

  async function startBatch() {

    if (
      busy ||
      running ||
      !selected.length
    ) return;

    if (!window.confirm(
      `Start production for ${selected.length} lessons? ` +
      "New resources may consume AI credits."
    )) return;

    setBusy(true);
    setError("");

    try {

      await batchAPI.create({
        title,
        project_ids: selected,
        depth,
        illustration_profile: profile
      });

      setSelected([]);

      await refresh();

    } catch (error) {

      setError(
        error.response?.data?.detail ||
        "Unable to start batch production."
      );

    } finally {

      setBusy(false);
    }
  }

  async function cancel(id) {

    if (!window.confirm("Cancel this queued batch?")) {
      return;
    }

    try {

      await batchAPI.cancel(id);
      await refresh();

    } catch {

      setError(
        "This batch may already be processing."
      );
    }
  }

  const completed = batches.reduce(
    (sum, item) => sum + item.completed_count,
    0
  );

  const failed = batches.reduce(
    (sum, item) => sum + item.failed_count,
    0
  );

  return (

    <div className="bps">

      <header className="bps-hero">

        <div>

          <small>FIRST TECH ACADEMY</small>

          <h1>Batch Production Studio</h1>

          <p>
            Produce educational resources across multiple
            lesson projects in one workflow.
          </p>

        </div>

        <Layers size={48}/>

      </header>

      <div className="bps-stats">

        {[
          ["Available projects", total],
          ["Selected lessons", selected.length],
          ["Completed packages", completed],
          ["Failed packages", failed]
        ].map(([label, value]) => (

          <article key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>

        ))}

      </div>

      {error && (

        <div className="bps-error">
          <AlertCircle size={18}/>
          {error}
          <button onClick={() => setError("")}>
            <X size={16}/>
          </button>
        </div>

      )}

      <div className="bps-workspace">

        <section className="bps-panel">

          <div className="bps-heading">

            <div>
              <h2>Select lesson projects</h2>
              <p>Choose up to 20 projects per batch.</p>
            </div>

            <span>{selected.length}/20</span>

          </div>

          <div className="bps-search">

            <Search size={18}/>

            <input
              value={search}
              placeholder="Search lesson projects..."
              onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

          </div>

          <div className="bps-actions">

            <button onClick={() => {

              setSelected(previous => [

                ...new Set([
                  ...previous,
                  ...projects.map(item => item.id)
                ])

              ].slice(0, 20));

            }}>
              Select visible
            </button>

            <button onClick={() => setSelected([])}>
              Clear selection
            </button>

          </div>

          <div className="bps-projects">

            {projects.map(project => (

              <label
                key={project.id}
                className={
                  selected.includes(project.id)
                    ? "bps-project selected"
                    : "bps-project"
                }
              >

                <input
                  type="checkbox"
                  checked={selected.includes(project.id)}
                  onChange={() => toggle(project.id)}
                />

                <BookOpen size={22}/>

                <div>

                  <strong>{project.title}</strong>

                  <small>
                    {[
                      project.curriculum_snapshot?.form,
                      project.curriculum_snapshot?.term,
                      project.curriculum_snapshot?.course
                    ].filter(Boolean).join(" · ")}
                  </small>

                </div>

              </label>

            ))}

            {!projects.length && (

              <p className="bps-empty">
                No lesson projects found.
                Create projects in Academy Production first.
              </p>

            )}

          </div>

          <div className="bps-actions">

            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>

            <span>Page {page}</span>

            <button
              disabled={page * 50 >= total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>

          </div>

        </section>

        <section className="bps-panel">

          <h2>Production settings</h2>

          <label className="bps-field">

            Batch name

            <input
              value={title}
              maxLength={255}
              onChange={event => setTitle(event.target.value)}
            />

          </label>

          <label className="bps-field">

            Textbook depth

            <select
              value={depth}
              onChange={event => setDepth(event.target.value)}
            >
              <option value="essential">Essential</option>
              <option value="standard">Standard</option>
              <option value="comprehensive">Comprehensive</option>
            </select>

          </label>

          <label className="bps-field">

            Illustration coverage

            <select
              value={profile}
              onChange={event => setProfile(event.target.value)}
            >
              <option value="none">No illustrations</option>
              <option value="essential">Up to 3</option>
              <option value="standard">Up to 6</option>
              <option value="comprehensive">Up to 12</option>
              <option value="full">Up to 20</option>
            </select>

          </label>

          <div className="bps-output">
            <BookOpen size={22}/>
            <div>
              <strong>Illustrated textbook</strong>
              <small>Private PDF document</small>
            </div>
            <CheckCircle2 size={18}/>
          </div>

          <div className="bps-output">
            <Presentation size={22}/>
            <div>
              <strong>PowerPoint presentation</strong>
              <small>Editable PPTX file</small>
            </div>
            <CheckCircle2 size={18}/>
          </div>

          <p className="bps-notice">
            Existing resources are reused where available.
            All generated materials require academic review.
          </p>

          <button
            className="bps-start"
            disabled={
              busy ||
              running ||
              !selected.length ||
              !title.trim()
            }
            onClick={startBatch}
          >
            <Play size={18}/>
            {busy
              ? "Submitting..."
              : running
                ? "Production in progress"
                : `Produce ${selected.length} lessons`}
          </button>

        </section>

      </div>

      <section className="bps-panel bps-history">

        <div className="bps-heading">

          <div>
            <h2>Production history</h2>
            <p>Background jobs and saved results.</p>
          </div>

          <button onClick={refresh}>
            <RefreshCw size={17}/>
          </button>

        </div>

        {batches.map(batch => (

          <article className="bps-batch" key={batch.id}>

            <div className="bps-heading">

              <div>
                <h3>{batch.title}</h3>
                <p>
                  {batch.completed_count} completed
                  {" · "}
                  {batch.failed_count} failed
                  {" · "}
                  {batch.total} lessons
                </p>
              </div>

              <span className={`bps-status ${batch.status}`}>
                {batch.status}
              </span>

            </div>

            <div className="bps-progress">
              <div style={{
                width: `${batch.progress}%`
              }}/>
            </div>

            <div className="bps-heading">

              <small>
                {batch.stage || "Waiting for production"}
              </small>

              <strong>{batch.progress}%</strong>

            </div>

            {batch.status === "queued" && (

              <button onClick={() => cancel(batch.id)}>
                Cancel queued batch
              </button>

            )}

            {batch.error_message && (
              <p className="bps-error">
                {batch.error_message}
              </p>
            )}

            {(batch.results || []).map(result => (

              <div
                className="bps-result"
                key={result.project_id}
              >

                {result.status === "completed"
                  ? <CheckCircle2 size={20}/>
                  : <AlertCircle size={20}/>
                }

                <div>

                  <strong>
                    {result.title || result.project_id}
                  </strong>

                  <small>

                    {result.status === "completed"
                      ? `${result.pdf_pages} PDF pages · ` +
                        `${result.presentation_slides} slides`
                      : result.error
                    }

                  </small>

                </div>

              </div>

            ))}

          </article>

        ))}

        {!batches.length && (
          <div className="bps-empty">
            <Clock size={30}/>
            <p>No production batches yet.</p>
          </div>
        )}

      </section>

    </div>
  );
}
