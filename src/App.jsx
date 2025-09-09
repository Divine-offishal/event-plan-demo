import React, { useRef, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, TransformControls } from "@react-three/drei";

// ---------------- Asset Definitions ----------------
const ASSETS = [
  {
    id: "rect",
    name: "Rectangle Seat",
    svg: <rect width="80" height="40" rx="6" ry="6" />,
    defaultStyle: { fill: "#e6f7ff", stroke: "#0f172a" },
    model: null,
  },
  {
    id: "circle",
    name: "Round Seat",
    svg: <circle r="22" cx="22" cy="22" />,
    defaultStyle: { fill: "#fff7ed", stroke: "#92400e" },
    model: null,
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
    model: null,
  },
];

// Helper to create asset instance
function createAssetInstance(assetId, dropX = 100, dropY = 100) {
  const assetMeta = ASSETS.find((a) => a.id === assetId);
  if (!assetMeta) return null;
  return {
    id: `a_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    assetId: assetMeta.id,
    x: dropX,
    y: dropY,
    z: 0, // height for 3D
    rotation: 0,
    scale: 1,
    style: { ...assetMeta.defaultStyle },
    meta: { name: assetMeta.name },
  };
}

// ---------------- 3D Item Renderer ----------------
function ThreeAsset({ inst, isSelected, onSelect, onUpdate }) {
  const meshRef = useRef();
  const transformRef = useRef();

  // Sync changes back into JSON when transform happens
  useEffect(() => {
    if (!transformRef.current) return;

    const controls = transformRef.current;

    function handleChange() {
      if (!meshRef.current) return;
      const obj = meshRef.current;
      onUpdate(inst.id, {
        x: obj.position.x * 50, // convert back to 2D units
        y: obj.position.z * 50,
        z: obj.position.y,
        rotation: (obj.rotation.y * 180) / Math.PI,
        scale: obj.scale.x,
      });
    }

    controls.addEventListener("objectChange", handleChange);
    return () => controls.removeEventListener("objectChange", handleChange);
  }, [inst.id, onUpdate]);

  return (
    <TransformControls
      ref={transformRef}
      enabled={isSelected}
      mode="translate"
      onMouseDown={(e) => {
        e.stopPropagation();
        onSelect(inst.id);
      }}
    >
      <mesh
        ref={meshRef}
        position={[inst.x / 50, inst.z, inst.y / 50]} // map 2D → 3D
        rotation={[0, (inst.rotation * Math.PI) / 180, 0]}
        scale={[inst.scale, inst.scale, inst.scale]}
      >
        <boxGeometry args={[1, 0.5, 1]} />
        <meshStandardMaterial color={inst.style.fill} />
      </mesh>
    </TransformControls>
  );
}

// ---------------- Main App ----------------
export default function App() {
  const [instances, setInstances] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [viewMode, setViewMode] = useState("2d"); // "2d" | "3d"
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(null);

  // Load saved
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

  // Save on change
  useEffect(() => {
    localStorage.setItem("event_planner_document", JSON.stringify(instances));
  }, [instances]);

  const selected = instances.find((i) => i.id === selectedId) || null;

  // ------- 2D Editor Helpers -------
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
      list.map((it) =>
        it.id === dragging.id
          ? { ...it, x: pt.x - dragging.offsetX, y: pt.y - dragging.offsetY }
          : it
      )
    );
  }
  function onPointerUp() {
    setDragging(null);
  }

  function updateSelected(updater) {
    setInstances((list) =>
      list.map((it) => (it.id === selectedId ? { ...it, ...updater(it) } : it))
    );
  }

  function onUpdate3D(id, changes) {
    setInstances((list) =>
      list.map((it) => (it.id === id ? { ...it, ...changes } : it))
    );
  }

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 border-r p-4 bg-white">
        <h2 className="font-semibold mb-3">Assets</h2>
        <div className="space-y-3">
          {ASSETS.map((a) => (
            <div
              key={a.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", a.id)}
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
          <button
            onClick={() => setViewMode((m) => (m === "2d" ? "3d" : "2d"))}
            className="px-3 py-1 bg-indigo-600 text-white rounded"
          >
            Toggle {viewMode === "2d" ? "3D Preview" : "2D Editor"}
          </button>
        </div>
      </aside>

      {/* Main editor */}
      <main className="flex-1 p-4">
        {viewMode === "2d" ? (
          // ------- 2D SVG Editor -------
          <div
            className="border rounded bg-white h-full flex flex-col overflow-hidden"
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          >
            <svg
              ref={svgRef}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onPointerDown={() => setSelectedId(null)}
              width="100%"
              height="100%"
              viewBox="0 0 1200 700"
              className="block flex-1"
            >
              <rect width="1200" height="700" fill="#f9fafb" />
              {instances.map((inst) => {
                const meta = ASSETS.find((a) => a.id === inst.assetId);
                if (!meta) return null;
                const isSelected = inst.id === selectedId;
                const transform = `translate(${inst.x - 50} ${inst.y - 25}) rotate(${inst.rotation} 50 25) scale(${inst.scale})`;
                return (
                  <g
                    key={inst.id}
                    transform={transform}
                    onPointerDown={(e) => onPointerDownInstance(e, inst)}
                    style={{ cursor: "move" }}
                  >
                    {inst.assetId === "rect" && (
                      <rect
                        width="80"
                        height="40"
                        rx="6"
                        ry="6"
                        fill={inst.style.fill}
                        stroke={inst.style.stroke}
                      />
                    )}
                    {inst.assetId === "circle" && (
                      <circle
                        r="22"
                        cx="22"
                        cy="22"
                        fill={inst.style.fill}
                        stroke={inst.style.stroke}
                      />
                    )}
                    {inst.assetId === "screen" && (
                      <g>
                        <rect
                          width="200"
                          height="20"
                          rx="4"
                          ry="4"
                          fill={inst.style.fill}
                          stroke={inst.style.stroke}
                        />
                        <rect
                          y="28"
                          width="200"
                          height="10"
                          rx="2"
                          ry="2"
                          fill={inst.style.fill}
                          stroke={inst.style.stroke}
                        />
                      </g>
                    )}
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
                );
              })}
            </svg>
          </div>
        ) : (
          // ------- 3D Preview -------
          <div className="h-full border rounded bg-black">
            <Canvas camera={{ position: [0, 10, 15], fov: 50 }}>
              <ambientLight intensity={0.5} />
              <directionalLight position={[5, 10, 5]} />
              <gridHelper args={[20, 20]} />

              {instances.map((inst) => (
                <ThreeAsset
                  key={inst.id}
                  inst={inst}
                  isSelected={inst.id === selectedId}
                  onSelect={setSelectedId}
                  onUpdate={onUpdate3D}
                />
              ))}

              <OrbitControls />
            </Canvas>
          </div>
        )}
      </main>

      <aside className="w-80 border-l p-4 bg-white">
        <h3 className="font-semibold mb-2">Inspector</h3>
        {!selected ? (
          <div className="text-sm text-gray-500">Select an asset</div>
        ) : (
          <div className="space-y-3 text-sm">
            <div>
              <label className="block font-medium">Name</label>
              <div className="p-1 text-gray-700">{selected.meta.name}</div>
            </div>

            {/* Position */}
            <div>
              <label className="block font-medium">Position (x, y, z)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={Math.round(selected.x)}
                  onChange={(e) =>
                    updateSelected(() => ({ x: parseFloat(e.target.value) }))
                  }
                  className="border rounded px-2 py-1 w-20"
                />
                <input
                  type="number"
                  value={Math.round(selected.y)}
                  onChange={(e) =>
                    updateSelected(() => ({ y: parseFloat(e.target.value) }))
                  }
                  className="border rounded px-2 py-1 w-20"
                />
                <input
                  type="number"
                  value={Math.round(selected.z)}
                  onChange={(e) =>
                    updateSelected(() => ({ z: parseFloat(e.target.value) }))
                  }
                  className="border rounded px-2 py-1 w-20"
                />
              </div>
            </div>

            {/* Rotation */}
            <div>
              <label className="block font-medium">Rotation (deg)</label>
              <input
                type="number"
                value={Math.round(selected.rotation)}
                onChange={(e) =>
                  updateSelected(() => ({ rotation: parseFloat(e.target.value) }))
                }
                className="border rounded px-2 py-1 w-full"
              />
            </div>

            {/* Scale */}
            <div>
              <label className="block font-medium">Scale</label>
              <input
                type="number"
                step="0.1"
                value={selected.scale}
                onChange={(e) =>
                  updateSelected(() => ({ scale: parseFloat(e.target.value) }))
                }
                className="border rounded px-2 py-1 w-full"
              />
            </div>

            {/* Fill color */}
            <div>
              <label className="block font-medium">Fill Color</label>
              <input
                type="color"
                value={selected.style.fill}
                onChange={(e) =>
                  updateSelected(() => ({
                    style: { ...selected.style, fill: e.target.value },
                  }))
                }
                className="w-16 h-8 border rounded"
              />
            </div>

            {/* Stroke color */}
            <div>
              <label className="block font-medium">Stroke Color</label>
              <input
                type="color"
                value={selected.style.stroke}
                onChange={(e) =>
                  updateSelected(() => ({
                    style: { ...selected.style, stroke: e.target.value },
                  }))
                }
                className="w-16 h-8 border rounded"
              />
            </div>

            {/* Debug JSON toggle */}
            <details>
              <summary className="cursor-pointer text-gray-500 text-xs">Raw JSON</summary>
              <pre className="text-xs bg-gray-100 p-2 rounded mt-1">
                {JSON.stringify(selected, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </aside>
    </div>
  );
}

