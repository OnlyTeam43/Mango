import React, { useRef, useState, useEffect } from "react";
import { Monitor, ImagePlus } from "lucide-react";

export function Screen({ ui, cid, review, busy }) {
  const [image, setImage] = useState(null),
    [text, write] = useState(""),
    [error, fail] = useState(""),
    [waiting, wait] = useState(false);
  const input = useRef(),
    active = useRef(true),
    stream = useRef();
  const stop = () => stream.current?.getTracks().forEach((t) => t.stop());
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      stop();
    };
  }, []);
  function frame(source, width, height) {
    const scale = Math.min(1, 2200 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas
      .getContext("2d")
      .drawImage(source, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.91).split(",")[1];
    if (!data) throw Error("Unable to read image.");
    setImage({ name: "screen.jpg", mime: "image/jpeg", data });
  }
  async function capture(file) {
    wait(true);
    fail("");
    setImage(null);
    try {
      if (file) {
        const bitmap = await createImageBitmap(file);
        try {
          frame(bitmap, bitmap.width, bitmap.height);
        } finally {
          bitmap.close();
        }
      } else {
        stream.current = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
        if (!active.current) return;
        const video = document.createElement("video");
        video.srcObject = stream.current;
        video.muted = true;
        video.playsInline = true;
        const timeout = setTimeout(stop, 10000);
        try {
          await video.play();
          frame(video, video.videoWidth, video.videoHeight);
        } finally {
          clearTimeout(timeout);
          video.srcObject = null;
        }
      }
    } catch {
      fail(
        "Could not capture this screen. Choose a screenshot or paste the conversation.",
      );
    } finally {
      stop();
      wait(false);
    }
  }
  return (
    <section className="pad compact">
      <h3>Screen assistant</h3>
      <p>
        Choose a cropped screenshot or paste a conversation. Check the preview
        for private details. Only Analyse sends it to Gemini.
      </p>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Screenshot"
        onChange={(e) => {
          const f = e.target.files[0];
          if (f) capture(f);
          e.target.value = "";
        }}
      />
      <div className="row wrap">
        {navigator.mediaDevices?.getDisplayMedia && (
          <button disabled={waiting || busy} onClick={() => capture()}>
            <Monitor />
            Capture one frame
          </button>
        )}
        <button
          disabled={waiting || busy}
          onClick={() => input.current.click()}
        >
          <ImagePlus />
          Choose screenshot
        </button>
      </div>
      {image && (
        <>
          <img
            style={{ width: "100%", maxHeight: 260, objectFit: "contain" }}
            alt="Screen preview"
            src={"data:image/jpeg;base64," + image.data}
          />
          <button onClick={() => setImage(null)}>Remove image</button>
        </>
      )}
      <textarea
        aria-label="Screen context"
        placeholder="Paste a chat or add instructions…"
        value={text}
        maxLength={4000}
        onChange={(e) => write(e.target.value)}
      />
      <small>
        {cid
          ? "Review this conversation for the selected lead."
          : "Leave the contact blank to prepare a new lead."}
      </small>
      {error && <p className="error">{error}</p>}
      {ui.db.aiReady ? (
        <button
          className="primary"
          disabled={waiting || busy || (!image && !text.trim())}
          onClick={() => review(text, image)}
        >
          {busy ? "Reviewing…" : "Analyse with Gemini"}
        </button>
      ) : (
        <small>
          Connect Gemini in Settings for extraction and reply suggestions.
        </small>
      )}
      <button
        disabled={busy || (!image && !text.trim())}
        onClick={() => ui.screenNote(cid, text, image)}
      >
        {cid ? "Save to lead notes" : "Save as personal note"}
      </button>
    </section>
  );
}
