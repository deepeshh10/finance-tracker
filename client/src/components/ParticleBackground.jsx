import { useEffect, useMemo, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import { useTheme } from "../context/ThemeContext.jsx";

export default function ParticleBackground({ children, className = "" }) {
  const { theme } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => setReady(true));
  }, []);

  const options = useMemo(() => {
    const link =
      typeof window !== "undefined"
        ? getComputedStyle(document.documentElement).getPropertyValue("--particle-link").trim() ||
          "#94a3b8"
        : "#94a3b8";
    const dot =
      typeof window !== "undefined"
        ? getComputedStyle(document.documentElement).getPropertyValue("--particle-dot").trim() ||
          "#64748b"
        : "#64748b";
    return {
      fullScreen: { enable: false, zIndex: 0 },
      background: { color: { value: "transparent" } },
      fpsLimit: 60,
      particles: {
        color: { value: dot },
        links: {
          color: link,
          distance: 110,
          enable: true,
          opacity: theme === "light" ? 0.12 : 0.2,
          width: 1,
        },
        move: {
          enable: true,
          speed: theme === "light" ? 0.28 : 0.4,
          outModes: { default: "bounce" },
        },
        number: { density: { enable: true }, value: theme === "light" ? 36 : 44 },
        opacity: { value: { min: 0.08, max: theme === "light" ? 0.28 : 0.4 } },
        shape: { type: "circle" },
        size: { value: { min: 1, max: 2.5 } },
      },
      detectRetina: true,
    };
  }, [theme]);

  return (
    <div className={`position-relative ${className}`} style={{ minHeight: "100vh" }}>
      {ready && (
        <Particles
          id="tsparticles-bg"
          className="position-fixed top-0 start-0 w-100 h-100"
          style={{ zIndex: 0, pointerEvents: "none" }}
          options={options}
        />
      )}
      <div className="position-relative" style={{ zIndex: 1 }}>
        {children}
      </div>
    </div>
  );
}
