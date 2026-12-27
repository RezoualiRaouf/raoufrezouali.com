"use client";

import { RefObject, useEffect, useState, useSyncExternalStore } from "react";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Whether the element is on screen (with a small margin). */
export function useInView(ref: RefObject<Element | null>, margin = "120px"): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin]);
  return inView;
}

/**
 * For content that moves the first time it scrolls into view: "hidden" until
 * then, "shown" from then on. Content already on screen at load, and everything
 * without JavaScript or with reduced motion, stays "static".
 */
export function useEntrance(ref: RefObject<Element | null>, bottomMargin = "-10%") {
  const [state, setState] = useState<"static" | "hidden" | "shown">("static");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    setState("hidden");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setState("shown");
        observer.disconnect();
      },
      { rootMargin: `0px 0px ${bottomMargin} 0px` },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, bottomMargin]);
  return state;
}

// Checked once per page load: support does not change while the page is open.
let webglSupport: boolean | undefined;
function detectWebGL(): boolean {
  if (webglSupport === undefined) {
    try {
      const canvas = document.createElement("canvas");
      webglSupport = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}
const noSubscribe = () => () => {};

/** True when the browser can create a WebGL context. Null until checked. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore<boolean | null>(noSubscribe, detectWebGL, () => null);
}

/** True on devices with a precise pointer (mouse, trackpad). */
export function useFinePointer(): boolean {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFine(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return fine;
}
