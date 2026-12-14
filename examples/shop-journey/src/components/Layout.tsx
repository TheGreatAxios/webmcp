import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import {
  experimental_useWebMCPJourney,
  useWebMCP,
} from "@thegreataxios/webmcp-react";
import {
  BROWSE_TOOLS,
  CART_TOOLS,
  CHECKOUT_TOOLS,
  phaseForPathname,
} from "./JourneyTools";
import { useStore } from "../state/store";

interface ToolSignalState {
  readonly kind: "activated" | "cancelled";
  readonly toolName: string;
}

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { totals } = useStore();
  const { available } = useWebMCP();
  const { activeJourneys, isToolExposed } = experimental_useWebMCPJourney();
  const [exposedTools, setExposedTools] = useState<string[] | null>(null);
  const [toolSignal, setToolSignal] = useState<ToolSignalState | null>(null);

  const phase = activeJourneys[0] ?? phaseForPathname(location.pathname);

  useEffect(() => {
    if (!available || !navigator.modelContextTesting) {
      setExposedTools(null);
      return;
    }
    const refresh = () => {
      setExposedTools(navigator.modelContextTesting!.listTools().map((t) => t.name));
    };
    refresh();
    navigator.modelContextTesting.registerToolsChangedCallback(refresh);
  }, [available, location.pathname, activeJourneys.join(",")]);

  useEffect(() => {
    if (!available || typeof document === "undefined" || !document.modelContext) return;
    const mc = document.modelContext;
    let clearTimer: ReturnType<typeof setTimeout> | null = null;

    const showSignal = (kind: "activated" | "cancelled", ev: Event) => {
      const toolName = (ev as Event & { toolName?: string }).toolName;
      if (!toolName) return;
      setToolSignal({ kind, toolName });
      if (clearTimer) clearTimeout(clearTimer);
      clearTimer = setTimeout(() => setToolSignal(null), 4000);
    };

    const onActivated = (ev: Event) => showSignal("activated", ev);
    const onCancel = (ev: Event) => showSignal("cancelled", ev);

    mc.addEventListener("toolactivated", onActivated);
    mc.addEventListener("toolcancel", onCancel);
    return () => {
      if (clearTimer) clearTimeout(clearTimer);
      mc.removeEventListener("toolactivated", onActivated);
      mc.removeEventListener("toolcancel", onCancel);
    };
  }, [available]);

  const fallbackTools = [...BROWSE_TOOLS, ...CART_TOOLS, ...CHECKOUT_TOOLS].filter((name) =>
    isToolExposed(name),
  );
  const activeToolList = exposedTools ?? fallbackTools;
  const toolCount = activeToolList.length;

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="wordmark">
            KANSO
            <span className="wordmark-sub">Objects</span>
          </Link>

          <nav className="site-nav" aria-label="Primary">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            >
              Objects
            </NavLink>
            <NavLink
              to="/cart"
              className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            >
              Bag
              <span className="bag-count mono">({totals.itemCount})</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="site-main" key={location.pathname}>
        <div className="container route-enter">{children}</div>
      </main>

      <aside className="journey-bar" aria-label="Active shopping journey status">
        <div className="container journey-bar-inner">
          <div className="journey-status-left">
            <span className="journey-dot" aria-hidden="true" />
            <span className="mono journey-phase">
              Journey: {phase} · {toolCount} {toolCount === 1 ? "tool" : "tools"}
            </span>
          </div>

          <div className="journey-status-right mono">
            {toolSignal ? (
              <span
                className={`journey-event ${
                  toolSignal.kind === "cancelled" ? "is-cancelled" : "is-activated"
                }`}
                role="status"
                aria-live="polite"
              >
                {toolSignal.kind === "activated" ? "Activated" : "Cancelled"} ·{" "}
                {toolSignal.toolName}
              </span>
            ) : (
              <span className="journey-tool-names">{activeToolList.join(" · ")}</span>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
