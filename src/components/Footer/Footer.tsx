import { siteConfig } from "../../data/siteConfig";
import "./Footer.css";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer__inner container">
        <span>
          © {year} {siteConfig.name}
        </span>
        <span className="footer__built-with">Built with React &amp; TypeScript</span>
      </div>
    </footer>
  );
}
