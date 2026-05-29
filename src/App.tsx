import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, Pipette, SlidersHorizontal, Sparkles, UploadCloud } from "lucide-react";

type Rgb = {
  r: number;
  g: number;
  b: number;
};

type LoadedImage = {
  url: string;
  name: string;
  image: HTMLImageElement;
  width: number;
  height: number;
};

const DEFAULT_SOURCE = "#d65f42";
const DEFAULT_TARGET = "#49a37b";
const MAX_TOLERANCE_DISTANCE = Math.sqrt(3 * 255 * 255);

function normalizeHex(value: string) {
  const cleaned = value.trim().replace(/^#/, "");

  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return `#${cleaned
      .split("")
      .map((char) => char + char)
      .join("")}`.toLowerCase();
  }

  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toLowerCase();
  }

  return null;
}

function hexToRgb(hex: string): Rgb {
  const normalized = normalizeHex(hex) ?? "#000000";
  const value = Number.parseInt(normalized.slice(1), 16);

  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function rgbDistance(a: Rgb, b: Rgb) {
  const r = a.r - b.r;
  const g = a.g - b.g;
  const bChannel = a.b - b.b;

  return Math.sqrt(r * r + g * g + bChannel * bChannel);
}

function ColorField({
  label,
  icon,
  value,
  onChange,
}: {
  label: string;
  icon: "source" | "target";
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  function commit(nextValue: string) {
    setDraft(nextValue);
    const normalized = normalizeHex(nextValue);

    if (normalized) {
      onChange(normalized);
      setDraft(normalized);
    }
  }

  return (
    <label className="color-field">
      <span className="field-label">
        {icon === "source" ? <Pipette aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
        {label}
      </span>
      <span className="color-control">
        <input
          aria-label={`${label} color picker`}
          className="color-swatch"
          type="color"
          value={value}
          onChange={(event) => commit(event.target.value)}
        />
        <input
          aria-label={`${label} hex value`}
          className="hex-input"
          type="text"
          spellCheck={false}
          value={draft}
          onBlur={() => commit(draft)}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              commit(draft);
              event.currentTarget.blur();
            }
          }}
        />
      </span>
    </label>
  );
}

