"use client";
import { useSyncExternalStore } from "react";

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");
export const useIsWide = () => useMediaQuery("(width >= 48rem)");

let webglSupport: boolean | undefined;
function hasWebGL() {
  if (webglSupport === undefined) {
    const gl = document.createElement("canvas").getContext("webgl2");
    webglSupport = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webglSupport;
}

/** Undefined during server rendering, then true or false in the browser. */
export const useWebGL = () => useSyncExternalStore<boolean | undefined>(() => () => {}, hasWebGL, () => undefined);
