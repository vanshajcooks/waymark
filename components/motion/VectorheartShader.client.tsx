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
 * Dual-mode subtle ambient shader matching Waymark's original palette:
 * - Light mode: warm studio paper with subtle terracotta & deep-teal halftone flow.
 * - Dark mode: obsidian ink with subtle coral-amber & mint-teal dot grid flow.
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
    vec2 m = (u_mouse - 0.5) * aspect * 0.2;

    float t = u_time * 0.3;
    float w1 = sin(p.x * 2.8 + t + m.x * 2.5) * cos(p.y * 2.4 - t * 0.7 + m.y * 2.5);
    float w2 = sin((p.x - p.y) * 3.4 - t * 0.55);
    float field = (w1 + w2) * 0.25 + 0.5;

    // Light palette: warm paper + terracotta + deep teal
    vec3 lightBase = vec3(0.972, 0.961, 0.937);
    vec3 lightPrimary = vec3(0.851, 0.306, 0.157);
    vec3 lightAccent = vec3(0.114, 0.435, 0.416);
    vec3 lightWash = mix(lightPrimary, lightAccent, smoothstep(0.25, 0.85, field));
    vec3 lightBg = mix(lightBase, lightWash, 0.075 + 0.045 * sin(field * 3.14159));

    // Dark palette: obsidian + coral-orange + mint-teal
    vec3 darkBase = vec3(0.082, 0.094, 0.125);
    vec3 darkPrimary = vec3(0.937, 0.416, 0.259);
    vec3 darkAccent = vec3(0.196, 0.722, 0.627);
    vec3 darkWash = mix(darkPrimary, darkAccent, smoothstep(0.25, 0.85, field));
    vec3 darkBg = mix(darkBase, darkWash, 0.10 + 0.05 * sin(field * 3.14159));

    vec3 bg = mix(lightBg, darkBg, u_dark);

    // Subtle crisp dot pattern
    vec2 cellPx = mod(gl_FragCoord.xy, 12.0) - 6.0;
    float dist = length(cellPx);
    float dotRadius = 1.35 + 0.65 * smoothstep(0.25, 0.85, field);
    float dotMask = 1.0 - smoothstep(dotRadius - 0.45, dotRadius + 0.45, dist);

    vec3 lightDot = mix(lightPrimary, lightAccent, smoothstep(0.25, 0.85, uv.x));
    vec3 darkDot = mix(darkPrimary, darkAccent, smoothstep(0.25, 0.85, uv.x));
    vec3 dotColor = mix(lightDot, darkDot, u_dark);

    vec3 finalColor = mix(bg, dotColor, dotMask * mix(0.22, 0.26, u_dark));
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
  return document.documentElement.getAttribute("data-theme") === "dark" ? 1 : 0;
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
