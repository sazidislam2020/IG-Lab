// One analytics page view per route change, plus referral/utm capture and
// the consented third-party tags. Renders nothing.
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { captureAttribution, loadTags, trackPage } from "../lib/analytics";

let started = false;

export default function RouteTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (started) return;
    started = true;
    captureAttribution();
    loadTags(); // only acts if the visitor already accepted analytics cookies
  }, []);

  useEffect(() => {
    // admin screens are not worth counting
    if (!pathname.startsWith("/admin")) trackPage(pathname);
  }, [pathname]);

  return null;
}
