import StlViewer from "../components/StlViewer";

export default function Page() {
  return (
    <div className="page">
      <a
        className="signature"
        href="https://github.com/yashsahare05"
        target="_blank"
        rel="noreferrer"
      >
        GitHub @yashsahare05
      </a>
      <header className="hero">
        <div>
          <p className="eyebrow">Three.js · STL Viewer</p>
          <h1>Upload an STL and inspect it instantly.</h1>
          <p className="lead">
            Lightweight, client-side rendering with orbit controls and clean
            lighting.
          </p>
        </div>
        <div className="badge">Local Rendering</div>
      </header>

      <main className="layout">
        <StlViewer />
      </main>

      <footer className="footer">
        <span>Drag to rotate. Scroll to zoom. Shift + drag to pan.</span>
        <span>No uploads leave your browser.</span>
      </footer>
    </div>
  );
}
