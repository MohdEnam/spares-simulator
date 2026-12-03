import { useEffect, useState } from "react";
import panthalassaLogo from "./logo.png";

const rippleIndexes = [0, 1, 2];
const sparkleIndexes = [0, 1, 2, 3, 4, 5];

export function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 2000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="splash-screen"
      role="status"
      aria-label="Loading Panthalassa Spares Intelligence"
    >
      <div className="splash-starfield" aria-hidden="true" />
      <div className="splash-sparkles" aria-hidden="true">
        {sparkleIndexes.map((index) => (
          <span className="splash-sparkle" key={index} />
        ))}
      </div>
      <div className="splash-ripples" aria-hidden="true">
        {rippleIndexes.map((index) => (
          <span className="splash-ripple" key={index} />
        ))}
      </div>
      <div className="splash-content">
        <div className="splash-logo">
          <img src={panthalassaLogo} alt="Panthalassa" />
        </div>
        <p className="splash-caption">SPARES INTELLIGENCE</p>
        <div className="splash-loader" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
