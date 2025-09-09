import React, { useRef, useState, useEffect } from "react";

// Simple single-file React + Tailwind example app for an event arrangement planner canvas.
// Features:
// - Left asset palette (drag SVG assets)
// - Central SVG canvas (drop to add asset with saved properties)
// - Select asset, edit properties (x, y, rotation, scale, fill, stroke)
// - Move selected asset by dragging inside canvas
// - Save to / Load from JSON (simulates backend; uses localStorage)
// - Export / Import JSON


// ---------- Asset definitions (designer would provide SVGs) ----------
const ASSETS = [
  {
    id: "rect",
    name: "Rectangle Seat",
    svg: (
      <rect width="80" height="40" rx="6" ry="6" />
    ),
    defaultStyle: { fill: "#e6f7ff", stroke: "#0f172a" },
  },
  {
    id: "circle",
    name: "Round Seat",
    svg: (
      <circle r="22" cx="22" cy="22" />
    ),
    defaultStyle: { fill: "#fff7ed", stroke: "#92400e" },
  },
  {
    id: "screen",
    name: "Screen / Stage",
    svg: (
      <g>
        <rect width="200" height="20" rx="4" ry="4" />
        <rect y="28" width="200" height="10" rx="2" ry="2" />
      </g>
    ),
    defaultStyle: { fill: "#0f172a", stroke: "#0f172a" },
  },
];

