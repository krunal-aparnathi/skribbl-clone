import { useRef, useEffect, useState, useCallback } from "react";
import { socket } from "../socket";

const COLORS = [
  "#000000", "#ffffff", "#ef4444", "#f97316", "#eab308",
  "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#78350f"
];

export default function CanvasBoard({ isDrawer, initialStrokes = [] }) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);

  const [color, setColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(5);

  // Convert mouse/touch client coordinates to normalized [0, 1] space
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

  // Helper to replay a full array of strokes (used on Undo & late join)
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

  // Listen for incoming drawing events from other players
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const onDrawStart = ({ x, y, color: strokeColor, size }) => {
      ctx.beginPath();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.moveTo(x * canvas.width, y * canvas.height);
    };

    const onDrawMove = ({ x, y }) => {
      ctx.lineTo(x * canvas.width, y * canvas.height);
      ctx.stroke();
    };

    const onDrawEnd = () => {
      ctx.closePath();
    };

    const onCanvasClear = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const onCanvasSync = ({ strokes }) => {
      redrawAllStrokes(strokes);
    };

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
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.moveTo(x * canvas.width, y * canvas.height);

    socket.emit("draw_start", { x, y, color, size: brushSize });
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

  const handleUndo = () => {
    if (!isDrawer) return;
    socket.emit("draw_undo");
  };

  const handleClear = () => {
    if (!isDrawer) return;
    socket.emit("canvas_clear");
  };

  return (
    <div className="canvas-wrapper">
      <canvas
        ref={canvasRef}
        width={800}
        height={500}
        className={`drawing-canvas ${isDrawer ? "can-draw" : ""}`}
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
          <div className="color-palette">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`color-swatch ${color === c ? "active" : ""}`}
                style={{ backgroundColor: c }}
                onClick={() => setColor(c)}
                title={c === "#ffffff" ? "Eraser" : c}
              />
            ))}
          </div>

          <div className="brush-controls">
            <button
              type="button"
              className={`tool-btn ${brushSize === 3 ? "active" : ""}`}
              onClick={() => setBrushSize(3)}
            >
              Thin
            </button>
            <button
              type="button"
              className={`tool-btn ${brushSize === 8 ? "active" : ""}`}
              onClick={() => setBrushSize(8)}
            >
              Medium
            </button>
            <button
              type="button"
              className={`tool-btn ${brushSize === 16 ? "active" : ""}`}
              onClick={() => setBrushSize(16)}
            >
              Thick
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => setColor("#ffffff")}
            >
              Eraser
            </button>
            <button type="button" className="tool-btn" onClick={handleUndo}>
              Undo
            </button>
            <button type="button" className="tool-btn danger" onClick={handleClear}>
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}