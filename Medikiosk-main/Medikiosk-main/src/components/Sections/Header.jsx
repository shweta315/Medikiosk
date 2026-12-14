import { useDemo } from "../../context/DemoContext.jsx";

export default function Header() {
  const { tr, setActivePortal } = useDemo();

  return (
    <>
      <div className="tricolour-bar" />
      <div className="govt-strip"><div className="container">Government of India • Digital health service demonstration</div></div>
      <header className="site-header">
        <div className="container row site-header-row">
          <button className="brand-mark" onClick={() => setActivePortal(null)}>
            <span className="brand-glyph" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                <rect width="24" height="24" rx="6" fill="#0F3B35" />
                <path d="M12 6v12M6 12h12" stroke="#F6F3EC" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
            <span className="brand-text">
              <span className="brand-hi">{tr("brandName")}</span>
              <span className="brand-tag">{tr("brandTag")}</span>
            </span>
          </button>

          <nav className="site-nav" aria-label="Primary navigation">
            <a href="#portals">Services</a>
            <a href="#portals">Patient, doctor &amp; hospital admin</a>
          </nav>

          <div className="row header-right">
            <a href="#portals" className="btn btn-primary btn-sm">
              Access services
            </a>
          </div>
        </div>
      </header>
    </>
  );
}
