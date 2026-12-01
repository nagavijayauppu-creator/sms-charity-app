
import { useEffect, useRef, useState } from "react";
import { Button, Form } from "react-bootstrap";
import { FaDownload, FaShareAlt } from "react-icons/fa";
import { useLocation } from "react-router-dom";

function Card({ file, linked }) {
  const card = useRef(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [copyText, setCopyText] = useState("");

  const id = `program-media-${file._id}`;
  const title = file.title || file.fileName;
  const isVideo = file.resourceType === "video" || file.mimeType?.startsWith("video/");
  const mediaUrl = file.fileUrl;

  useEffect(() => {
    if (linked) card.current?.scrollIntoView({ block: "center" });
  }, [linked]);

  function download() {
    if (!mediaUrl) {
      setNotice("Media URL is unavailable.");
      return;
    }

    const link = document.createElement("a");
    link.href = mediaUrl;
    link.download = file.fileName;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  }

  async function share() {
    setNotice("");
    setCopyText("");

    if (!mediaUrl) {
      setNotice("Media URL is unavailable.");
      return;
    }

    const url = new URL(window.location.href);
    url.hash = id;

    const summary = [title, file.description, mediaUrl].filter(Boolean).join("\n");

    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: file.description || title,
          url: mediaUrl,
        });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(summary);
      setNotice("Share details copied.");
    } catch {
      setCopyText(summary);
    }
  }

  return (
    <li ref={card} id={id} className="program-media-card">
      <div className="program-media-preview">
        {previewFailed || !mediaUrl ? (
          <p>{previewFailed ? "Preview unavailable." : "Media URL unavailable."}</p>
        ) : isVideo ? (
          <video
            src={mediaUrl}
            controls
            playsInline
            preload="metadata"
            aria-label={title}
            onError={() => setPreviewFailed(true)}
          />
        ) : (
          <img
            src={mediaUrl}
            alt={title}
            loading="lazy"
            onError={() => setPreviewFailed(true)}
          />
        )}
      </div>

      <div className="program-media-body">
        <h3>{title}</h3>

        {file.description && (
          <p className="program-media-description">{file.description}</p>
        )}

        <div className="program-media-actions">
          <Button
            size="sm"
            variant="light"
            onClick={download}
            disabled={!mediaUrl}
            aria-label={`Download ${title}`}
          >
            <FaDownload aria-hidden="true" />
            <span>Download</span>
          </Button>

          <Button
            size="sm"
            variant="primary"
            onClick={share}
            disabled={!mediaUrl}
            aria-label={`Share ${title}`}
          >
            <FaShareAlt aria-hidden="true" />
            <span>Share</span>
          </Button>
        </div>

        {notice && <p className="mb-0 small" role="status">{notice}</p>}

        {copyText && (
          <Form.Group controlId={`${id}-share`}>
            <Form.Label>Copy these share details</Form.Label>
            <Form.Control
              as="textarea"
              value={copyText}
              rows={3}
              readOnly
              onFocus={(event) => event.target.select()}
            />
          </Form.Group>
        )}
      </div>
    </li>
  );
}

export default function ProgramMediaGallery({ files = [] }) {
  const { hash } = useLocation();

  if (!files.length) return <p className="mb-0">No files attached.</p>;

  return (
    <ul className="program-media-grid" role="list" aria-label="Program images and videos">
      {files.map((file) => (
        <Card
          key={file._id}
          file={file}
          linked={hash === `#program-media-${file._id}`}
        />
      ))}
    </ul>
  );
}
