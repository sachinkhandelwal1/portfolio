import { useEffect, useState } from "react";

/**
 * Minimal hash router for GitHub Pages: "#/arcade/outpost" -> "/arcade/outpost".
 * Plain section anchors like "#projects" are not routes and return "/".
 */
function currentRoute(): string {
  const hash = window.location.hash;
  return hash.startsWith("#/") ? hash.slice(1) : "/";
}

export function useHashRoute(): string {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const onChange = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

/** Navigate to a hash route ("/" clears the hash and returns to the home page). */
export function navigate(route: string): void {
  if (route === "/") {
    history.pushState(null, "", window.location.pathname + window.location.search);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = route;
  }
}
