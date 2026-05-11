"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

const DEFAULT_STATUS = "Waiting for a 3D model file.";
type UpAxis = "x" | "y" | "z";

export default function ModelViewer() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRef = useRef<THREE.Object3D | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const gridMaterialRef = useRef<THREE.LineBasicMaterial | null>(null);
  const axisLinesRef = useRef<THREE.Line[]>([]);
  const gizmoSceneRef = useRef<THREE.Scene | null>(null);
  const gizmoCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const gizmoContainerRef = useRef<HTMLDivElement | null>(null);
  const gizmoRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const gizmoRootRef = useRef<THREE.Group | null>(null);
  const gizmoAxesRef = useRef<THREE.AxesHelper | null>(null);
  const gizmoLabelsRef = useRef<THREE.Sprite[]>([]);

  const [fileName, setFileName] = useState("None");
  const [fileSize, setFileSize] = useState("--");
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [upAxis, setUpAxis] = useState<UpAxis>("z");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 5000);
    camera.position.set(5, 5, 5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 2000;
    controls.zoomSpeed = 1.2;

    const ambient = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.0);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
    keyLight.position.set(4, 8, 6);
    const fillLight = new THREE.DirectionalLight(0x7c3aed, 0.2);
    fillLight.position.set(-5, -2, -3);
    scene.add(ambient, keyLight, fillLight);

    const gridMaterial = new THREE.LineBasicMaterial({
      color: 0x7c3aed,
      opacity: 0.15,
      transparent: true,
    });
    const grid = new THREE.GridHelper(200, 40, 0x7c3aed, 0xeeeeee);
    grid.material = gridMaterial;
    grid.position.y = 0;
    scene.add(grid);
    gridRef.current = grid;
    gridMaterialRef.current = gridMaterial;

    const axisLength = 1000;
    const xAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-axisLength, 0, 0),
        new THREE.Vector3(axisLength, 0, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0xef4444 })
    );
    const yAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -axisLength, 0),
        new THREE.Vector3(0, axisLength, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0x22c55e })
    );
    const zAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, -axisLength),
        new THREE.Vector3(0, 0, axisLength),
      ]),
      new THREE.LineBasicMaterial({ color: 0x3b82f6 })
    );
    scene.add(xAxis, yAxis, zAxis);
    axisLinesRef.current = [xAxis, yAxis, zAxis];

    const gizmoScene = new THREE.Scene();
    const gizmoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    gizmoCamera.position.set(0, 0, 3);
    gizmoCamera.lookAt(0, 0, 0);
    const gizmoRoot = new THREE.Group();
    const gizmoAxes = new THREE.AxesHelper(0.9);
    gizmoRoot.add(gizmoAxes);

    const createLabelSprite = (label: string, color: string): THREE.Sprite | null => {
      const canvas = document.createElement("canvas");
      const size = 128;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.clearRect(0, 0, size, size);
      ctx.font = "bold 64px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.fillText(label, size / 2, size / 2);

      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(0.32, 0.32, 0.32);
      return sprite;
    };

    const labelX = createLabelSprite("X", "#ef4444");
    const labelY = createLabelSprite("Y", "#22c55e");
    const labelZ = createLabelSprite("Z", "#3b82f6");
    const labelOffset = 0.95;
    if (labelX) {
      labelX.position.set(labelOffset, 0, 0);
      gizmoRoot.add(labelX);
    }
    if (labelY) {
      labelY.position.set(0, labelOffset, 0);
      gizmoRoot.add(labelY);
    }
    if (labelZ) {
      labelZ.position.set(0, 0, labelOffset);
      gizmoRoot.add(labelZ);
    }

    gizmoScene.add(gizmoRoot);
    gizmoSceneRef.current = gizmoScene;
    gizmoCameraRef.current = gizmoCamera;
    gizmoRootRef.current = gizmoRoot;
    gizmoAxesRef.current = gizmoAxes;
    gizmoLabelsRef.current = [labelX, labelY, labelZ].filter(
      (label): label is THREE.Sprite => label !== null
    );

    const gizmoContainer = gizmoContainerRef.current;
    if (gizmoContainer) {
      const gizmoRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      gizmoRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      gizmoRenderer.setClearColor(0x000000, 0);
      gizmoRenderer.setSize(gizmoContainer.clientWidth, gizmoContainer.clientHeight, false);
      gizmoContainer.appendChild(gizmoRenderer.domElement);
      gizmoRendererRef.current = gizmoRenderer;
    }

    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    rendererRef.current = renderer;

    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      if (gizmoSceneRef.current && gizmoCameraRef.current && gizmoRendererRef.current) {
        if (gizmoRootRef.current) {
          gizmoRootRef.current.quaternion.copy(camera.quaternion).invert();
        }
        gizmoRendererRef.current.render(gizmoSceneRef.current, gizmoCameraRef.current);
      }
      rafRef.current = requestAnimationFrame(animate);
    };

    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (gizmoContainer && gizmoRendererRef.current) {
        gizmoRendererRef.current.setSize(
          gizmoContainer.clientWidth,
          gizmoContainer.clientHeight,
          false
        );
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    animate();
    setIsReady(true);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      controls.dispose();
      renderer.dispose();
      disposeCurrentModel();
      if (gridRef.current) gridRef.current.geometry.dispose();
      if (gridMaterialRef.current) gridMaterialRef.current.dispose();
      axisLinesRef.current.forEach((l) => {
        l.geometry.dispose();
        (l.material as THREE.Material).dispose();
      });
      if (gizmoRendererRef.current) gizmoRendererRef.current.dispose();
    };
  }, []);

  const disposeCurrentModel = () => {
    const scene = sceneRef.current;
    if (!scene || !modelRef.current) return;
    scene.remove(modelRef.current);
    modelRef.current.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        if (Array.isArray(node.material)) {
          node.material.forEach((m) => m.dispose());
        } else {
          node.material.dispose();
        }
      }
    });
    modelRef.current = null;
  };

  const fitCameraToModel = (model: THREE.Object3D) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = THREE.MathUtils.degToRad(camera.fov);
    let cameraZ = Math.abs((maxDim / 2) / Math.tan(fov / 2));
    cameraZ *= 2.0;

    camera.position.set(center.x + cameraZ, center.y + cameraZ * 0.6, center.z + cameraZ);
    camera.near = maxDim / 100;
    camera.far = maxDim * 100;
    camera.updateProjectionMatrix();

    controls.target.copy(center);
    controls.maxDistance = maxDim * 15;
    controls.update();

    if (gridRef.current) {
      const gridSize = Math.max(10, maxDim * 8);
      gridRef.current.scale.set(gridSize / 200, 1, gridSize / 200);
    }
  };

  const alignModelToAxis = (model: THREE.Object3D, axis: UpAxis) => {
    model.rotation.set(0, 0, 0);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);

    const axisVectors: Record<UpAxis, THREE.Vector3> = {
      x: new THREE.Vector3(1, 0, 0),
      y: new THREE.Vector3(0, 1, 0),
      z: new THREE.Vector3(0, 0, 1),
    };

    const quaternion = new THREE.Quaternion().setFromUnitVectors(axisVectors[axis], new THREE.Vector3(0, 1, 0));
    model.setRotationFromQuaternion(quaternion);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    if (Number.isFinite(box.min.y)) {
      model.position.y -= box.min.y;
    }
    model.updateMatrixWorld(true);
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    const ext = file.name.toLowerCase().split(".").pop();
    const supported = ["stl", "glb", "gltf", "obj", "fbx"];
    if (!ext || !supported.includes(ext)) {
      setStatus(`Format .${ext} not supported.`);
      return;
    }

    setFileName(file.name);
    setFileSize(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);
    setStatus(`Loading ${ext.toUpperCase()}...`);
    setIsLoading(true);
    setLoadProgress(0);

    const url = URL.createObjectURL(file);
    const manager = new THREE.LoadingManager();
    manager.onProgress = (u, items, total) => {
      setLoadProgress((items / total) * 100);
    };

    try {
      let loadedObject: THREE.Object3D | null = null;

      if (ext === "stl") {
        const loader = new STLLoader(manager);
        const geometry = await loader.loadAsync(url);
        geometry.computeVertexNormals();
        const material = new THREE.MeshStandardMaterial({ color: 0x7c3aed, metalness: 0.1, roughness: 0.5 });
        loadedObject = new THREE.Mesh(geometry, material);
      } else if (ext === "glb" || ext === "gltf") {
        const loader = new GLTFLoader(manager);
        const gltf = await loader.loadAsync(url);
        loadedObject = gltf.scene;
      } else if (ext === "obj") {
        const loader = new OBJLoader(manager);
        loadedObject = await loader.loadAsync(url);
        loadedObject.traverse(node => {
            if (node instanceof THREE.Mesh) {
                node.material = new THREE.MeshStandardMaterial({ color: 0x7c3aed, metalness: 0.1, roughness: 0.5 });
            }
        });
      } else if (ext === "fbx") {
        const loader = new FBXLoader(manager);
        loadedObject = await loader.loadAsync(url);
      }

      if (loadedObject) {
        disposeCurrentModel();
        modelRef.current = loadedObject;
        sceneRef.current?.add(loadedObject);
        alignModelToAxis(loadedObject, upAxis);
        fitCameraToModel(loadedObject);
        setStatus("Uploaded Successfully");
      }
    } catch (err) {
      console.error(err);
      setStatus("Error loading model.");
    } finally {
      setIsLoading(false);
      URL.revokeObjectURL(url);
    }
  };

  useEffect(() => {
    if (modelRef.current) {
      alignModelToAxis(modelRef.current, upAxis);
      fitCameraToModel(modelRef.current);
    }
  }, [upAxis]);

  return (
    <section className="viewer-shell">
      <div className="panel">
        <h2>Upload</h2>
        <div
          className="dropzone"
          onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add("hover"); }}
          onDragLeave={e => e.currentTarget.classList.remove("hover")}
          onDrop={e => {
            e.preventDefault();
            e.currentTarget.classList.remove("hover");
            handleFile(e.dataTransfer.files[0]);
          }}
        >
          <p>Drag & drop 3D model</p>
          <p style={{ fontSize: '10px', color: 'var(--muted)', marginTop: '-8px' }}>.glb, .gltf, .obj, .fbx, .stl</p>
          <label>
            Choose file
            <input type="file" accept=".stl,.glb,.gltf,.obj,.fbx" onChange={e => handleFile(e.target.files?.[0])} />
          </label>
        </div>
        {isLoading && (
          <div className="upload-progress">
            <div className="upload-progress__label">
              <span>{loadProgress < 100 ? "Uploading Asset" : "Processing Geometry"}</span>
              <span>{Math.round(loadProgress)}%</span>
            </div>
            <div className="upload-progress__track">
              <div 
                className="upload-progress__fill" 
                style={{ 
                  width: `${loadProgress}%`,
                  background: loadProgress < 100 ? 'var(--accent)' : '#059669',
                  transition: 'width 0.3s ease, background 0.3s ease'
                }} 
              />
            </div>
          </div>
        )}
        <div className="meta">
          <div><strong>File:</strong> {fileName}</div>
          <div><strong>Size:</strong> {fileSize}</div>
          <div style={{ color: status.includes("Successfully") ? '#059669' : 'inherit' }}>
            <strong>Status:</strong> {status}
          </div>
        </div>
        <div className="axis-options">
          <h3>Vertical Axis</h3>
          <div className="axis-group">
            {(["x", "y", "z"] as UpAxis[]).map(axis => (
              <label key={axis} className="axis-option">
                <input type="radio" name="up-axis" checked={upAxis === axis} onChange={() => setUpAxis(axis)} />
                {axis.toUpperCase()}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="viewer">
        <div className="canvas" ref={containerRef} />
        <div className="gizmo" ref={gizmoContainerRef} />
        {!isReady && <div className="overlay">Preparing...</div>}
        {isReady && !modelRef.current && <div className="overlay">Drop a 3D model to begin.</div>}
      </div>
    </section>
  );
}
