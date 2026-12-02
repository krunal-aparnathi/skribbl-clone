import { useRef, useEffect, useState, useCallback } from "react";
import { socket } from "../socket";

const COLORS = [
  "#000000", "#64748b", "#ef4444", "#f97316", "#eab308",
  "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#78350f"
];

const BRUSH_SIZES = [
  { label: "Fine", size: 3, preview: 6 },
  { label: "Medium", size: 8, preview: 11 },
  { label: "Bold", size: 16, preview: 17 },
];

export default function CanvasBoard({ isDrawer, initialStrokes = [] }) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);

  const [activeColor, setActiveColor] = useState("#000000");
  const [isEraser, setIsEraser] = useState(false);
  const [brushSize, setBrushSize] = useState(8);

  const currentStrokeColor = isEraser ? "#ffffff" : activeColor;

  const getNormalizedCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  };

  const redrawAllStrokes = useCallback((strokes) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    strokes.forEach((stroke) => {
      if (!stroke.points || stroke.points.length === 0) return;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const first = stroke.points[0];
      ctx.moveTo(first.x * canvas.width, first.y * canvas.height);

      if (stroke.points.length === 1) {
        ctx.lineTo(first.x * canvas.width, first.y * canvas.height);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(
            stroke.points[i].x * canvas.width,
            stroke.points[i].y * canvas.height
          );
        }
      }
      ctx.stroke();
    });
  }, []);

  useEffect(() => {
    redrawAllStrokes(initialStrokes);
  }, [initialStrokes, redrawAllStrokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const onDrawStart = ({ x, y, color, size }) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.moveTo(x * canvas.width, y * canvas.height);
    };

    const onDrawMove = ({ x, y }) => {
      ctx.lineTo(x * canvas.width, y * canvas.height);
      ctx.stroke();
    };

    const onDrawEnd = () => ctx.closePath();

    const onCanvasClear = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const onCanvasSync = ({ strokes }) => redrawAllStrokes(strokes);

    socket.on("draw_start", onDrawStart);
    socket.on("draw_move", onDrawMove);
    socket.on("draw_end", onDrawEnd);
    socket.on("canvas_clear", onCanvasClear);
    socket.on("canvas_sync", onCanvasSync);

    return () => {
      socket.off("draw_start", onDrawStart);
      socket.off("draw_move", onDrawMove);
      socket.off("draw_end", onDrawEnd);
      socket.off("canvas_clear", onCanvasClear);
      socket.off("canvas_sync", onCanvasSync);
    };
  }, [redrawAllStrokes]);

  const handlePointerDown = (e) => {
    if (!isDrawer) return;
    isDrawingRef.current = true;

    const { x, y } = getNormalizedCoords(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    ctx.beginPath();
    ctx.strokeStyle = currentStrokeColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.moveTo(x * canvas.width, y * canvas.height);

    socket.emit("draw_start", { x, y, color: currentStrokeColor, size: brushSize });
  };

  const handlePointerMove = (e) => {
    if (!isDrawer || !isDrawingRef.current) return;
    const { x, y } = getNormalizedCoords(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    ctx.lineTo(x * canvas.width, y * canvas.height);
    ctx.stroke();

    socket.emit("draw_move", { x, y });
  };

  const handlePointerUp = () => {
    if (!isDrawer || !isDrawingRef.current) return;
    isDrawingRef.current = false;
    socket.emit("draw_end");
  };

  return (
    <div className="canvas-wrapper">
      <canvas
        ref={canvasRef}
        width={800}
        height={500}
        className={`drawing-canvas ${isDrawer ? (isEraser ? "can-erase" : "can-draw") : ""}`}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        onTouchStart={handlePointerDown}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
      />

      {isDrawer && (
        <div className="toolbar">
          {/* Group 1: Color Swatches */}
          <div className="tool-group">
            <span className="tool-group-label">Color</span>
            <div className="color-palette">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`color-swatch ${!isEraser && activeColor === c ? "active" : ""}`}
                  style={{ backgroundColor: c }}
                  onClick={() => {
                    setActiveColor(c);
                    setIsEraser(false);
                  }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Group 2: Stroke Thickness with Visual Dots */}
          <div className="tool-group">
            <span className="tool-group-label">Stroke</span>
            <div className="tool-row">
              {BRUSH_SIZES.map((b) => (
                <button
                  key={b.size}
                  type="button"
                  className={`tool-btn size-btn ${brushSize === b.size ? "active" : ""}`}
                  onClick={() => setBrushSize(b.size)}
                  title={`${b.label} (${b.size}px)`}
                >
                  <span
                    className="size-dot"
                    style={{
                      width: `${b.preview}px`,
                      height: `${b.preview}px`,
                      backgroundColor: brushSize === b.size ? "#ffffff" : "#0f172a",
                    }}
                  />
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Group 3: Mode & History Actions */}
          <div className="tool-group">
            <span className="tool-group-label">Tools</span>
            <div className="tool-row">
              <button
                type="button"
                className={`tool-btn ${!isEraser ? "active" : ""}`}
                onClick={() => setIsEraser(false)}
              >
                ✏️ Pen
              </button>
              <button
                type="button"
                className={`tool-btn ${isEraser ? "active-eraser" : ""}`}
                onClick={() => setIsEraser(true)}
              >
                🧽 Eraser
              </button>
              <button
                type="button"
                className="tool-btn"
                onClick={() => socket.emit("draw_undo")}
                title="Undo last stroke"
              >
                ↩️ Undo
              </button>
              <button
                type="button"
                className="tool-btn danger"
                onClick={() => socket.emit("canvas_clear")}
                title="Clear entire board"
              >
                🗑️ Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}