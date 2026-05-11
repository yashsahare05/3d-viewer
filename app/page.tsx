import ModelViewer from "../components/ModelViewer";

export default function Page() {
  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Vertex · Core</p>
          <h1>Vertex 3D Viewer</h1>
          <p className="lead">
            Professional multi-format 3D inspection in your browser.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div className="badge">Local Rendering</div>
          <a
            className="signature"
            href="https://github.com/yashsahare05"
            target="_blank"
            rel="noreferrer"
          >
            GitHub @yashsahare05
          </a>
        </div>
      </header>

      <main className="layout">
        <ModelViewer />
      </main>

      <footer className="footer">
        <span>Drag to rotate. Scroll to zoom. Shift + drag to pan.</span>
        <span>No uploads leave your browser.</span>
      </footer>
    </div>
  );
}
