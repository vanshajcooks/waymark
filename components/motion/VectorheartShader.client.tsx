"use client";

import { useEffect, useRef } from "react";

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

/**
 * Dual-mode Waymark Neocities GLSL fragment shader:
 * - Light mode (u_dark = 0.0): Warm alabaster paper with cobalt & emerald halftone wave.
 * - Dark mode  (u_dark = 1.0): Midnight cyber-deck with phosphor-mint & periwinkle CRT dot-matrix.
 */
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_mouse;
  uniform float u_dark;

  void main() {
    vec2 uv = v_uv;
    vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
    vec2 p = (uv - 0.5) * aspect;
    vec2 m = (u_mouse - 0.5) * aspect * 0.25;

    float t = u_time * 0.35;
    float w1 = sin(p.x * 3.1 + t + m.x * 3.0) * cos(p.y * 2.7 - t * 0.8 + m.y * 3.0);
    float w2 = sin((p.x - p.y) * 4.0 - t * 0.65);
    float field = (w1 + w2) * 0.25 + 0.5;

    // Light palette (Warm Paper OS)
    vec3 lightPaper = vec3(0.968, 0.960, 0.935);
    vec3 lightCobalt = vec3(0.305, 0.435, 0.847);
    vec3 lightEmerald = vec3(0.137, 0.608, 0.431);
    vec3 lightTint = mix(lightCobalt, lightEmerald, smoothstep(0.2, 0.85, field));
    vec3 lightBg = mix(lightPaper, lightTint, 0.13 + 0.07 * sin(field * 3.14159));

    // Dark palette (Midnight Cyber-Deck)
    vec3 darkBase = vec3(0.055, 0.075, 0.118);
    vec3 darkCobalt = vec3(0.380, 0.545, 0.945);
    vec3 darkMint = vec3(0.240, 0.855, 0.580);
    vec3 darkTint = mix(darkCobalt, darkMint, smoothstep(0.2, 0.85, field));
    vec3 darkBg = mix(darkBase, darkTint, 0.16 + 0.08 * sin(field * 3.14159));

    vec3 bg = mix(lightBg, darkBg, u_dark);

    // Crisp halftone dot-matrix overlay
    vec2 cellPx = mod(gl_FragCoord.xy, 10.0) - 5.0;
    float dist = length(cellPx);
    float dotRadius = 1.55 + 0.85 * smoothstep(0.25, 0.85, field);
    float dotMask = 1.0 - smoothstep(dotRadius - 0.45, dotRadius + 0.45, dist);

    vec3 lightDot = mix(lightCobalt, lightEmerald, smoothstep(0.3, 0.85, uv.x + 0.12 * sin(t)));
    vec3 darkDot = mix(darkCobalt, darkMint, smoothstep(0.3, 0.85, uv.x + 0.12 * sin(t)));
    vec3 dotColor = mix(lightDot, darkDot, u_dark);

    // Subtle scanline shimmer in dark mode
    float scan = mix(1.0, 0.94 + 0.06 * sin(gl_FragCoord.y * 1.5), u_dark);
    vec3 finalColor = mix(bg, dotColor, dotMask * mix(0.32, 0.36, u_dark)) * scan;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function getTargetDark(): number {
  if (typeof document === "undefined") return 0;
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? 1
    : 0;
}

export default function VectorheartShader({
  className = "",
}: {
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const mouseLoc = gl.getUniformLocation(program, "u_mouse");
    const darkLoc = gl.getUniformLocation(program, "u_dark");

    let mouseX = 0.5;
    let mouseY = 0.5;
    let targetDark = getTargetDark();
    let currentDark = targetDark;
    let rafId = 0;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    };

    const drawOnce = (now: number) => {
      resize();
      const elapsed = prefersReduced ? 0 : (now - start) / 1000;
      currentDark += (targetDark - currentDark) * (prefersReduced ? 1 : 0.14);
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(mouseLoc, mouseX, mouseY);
      gl.uniform1f(darkLoc, currentDark);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const renderFrame = (now: number) => {
      drawOnce(now);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const observer = new MutationObserver(() => {
      targetDark = getTargetDark();
      if (prefersReduced) {
        drawOnce(performance.now());
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        mouseX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        mouseY = Math.max(
          0,
          Math.min(1, 1 - (e.clientY - rect.top) / rect.height)
        );
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("resize", resize);
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