// Helper to create an asset object instance (what will be saved in DB)
function createAssetInstance(assetId, dropX = 100, dropY = 100) {
  const assetMeta = ASSETS.find((a) => a.id === assetId);
  if (!assetMeta) return null;
  return {
    id: `a_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    assetId: assetMeta.id,
    x: dropX,
    y: dropY,
    rotation: 0,
    scale: 1,
    style: { ...assetMeta.defaultStyle },
    meta: { name: assetMeta.name },
  };
}

export default function App() {
  const [instances, setInstances] = useState([]); // saved assets on canvas
  const [selectedId, setSelectedId] = useState(null);
  const [dragging, setDragging] = useState(null); // { id, offsetX, offsetY }
  const svgRef = useRef(null);

  // Load from localStorage on mount (simulating fetching from backend)
  useEffect(() => {
    const saved = localStorage.getItem("event_planner_document");
    if (saved) {
      try {
        setInstances(JSON.parse(saved));
      } catch (e) {
        console.warn("Failed to parse saved document", e);
      }
    }
  }, []);

  // Save to localStorage whenever instances change (simulates auto-save)
  useEffect(() => {
    localStorage.setItem("event_planner_document", JSON.stringify(instances));
  }, [instances]);

  // Drag from palette handlers
  function onDragStart(e, assetId) {
    e.dataTransfer.setData("text/plain", assetId);
  }

  function getSvgPoint(evt) {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    const cursorPt = pt.matrixTransform(svg.getScreenCTM().inverse());
    return { x: cursorPt.x, y: cursorPt.y };
  }

  function onDrop(e) {
    e.preventDefault();
    const assetId = e.dataTransfer.getData("text/plain");
    if (!assetId) return;
    const pt = getSvgPoint(e);
    const instance = createAssetInstance(assetId, pt.x, pt.y);
    if (instance) setInstances((s) => [...s, instance]);
  }

  function onDragOver(e) {
    e.preventDefault();
  }

  // Pointer-based move for instances inside canvas
  function onPointerDownInstance(e, inst) {
    e.stopPropagation();
    const pt = getSvgPoint(e);
    setDragging({ id: inst.id, offsetX: pt.x - inst.x, offsetY: pt.y - inst.y });
    setSelectedId(inst.id);
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const pt = getSvgPoint(e);
    setInstances((list) =>
      list.map((it) => (it.id === dragging.id ? { ...it, x: pt.x - dragging.offsetX, y: pt.y - dragging.offsetY } : it))
    );
  }

  function onPointerUp() {
    setDragging(null);
  }

  // Update a property of selected instance
  function updateSelected(updater) {
    setInstances((list) => list.map((it) => (it.id === selectedId ? { ...it, ...updater(it) } : it)));
  }

  function removeSelected() {
    setInstances((list) => list.filter((it) => it.id !== selectedId));
    setSelectedId(null);
  }

  function clearCanvas() {
    if (!confirm("Clear canvas? This will remove all assets.")) return;
    setInstances([]);
    setSelectedId(null);
    localStorage.removeItem("event_planner_document");
  }

  function exportJson() {
    const data = JSON.stringify(instances, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "event_document.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (Array.isArray(parsed)) setInstances(parsed);
        else alert("Invalid document format");
      } catch (err) {
        alert("Failed to parse JSON");
      }
    };
    reader.readAsText(file);
  }

  const selected = instances.find((i) => i.id === selectedId) || null;

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Left palette */}
      <aside className="w-64 border-r p-4 bg-white">
        <h2 className="font-semibold mb-3">Assets</h2>
        <div className="space-y-3">
          {ASSETS.map((a) => (
            <div
              key={a.id}
              draggable
              onDragStart={(e) => onDragStart(e, a.id)}
              className="flex items-center gap-3 p-2 border rounded cursor-grab hover:bg-gray-50"
            >
              <svg width={44} height={44} viewBox="0 0 88 44" className="block">
                <g transform="translate(4,4)">{a.svg}</g>
              </svg>
              <div className="text-sm">{a.name}</div>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <h3 className="font-medium">Document</h3>
          <div className="flex gap-2 mt-2">
            <button onClick={exportJson} className="px-3 py-1 bg-green-600 text-white rounded">Export</button>
            <label className="px-3 py-1 bg-blue-600 text-white rounded cursor-pointer">
              Import
              <input type="file" accept="application/json" className="hidden" onChange={importJson} />
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={clearCanvas} className="px-3 py-1 bg-red-500 text-white rounded">Clear</button>
          </div>
        </div>

        <div className="mt-6 text-xs text-gray-600">
          <div className="font-semibold">Note</div>
          <div>Drop assets onto the canvas. Click to select an item and edit properties.</div>
        </div>
      </aside>

      {/* Canvas */}
      <main className="flex-1 p-4">
        <div className="border rounded bg-white h-full flex flex-col overflow-hidden">
          <div className="flex items-center justify-between p-2 border-b">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-medium">Canvas</h3>
              <div className="text-sm text-gray-500">Drag assets from the left</div>
            </div>
            <div className="text-sm text-gray-600">Selected: {selected?.meta?.name || "—"}</div>
          </div>

          <div className="flex-1 relative" onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
            <svg
              ref={svgRef}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onPointerDown={() => setSelectedId(null)}
              width="100%"
              height="100%"
              viewBox="0 0 1200 700"
              className="block"
            >
              {/* background grid */}
              <defs>
                <pattern id="smallGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e6e6e6" strokeWidth="0.5" />
                </pattern>
                <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
                  <rect width="100" height="100" fill="url(#smallGrid)" />
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#d1d5db" strokeWidth="1" />
                </pattern>
              </defs>

              <rect width="1200" height="700" fill="url(#grid)" />

              {/* render instances */}
              {instances.map((inst) => {
                const meta = ASSETS.find((a) => a.id === inst.assetId);
                if (!meta) return null;
                const isSelected = inst.id === selectedId;
                const transform = `translate(${inst.x - 50} ${inst.y - 25}) rotate(${inst.rotation} 50 25) scale(${inst.scale})`;
                return (
                  <g
                    key={inst.id}
                    transform={transform}
                    style={{ cursor: "move" }}
                    onPointerDown={(e) => onPointerDownInstance(e, inst)}
                  >
                    {/* wrapper for style application */}
                    <g>
                      {/* apply styles by cloning meta.svg with props - we use dangerouslySetInner so keep svg simple */}
                      {/* We render the provided svg elements but apply style attributes dynamically. */}
                      {/** We cannot clone React nodes easily here without mapping; render using SVG elements provided by meta.svg but apply fill/stroke by wrapping in a <g> with currentColor technique. For simplicity we render a foreignObject fallback: we'll render the SVG nodes but pass style via attributes if shapes exist. **/}
                      {/* lightweight approach: use a small switch on assetId */}
                      {inst.assetId === "rect" && (
                        <rect width="80" height="40" rx="6" ry="6" fill={inst.style.fill} stroke={inst.style.stroke} />
                      )}
                      {inst.assetId === "circle" && (
                        <g>
                          <circle r="22" cx="22" cy="22" fill={inst.style.fill} stroke={inst.style.stroke} />
                        </g>
                      )}
                      {inst.assetId === "screen" && (
                        <g>
                          <rect width="200" height="20" rx="4" ry="4" fill={inst.style.fill} stroke={inst.style.stroke} />
                          <rect y="28" width="200" height="10" rx="2" ry="2" fill={inst.style.fill} stroke={inst.style.stroke} />
                        </g>
                      )}

                      {/* selection outline */}
                      {isSelected && (
                        <rect
                          x={-8}
                          y={-8}
                          width={220}
                          height={64}
                          rx={6}
                          fill="none"
                          stroke="#2563eb"
                          strokeDasharray="6 4"
                        />
                      )}
                    </g>
                  </g>
                );
              })}
            </svg>

            {/* small footer */}
            <div className="absolute left-3 bottom-3 text-xs text-gray-500 bg-white/80 p-1 rounded">Canvas: 1200 x 700</div>
          </div>
        </div>
      </main>

      {/* Right inspector */}
      <aside className="w-80 border-l p-4 bg-white">
        <h3 className="font-semibold mb-2">Inspector</h3>
        {!selected ? (
          <div className="text-sm text-gray-500">Select an asset to see/edit properties</div>
        ) : (
          <div className="space-y-3">
            <div className="text-sm font-medium">{selected.meta.name}</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">X</label>
              <input
                type="number"
                value={Math.round(selected.x)}
                onChange={(e) => updateSelected(() => ({ x: Number(e.target.value) }))}
                className="border rounded p-1 text-sm"
              />
              <label className="text-xs">Y</label>
              <input
                type="number"
                value={Math.round(selected.y)}
                onChange={(e) => updateSelected(() => ({ y: Number(e.target.value) }))}
                className="border rounded p-1 text-sm"
              />
              <label className="text-xs">Rotation</label>
              <input
                type="number"
                value={selected.rotation}
                onChange={(e) => updateSelected(() => ({ rotation: Number(e.target.value) }))}
                className="border rounded p-1 text-sm"
              />
              <label className="text-xs">Scale</label>
              <input
                type="number"
                step="0.1"
                value={selected.scale}
                onChange={(e) => updateSelected(() => ({ scale: Number(e.target.value) }))}
                className="border rounded p-1 text-sm"
              />
            </div>

            <div>
              <div className="text-xs">Fill</div>
              <input
                type="color"
                value={selected.style.fill}
                onChange={(e) => updateSelected((it) => ({ style: { ...it.style, fill: e.target.value } }))}
                className="w-full h-8 mt-1"
              />
            </div>
            <div>
              <div className="text-xs">Stroke</div>
              <input
                type="color"
                value={selected.style.stroke}
                onChange={(e) => updateSelected((it) => ({ style: { ...it.style, stroke: e.target.value } }))}
                className="w-full h-8 mt-1"
              />
            </div>

            <div className="flex gap-2 mt-2">
              <button onClick={removeSelected} className="flex-1 bg-red-500 text-white px-3 py-1 rounded">Delete</button>
              <button
                onClick={() => {
                  // duplicate
                  const dup = { ...selected, id: `a_${Date.now()}` };
                  setInstances((s) => [...s, { ...dup, x: dup.x + 30, y: dup.y + 30 }]);
                }}
                className="flex-1 bg-gray-800 text-white px-3 py-1 rounded"
              >
                Duplicate
              </button>
            </div>

            <div className="pt-3 text-xs text-gray-500">
              <div className="font-medium">Saved JSON (backend-friendly)</div>
              <pre className="bg-gray-100 p-2 rounded max-h-40 overflow-auto text-[11px]">{JSON.stringify(selected, null, 2)}</pre>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

