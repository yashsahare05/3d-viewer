"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

const DEFAULT_STATUS = "Waiting for an STL file.";
type UpAxis = "x" | "y" | "z";

export default function StlViewer() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshRef = useRef<
    THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null
  >(null);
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
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    camera.position.set(3.2, 2.4, 3.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 400;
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
      new THREE.LineBasicMaterial({ color: 0xef4444 }) // Red-500
    );
    const yAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -axisLength, 0),
        new THREE.Vector3(0, axisLength, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0x22c55e }) // Green-500
    );
    const zAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, -axisLength),
        new THREE.Vector3(0, 0, axisLength),
      ]),
      new THREE.LineBasicMaterial({ color: 0x3b82f6 }) // Blue-500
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
      texture.minFilter = THREE.LinearFilter;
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
    const labels = [labelX, labelY, labelZ].filter(
      (label): label is THREE.Sprite => label !== null
    );
    gizmoLabelsRef.current = labels;

    const gizmoContainer = gizmoContainerRef.current;
    let gizmoRenderer: THREE.WebGLRenderer | null = null;
    if (gizmoContainer) {
      gizmoRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      gizmoRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      gizmoRenderer.setClearColor(0x000000, 0);
      gizmoRenderer.setSize(
        gizmoContainer.clientWidth,
        gizmoContainer.clientHeight,
        false
      );
      gizmoContainer.appendChild(gizmoRenderer.domElement);
      gizmoRendererRef.current = gizmoRenderer;
    }

    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    rendererRef.current = renderer;

    const handleResize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (gizmoContainer && gizmoRenderer) {
        gizmoRenderer.setSize(
          gizmoContainer.clientWidth,
          gizmoContainer.clientHeight,
          false
        );
      }
    };

    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      const gizmoSceneCurrent = gizmoSceneRef.current;
      const gizmoCameraCurrent = gizmoCameraRef.current;
      const gizmoRootCurrent = gizmoRootRef.current;
      if (gizmoSceneCurrent && gizmoCameraCurrent && gizmoRenderer) {
        if (gizmoRootCurrent) {
          gizmoRootCurrent.quaternion.copy(camera.quaternion).invert();
        }
        gizmoCameraCurrent.updateProjectionMatrix();
        gizmoRenderer.render(gizmoSceneCurrent, gizmoCameraCurrent);
      }
      rafRef.current = requestAnimationFrame(animate);
    };

    handleResize();
    animate();
    setIsReady(true);

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      controls.dispose();
      renderer.dispose();
      if (meshRef.current) {
        meshRef.current.geometry.dispose();
        meshRef.current.material.dispose();
        scene.remove(meshRef.current);
      }
      if (gridRef.current) {
        gridRef.current.geometry.dispose();
      }
      if (gridMaterialRef.current) {
        gridMaterialRef.current.dispose();
      }
      axisLinesRef.current.forEach((line) => {
        line.geometry.dispose();
        if (Array.isArray(line.material)) {
          line.material.forEach((material) => material.dispose());
        } else {
          line.material.dispose();
        }
      });
      if (gizmoAxesRef.current) {
        gizmoAxesRef.current.geometry.dispose();
        gizmoAxesRef.current.material.dispose();
      }
      gizmoLabelsRef.current.forEach((label) => {
        if (!label) return;
        if (label.material?.map) label.material.map.dispose();
        if (label.material) label.material.dispose();
      });
      if (gizmoRenderer) {
        gizmoRenderer.dispose();
      }
      if (gizmoContainer && gizmoRenderer?.domElement) {
        gizmoContainer.removeChild(gizmoRenderer.domElement);
      }
      container.removeChild(renderer.domElement);
    };
  }, []);

  const formatBytes = (bytes: number) => {
    if (!Number.isFinite(bytes)) return "--";
    const units = ["B", "KB", "MB", "GB"];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex += 1;
    }
    return `${size.toFixed(size < 10 ? 2 : 1)} ${units[unitIndex]}`;
  };

  const disposeCurrentMesh = () => {
    const scene = sceneRef.current;
    if (!scene || !meshRef.current) return;
    const mesh = meshRef.current;
    mesh.geometry.dispose();
    mesh.material.dispose();
    scene.remove(mesh);
    meshRef.current = null;
  };

  const fitCameraToMesh = (mesh: THREE.Object3D) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = THREE.MathUtils.degToRad(camera.fov);
    let cameraZ = Math.abs((maxDim / 2) / Math.tan(fov / 2));
    cameraZ *= 1.6;

    camera.position.set(center.x + cameraZ, center.y + cameraZ * 0.6, center.z + cameraZ);
    camera.near = maxDim / 100;
    camera.far = maxDim * 100;
    camera.updateProjectionMatrix();

    const safeMax = Math.max(20, maxDim * 12);
    controls.maxDistance = safeMax;

    controls.target.copy(center);
    controls.update();

    if (gridRef.current) {
      const gridSize = Math.max(10, maxDim * 6);
      gridRef.current.scale.set(gridSize / 200, 1, gridSize / 200);
      if (gridMaterialRef.current) {
        const intensity = Math.min(0.9, Math.max(0.25, 120 / (gridSize + 40)));
        gridMaterialRef.current.opacity = intensity;
        gridMaterialRef.current.needsUpdate = true;
      }
    }
  };

  const alignMeshToAxis = (mesh: THREE.Object3D, axis: UpAxis) => {
    mesh.rotation.set(0, 0, 0);
    mesh.position.set(0, 0, 0);

    const axisVectors: Record<UpAxis, THREE.Vector3> = {
      x: new THREE.Vector3(1, 0, 0),
      y: new THREE.Vector3(0, 1, 0),
      z: new THREE.Vector3(0, 0, 1),
    };

    const from = axisVectors[axis];
    const to = axisVectors.y;
    const quaternion = new THREE.Quaternion().setFromUnitVectors(from, to);
    mesh.setRotationFromQuaternion(quaternion);
    mesh.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(mesh);
    if (Number.isFinite(box.min.y)) {
      mesh.position.y -= box.min.y;
    }
    mesh.updateMatrixWorld(true);
  };

  const loadSTL = (arrayBuffer: ArrayBuffer) => {
    const scene = sceneRef.current;
    if (!scene) return;

    const loader = new STLLoader();
    const geometry = loader.parse(arrayBuffer);
    geometry.computeVertexNormals();
    geometry.center();
    geometry.computeBoundingBox();

    const material = new THREE.MeshStandardMaterial({
      color: 0x7c3aed, // Purple
      metalness: 0.1,
      roughness: 0.5,
    });

    const mesh = new THREE.Mesh(geometry, material);
    disposeCurrentMesh();
    meshRef.current = mesh;
    scene.add(mesh);
    alignMeshToAxis(mesh, upAxis);
    fitCameraToMesh(mesh);
  };

  useEffect(() => {
    if (!meshRef.current) return;
    alignMeshToAxis(meshRef.current, upAxis);
    fitCameraToMesh(meshRef.current);
  }, [upAxis]);

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".stl")) {
      setStatus("Only .stl files are supported.");
      setIsLoading(false);
      setLoadProgress(0);
      return;
    }
    setFileName(file.name);
    setFileSize(formatBytes(file.size));
    setStatus("Loading STL...");
    setIsLoading(true);
    setLoadProgress(0);

    const reader = new FileReader();
    reader.onloadstart = () => {
      setIsLoading(true);
      setLoadProgress(0);
    };
    reader.onprogress = (event: ProgressEvent<FileReader>) => {
      if (!event.lengthComputable) return;
      const progress = (event.loaded / event.total) * 100;
      setLoadProgress(Math.min(100, Math.max(0, progress)));
    };
    reader.onload = (event: ProgressEvent<FileReader>) => {
      try {
        const result = event.target?.result;
        if (!(result instanceof ArrayBuffer)) {
          setStatus("Failed to parse STL file.");
          setIsLoading(false);
          setLoadProgress(0);
          return;
        }
        setStatus("Processing geometry...");
        loadSTL(result);
        setLoadProgress(100);
        setStatus("Model loaded.");
      } catch (error) {
        console.error(error);
        setStatus("Failed to parse STL file.");
      } finally {
        setIsLoading(false);
      }
    };
    reader.onerror = () => {
      setStatus("Could not read the file.");
      setIsLoading(false);
      setLoadProgress(0);
    };
    reader.onabort = () => {
      setStatus("File load canceled.");
      setIsLoading(false);
      setLoadProgress(0);
    };
    reader.readAsArrayBuffer(file);
  };

  const progressValue = Math.min(100, Math.max(0, loadProgress));

  return (
    <section className="viewer-shell">
      <div className="panel">
        <h2>Upload</h2>
        <div
          className="dropzone"
          onDragOver={(event) => {
            event.preventDefault();
            event.currentTarget.classList.add("hover");
          }}
          onDragLeave={(event) => {
            event.currentTarget.classList.remove("hover");
          }}
          onDrop={(event) => {
            event.preventDefault();
            event.currentTarget.classList.remove("hover");
            handleFile(event.dataTransfer.files[0]);
          }}
        >
          <p>Drag and drop your STL here</p>
          <label>
            Choose file
              <input
                type="file"
                accept=".stl"
                onChange={(event) => handleFile(event.currentTarget.files?.[0])}
              />
          </label>
        </div>
        {isLoading && (
          <div
            className="upload-progress"
            role="progressbar"
            aria-valuenow={Math.round(progressValue)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="upload-progress__label">
              <span>Uploading</span>
              <span>{Math.round(progressValue)}%</span>
            </div>
            <div className="upload-progress__track">
              <div
                className="upload-progress__fill"
                style={{ width: `${Math.max(2, progressValue)}%` }}
              />
            </div>
          </div>
        )}
        <div className="meta">
          <div>
            <strong>File:</strong> {fileName}
          </div>
          <div>
            <strong>Size:</strong> {fileSize}
          </div>
          <div>
            <strong>Status:</strong> {status}
          </div>
        </div>
        <div className="axis-options">
          <h3>Vertical Axis</h3>
          <div className="axis-group">
            {(["x", "y", "z"] as UpAxis[]).map((axis) => (
              <label key={axis} className="axis-option">
                <input
                  type="radio"
                  name="up-axis"
                  value={axis}
                  checked={upAxis === axis}
                  onChange={() => setUpAxis(axis)}
                />
                {axis.toUpperCase()}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="viewer">
        <div className="canvas" ref={containerRef} />
        <div className="gizmo" ref={gizmoContainerRef} />
        {!isReady && <div className="overlay">Preparing renderer...</div>}
        {isReady && !meshRef.current && (
          <div className="overlay">Drop an STL to start viewing.</div>
        )}
      </div>
    </section>
  );
}
