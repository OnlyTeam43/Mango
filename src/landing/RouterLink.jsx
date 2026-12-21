import React, { useSyncExternalStore } from "react";

const NAV_EVENT = "mango-route-change";

function subscribeNav(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", callback);
  window.addEventListener(NAV_EVENT, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(NAV_EVENT, callback);
  };
}

function getRouteSnapshot() {
  if (typeof window === "undefined") return "/";
  return window.location.pathname + window.location.search;
}

export function useRoute() {
  return useSyncExternalStore(subscribeNav, getRouteSnapshot, () => "/");
}

export function navigate(to) {
  if (typeof window === "undefined") return;
  if (to.startsWith("#")) {
    const el = document.getElementById(to.slice(1));
    if (el) el.scrollIntoView({ behavior: "smooth" });
    return;
  }
  const url = new URL(to, window.location.origin);
  const current = window.location.pathname + window.location.search;
  const next = url.pathname + url.search;
  if (current !== next) {
    window.history.pushState({}, "", next + url.hash);
    window.dispatchEvent(new Event(NAV_EVENT));
  }
  if (url.hash) {
    requestAnimationFrame(() => {
      const el = document.getElementById(url.hash.slice(1));
      if (el) el.scrollIntoView({ behavior: "smooth" });
    });
  } else {
    window.scrollTo(0, 0);
  }
}

export function Link({ href, onClick, target, ...props }) {
  return (
    <a
      href={href}
      target={target}
      onClick={(e) => {
        if (onClick) onClick(e);
        if (
          e.defaultPrevented ||
          target === "_blank" ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          !href ||
          href.startsWith("http") ||
          href.startsWith("mailto:") ||
          href.startsWith("tel:") ||
          href.startsWith("#")
        ) {
          return;
        }
        e.preventDefault();
        navigate(href);
      }}
      {...props}
    />
  );
}
