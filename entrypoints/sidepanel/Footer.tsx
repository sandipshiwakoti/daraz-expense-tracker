import { openPrivacy } from '@/components/useReport';
import { SOURCE_CODE_URL } from '@/lib/config';

export function Footer() {
  return (
    <footer className="foot">
      <button className="link-btn" onClick={() => void openPrivacy()}>
        How it works &amp; privacy
      </button>
      <span className="muted" aria-hidden="true">
        ·
      </span>
      <a className="link-btn" href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">
        Source code on GitHub
      </a>
    </footer>
  );
}
