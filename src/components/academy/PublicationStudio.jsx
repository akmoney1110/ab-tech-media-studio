import React, {
  useEffect,
  useState
} from "react";

import {
  ShieldCheck,
  BookOpen,
  CheckCircle2,
  UploadCloud,
  AlertCircle,
  History,
  LockKeyhole
} from "lucide-react";

import {
  publicationAPI,
  documentAPI
} from "../../services/api";

import "./PublicationStudio.css";

export default function PublicationStudio({
  document,
  dirty = false
}) {

  const [record, setRecord] = useState(null);
  const [exports, setExports] = useState([]);
  const [selected, setSelected] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {

    if (!document?.id) return;

    const [publication, files] = await Promise.all([
      publicationAPI.detail(document.id),
      documentAPI.exports(document.id)
    ]);

    setRecord(publication.data);

    const list = Array.isArray(files.data)
      ? files.data
      : files.data.results || [];

    const current = list.filter(
      item => item.source_revision === document.revision
    );

    setExports(current);
    setSelected(current[0]?.id || "");
  }

  useEffect(() => {

    setConfirmed(false);
    setRecord(null);
    setError("");
    setMessage("");

    refresh().catch(() => {
      setError(
        "Publication controls require Director access."
      );
    });

  }, [document?.id, document?.revision]);

  async function publish() {

    if (
      dirty ||
      busy ||
      !confirmed ||
      !selected
    ) return;

    if (!window.confirm(
      "Approve this textbook revision and publish " +
      "it to the official curriculum?"
    )) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const response = await publicationAPI.publish(
        document.id,
        {
          export_id: selected,
          expected_revision: document.revision,
          approval_notes: notes,
          academic_review_confirmed: true
        }
      );

      if (response.data.status !== "published") {
        throw new Error("Publication not verified.");
      }

      setMessage(
        "Textbook registered and published successfully."
      );

      setConfirmed(false);

      await refresh();

    } catch (error) {

      setError(
        error.response?.data?.detail ||
        "Unable to complete publication."
      );

    } finally {

      setBusy(false);
    }
  }

  if (!document) return null;

  const curriculum = record?.curriculum || {};

  const published = record?.publications?.find(
    item => item.status === "published"
  );

  return (

    <section className="pub-studio">

      <header className="pub-hero">

        <ShieldCheck size={42}/>

        <div>
          <small>DIRECTOR'S OFFICE</small>
          <h2>Official Curriculum Publication</h2>
          <p>Academic approval and protected student resources</p>
        </div>

      </header>

      <div className="pub-grid">

        <article className="pub-panel">

          <h3>
            <BookOpen size={20}/>
            Curriculum destination
          </h3>

          {[
            ["Lesson", document.title],
            ["Programme", curriculum.programme],
            ["Form", curriculum.form],
            ["Term", curriculum.term],
            ["Course", curriculum.course],
            ["Subject", curriculum.subject],
            ["Module", curriculum.module],
            ["Revision", document.revision]
          ].filter(([, value]) => value).map(
            ([label, value]) => (

              <div className="pub-detail" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>

            )
          )}

          <div className="pub-protected">
            <LockKeyhole size={18}/>
            Protected educational resource
          </div>

        </article>

        <article className="pub-panel">

          <h3>
            <ShieldCheck size={20}/>
            Academic approval
          </h3>

          <label className="pub-field">

            Approved PDF export

            <select
              value={selected}
              onChange={event => {
                setSelected(event.target.value);
                setConfirmed(false);
              }}
            >

              <option value="">
                Select current revision PDF
              </option>

              {exports.map(item => (

                <option key={item.id} value={item.id}>
                  Revision {item.source_revision}
                  {" · "}
                  {item.page_count} pages
                </option>

              ))}

            </select>

          </label>

          <label className="pub-field">

            Director's approval notes

            <textarea
              rows={4}
              maxLength={5000}
              value={notes}
              placeholder="Record your academic review..."
              onChange={event => setNotes(event.target.value)}
            />

          </label>

          <label className="pub-confirm">

            <input
              type="checkbox"
              checked={confirmed}
              onChange={event => {
                setConfirmed(event.target.checked);
              }}
            />

            <span>
              I have reviewed this textbook for academic
              accuracy, curriculum alignment, illustration
              quality and suitability for students.
            </span>

          </label>

          <button
            className="pub-submit"
            disabled={
              !record ||
              dirty ||
              busy ||
              !selected ||
              !confirmed
            }
            onClick={publish}
          >
            <UploadCloud size={19}/>
            {busy
              ? "Registering and publishing..."
              : "Approve & Publish"}
          </button>

          {dirty && (
            <p>Save your textbook changes before publication.</p>
          )}

        </article>

      </div>

      {error && (
        <div className="pub-message error">
          <AlertCircle size={19}/>
          {error}
        </div>
      )}

      {message && (
        <div className="pub-message success">
          <CheckCircle2 size={19}/>
          {message}
        </div>
      )}

      <article className="pub-panel pub-history">

        <h3>
          <History size={20}/>
          Publication history
        </h3>

        {published && (

          <div className="pub-verification">

            {[
              ["Curriculum registration", !!published.resource_id],
              ["Official publication", published.status === "published"],
              ["Protected file checksum", !!published.checksum],
              [
                "Authenticated student delivery",
                !!published.verification?.student_delivery_verified
              ]
            ].map(([label, verified]) => (

              <div className="pub-detail" key={label}>

                <span>{label}</span>

                <strong className={
                  verified ? "pub-pass" : "pub-pending"
                }>
                  {verified ? "Verified" : "Pending"}
                </strong>

              </div>

            ))}

          </div>

        )}

        {(record?.publications || []).map(item => (

          <div className="pub-history-row" key={item.id}>

            <BookOpen size={22}/>

            <div>
              <strong>{item.title}</strong>
              <p>
                Revision {item.source_revision}
                {" · "}
                {item.page_count} pages
              </p>
            </div>

            <span className="pub-status">
              {item.status}
            </span>

          </div>

        ))}

        {!record?.publications?.length && (

          <p className="pub-empty">
            No official publications recorded for this textbook.
          </p>

        )}

      </article>

    </section>
  );
}
