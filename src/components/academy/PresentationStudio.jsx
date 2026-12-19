import React, {
  useEffect,
  useState
} from "react";

import {
  Presentation,
  Download,
  Sparkles,
  Layers,
  Image as ImageIcon,
  LoaderCircle
} from "lucide-react";

import {
  presentationAPI
} from "../../services/api";

import "./PresentationStudio.css";

export default function PresentationStudio({
  document,
  dirty = false
}) {

  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {

    let active = true;

    setItems([]);
    setError("");

    if (document?.id) {

      presentationAPI.list(document.id)
        .then(response => {
          if (active) setItems(response.data);
        })
        .catch(() => {
          if (active) {
            setError("Unable to load presentations.");
          }
        });
    }

    return () => {
      active = false;
    };

  }, [document?.id, document?.revision]);

  async function generate() {

    if (!document || dirty || busy) return;

    setBusy(true);
    setError("");

    try {

      await presentationAPI.generate(
        document.id,
        document.revision
      );

      const response =
        await presentationAPI.list(document.id);

      setItems(response.data);

    } catch (error) {

      setError(
        error.response?.data?.detail ||
        "Presentation generation failed."
      );

    } finally {

      setBusy(false);
    }
  }

  async function download(item) {

    try {

      const response =
        await presentationAPI.download(item.id);

      const blob = response.data;

      const signature = new Uint8Array(
        await blob.slice(0, 4).arrayBuffer()
      );

      if (
        signature[0] !== 80 ||
        signature[1] !== 75
      ) {
        throw new Error("Invalid PowerPoint file.");
      }

      const url = URL.createObjectURL(blob);

      const anchor = window.document.createElement("a");

      anchor.href = url;
      anchor.download = `${item.title}.pptx`;

      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        30000
      );

    } catch {

      setError("Unable to download presentation.");
    }
  }

  if (!document) return null;

  return (

    <section className="fta-presentation">

      <div className="fta-presentation-hero">

        <div className="fta-presentation-icon">
          <Presentation size={30} />
        </div>

        <div className="fta-presentation-heading">

          <span>FIRST TECH ACADEMY</span>

          <h2>Presentation Studio</h2>

          <p>
            Transform your textbook into an editable,
            professionally branded PowerPoint lesson.
          </p>

        </div>

        <button
          disabled={busy || dirty}
          onClick={generate}
        >
          {busy
            ? <LoaderCircle className="fta-spin" size={18}/>
            : <Sparkles size={18}/>
          }

          {busy ? "Generating..." : "Generate PowerPoint"}

        </button>

      </div>

      {dirty && (
        <p className="fta-presentation-notice">
          Save your textbook changes before generating.
        </p>
      )}

      {error && (
        <p className="fta-presentation-error">
          {error}
        </p>
      )}

      <div className="fta-presentation-list">

        {items.map(item => (

          <article key={item.id}>

            <div className="fta-presentation-cover">

              <small>FIRST TECH ACADEMY</small>

              <Presentation size={36}/>

              <h3>{item.title}</h3>

              <span>Education. simplified.</span>

            </div>

            <div className="fta-presentation-info">

              <strong>{item.title}</strong>

              <p>
                Revision {item.source_revision}
                {" · "}
                {item.current
                  ? "Current revision"
                  : "Previous revision"}
              </p>

              <div className="fta-presentation-stats">

                <span>
                  <Layers size={15}/>
                  {item.slide_count} slides
                </span>

                <span>
                  <ImageIcon size={15}/>
                  {item.figure_count} illustrations
                </span>

              </div>

              <button onClick={() => download(item)}>
                <Download size={16}/>
                Download PPTX
              </button>

            </div>

          </article>

        ))}

      </div>

      {!items.length && !busy && (

        <div className="fta-presentation-empty">
          <Presentation size={32}/>
          <h3>No presentations yet</h3>
          <p>
            Generate your first PowerPoint from this textbook.
          </p>
        </div>

      )}

    </section>
  );
}