function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [sourceColor, setSourceColor] = useState(DEFAULT_SOURCE);
  const [targetColor, setTargetColor] = useState(DEFAULT_TARGET);
  const [tolerance, setTolerance] = useState(22);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [matchPercent, setMatchPercent] = useState(0);

  const sourceRgb = useMemo(() => hexToRgb(sourceColor), [sourceColor]);
  const targetRgb = useMemo(() => hexToRgb(targetColor), [targetColor]);

  useEffect(() => {
    return () => {
      if (loadedImage) {
        URL.revokeObjectURL(loadedImage.url);
      }
    };
  }, [loadedImage]);

  useEffect(() => {
    if (!loadedImage || !outputCanvasRef.current) {
      setDownloadUrl(null);
      setMatchPercent(0);
      return;
    }

    const canvas = outputCanvasRef.current;
    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (!context) {
      setError("The browser could not prepare the image canvas.");
      return;
    }

    canvas.width = loadedImage.width;
    canvas.height = loadedImage.height;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(loadedImage.image, 0, 0);

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const threshold = (tolerance / 100) * MAX_TOLERANCE_DISTANCE;
    let changedPixels = 0;
    const totalPixels = imageData.data.length / 4;

    for (let index = 0; index < imageData.data.length; index += 4) {
      const current = {
        r: imageData.data[index],
        g: imageData.data[index + 1],
        b: imageData.data[index + 2],
      };

      if (rgbDistance(current, sourceRgb) <= threshold) {
        imageData.data[index] = targetRgb.r;
        imageData.data[index + 1] = targetRgb.g;
        imageData.data[index + 2] = targetRgb.b;
        changedPixels += 1;
      }
    }

    context.putImageData(imageData, 0, 0);
    setMatchPercent(totalPixels > 0 ? Math.round((changedPixels / totalPixels) * 1000) / 10 : 0);

    canvas.toBlob((blob) => {
      setDownloadUrl((previousUrl) => {
        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }

        return blob ? URL.createObjectURL(blob) : null;
      });
    }, "image/png");
  }, [loadedImage, sourceRgb, targetRgb, tolerance]);

  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  function loadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file to recolor.");
      return;
    }

    setError(null);
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      setLoadedImage((previousImage) => {
        if (previousImage) {
          URL.revokeObjectURL(previousImage.url);
        }

        return {
          url,
          name: file.name,
          image,
          width: image.naturalWidth,
          height: image.naturalHeight,
        };
      });
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError("That image could not be loaded. Try another file.");
    };

    image.src = url;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (file) {
      loadFile(file);
    }
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];

    if (file) {
      loadFile(file);
    }
  }

  const downloadName = loadedImage
    ? `${loadedImage.name.replace(/\.[^.]+$/, "") || "color-repicked"}-repicked.png`
    : "color-repicked.png";

  return (
    <main className="app-shell">
      <section className="workspace" aria-label="Color Repicker workspace">
        <div className="masthead">
          <div>
            <p className="eyebrow">Color Repicker</p>
            <h1>Swap one color in a photo, then export the new PNG.</h1>
          </div>
          <a
            className={`download-action${downloadUrl ? "" : " is-disabled"}`}
            href={downloadUrl ?? undefined}
            download={downloadName}
            aria-disabled={!downloadUrl}
            onClick={(event) => {
              if (!downloadUrl) {
                event.preventDefault();
              }
            }}
          >
            <Download aria-hidden="true" />
            Download PNG
          </a>
        </div>

        <div className="tool-grid">
          <aside className="control-panel" aria-label="Image and color controls">
            <button
              className={`upload-zone${isDragging ? " is-dragging" : ""}`}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <span className="upload-icon">
                {loadedImage ? <ImagePlus aria-hidden="true" /> : <UploadCloud aria-hidden="true" />}
              </span>
              <span className="upload-title">{loadedImage ? loadedImage.name : "Upload a photo"}</span>
              <span className="upload-detail">
                {loadedImage
                  ? `${loadedImage.width} x ${loadedImage.height}px`
                  : "Drop an image here or browse from your device."}
              </span>
            </button>
            <input ref={fileInputRef} hidden type="file" accept="image/*" onChange={handleFileChange} />

            {error ? <p className="error-message">{error}</p> : null}

            <div className="controls-stack">
              <ColorField label="Replace this" icon="source" value={sourceColor} onChange={setSourceColor} />
              <ColorField label="With this" icon="target" value={targetColor} onChange={setTargetColor} />

              <label className="range-field">
                <span className="field-label">
                  <SlidersHorizontal aria-hidden="true" />
                  Tolerance
                </span>
                <span className="range-row">
                  <input
                    aria-label="Color match tolerance"
                    type="range"
                    min="0"
                    max="100"
                    value={tolerance}
                    onChange={(event) => setTolerance(Number(event.target.value))}
                  />
                  <strong>{tolerance}</strong>
                </span>
              </label>
            </div>

            <div className="match-readout" aria-live="polite">
              <span>{loadedImage ? `${matchPercent}%` : "--"}</span>
              <p>of pixels currently match the selected color range.</p>
            </div>
          </aside>

          <section className="preview-board" aria-label="Image preview">
            <div className="preview-column">
              <div className="preview-label">Original</div>
              <div className="image-frame">
                {loadedImage ? (
                  <img src={loadedImage.url} alt="Original uploaded preview" />
                ) : (
                  <div className="empty-preview">
                    <ImagePlus aria-hidden="true" />
                    <span>Photo preview appears here</span>
                  </div>
                )}
              </div>
            </div>

            <div className="preview-column">
              <div className="preview-label">Repicked</div>
              <div className="image-frame">
                <canvas
                  ref={outputCanvasRef}
                  className={loadedImage ? "processed-canvas is-ready" : "processed-canvas"}
                  aria-label="Recolored image preview"
                />
                {!loadedImage ? (
                  <div className="empty-preview">
                    <Sparkles aria-hidden="true" />
                    <span>Edited image appears here</span>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

export default App;
