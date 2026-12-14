import type { WebMCPPageReaderElement } from "./page-reader";
import type { PageSectionSummary } from "./dom-to-markdown";

interface InspectorController {
  refresh: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractTextFromToolResult(raw: string | null): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as {
      content?: Array<{ type?: string; text?: string }>;
      markdown?: string;
    };
    if (Array.isArray(parsed.content)) {
      const text = parsed.content
        .filter((b) => b.type === "text" && typeof b.text === "string")
        .map((b) => b.text)
        .join("\n");
      if (text) return text;
    }
    if (typeof parsed.markdown === "string") return parsed.markdown;
  } catch {
    // Plain text result
  }
  return raw;
}

export function mountMarkdownInspector(
  container: HTMLElement,
  reader: WebMCPPageReaderElement,
): InspectorController {
  let drawerOpen = false;
  let selectedSectionId: string | null = null;
  let currentMarkdown = "";
  let currentSections: PageSectionSummary[] = [];
  let copiedTimeout: ReturnType<typeof setTimeout> | null = null;
  let activityTimeout: ReturnType<typeof setTimeout> | null = null;
  let activityState: { kind: "idle" | "active" | "cancel"; toolName?: string } = { kind: "idle" };
  let toolCount = 0;

  container.innerHTML = `
    <div class="inspector-bar" role="region" aria-label="WebMCP Page Reader Status">
      <div class="inspector-bar-inner">
        <div class="inspector-status-group">
          <span class="status-dot" id="wm-status-dot" data-state="idle" aria-hidden="true"></span>
          <span class="mono inspector-status-text" id="wm-status-text">WebMCP · initializing</span>
        </div>
        <button
          type="button"
          class="inspector-toggle-btn"
          id="wm-inspect-toggle"
          aria-expanded="false"
          aria-controls="wm-markdown-drawer"
        >Inspect Markdown</button>
      </div>
    </div>

    <div class="drawer-backdrop" id="wm-drawer-backdrop" hidden></div>
    <aside
      class="markdown-drawer"
      id="wm-markdown-drawer"
      aria-label="Agent Markdown Inspector"
      hidden
    >
      <div class="drawer-header">
        <div>
          <div class="drawer-eyebrow mono" id="wm-drawer-tool">read_page_markdown()</div>
          <h2 class="drawer-title">Agent Markdown View</h2>
        </div>
        <div class="drawer-actions">
          <button type="button" class="drawer-btn" id="wm-copy-btn">Copy</button>
          <button type="button" class="drawer-btn" id="wm-close-btn" aria-label="Close Markdown Inspector">Close</button>
        </div>
      </div>

      <div class="drawer-sections" id="wm-section-chips" aria-label="Page Sections"></div>

      <div class="drawer-body">
        <pre class="markdown-preview mono" id="wm-markdown-output"></pre>
      </div>

      <div class="drawer-footer mono" id="wm-drawer-meta"></div>
    </aside>
  `;

  const statusDot = container.querySelector<HTMLElement>("#wm-status-dot")!;
  const statusText = container.querySelector<HTMLElement>("#wm-status-text")!;
  const toggleBtn = container.querySelector<HTMLButtonElement>("#wm-inspect-toggle")!;
  const backdrop = container.querySelector<HTMLElement>("#wm-drawer-backdrop")!;
  const drawer = container.querySelector<HTMLElement>("#wm-markdown-drawer")!;
  const drawerTool = container.querySelector<HTMLElement>("#wm-drawer-tool")!;
  const sectionChips = container.querySelector<HTMLElement>("#wm-section-chips")!;
  const outputPre = container.querySelector<HTMLElement>("#wm-markdown-output")!;
  const drawerMeta = container.querySelector<HTMLElement>("#wm-drawer-meta")!;
  const copyBtn = container.querySelector<HTMLButtonElement>("#wm-copy-btn")!;
  const closeBtn = container.querySelector<HTMLButtonElement>("#wm-close-btn")!;

  function renderStatus(): void {
    statusDot.dataset.state = activityState.kind;
    if (activityState.kind === "active" && activityState.toolName) {
      statusText.textContent = `WebMCP · running ${activityState.toolName}`;
    } else if (activityState.kind === "cancel" && activityState.toolName) {
      statusText.textContent = `WebMCP · cancelled ${activityState.toolName}`;
    } else if (toolCount > 0) {
      statusText.textContent = `WebMCP · ${toolCount} read-only tools active`;
    } else {
      statusText.textContent = `WebMCP · connecting`;
    }
  }

  function flashActivity(kind: "active" | "cancel", toolName: string): void {
    activityState = { kind, toolName };
    renderStatus();
    if (activityTimeout) clearTimeout(activityTimeout);
    activityTimeout = setTimeout(() => {
      activityState = { kind: "idle" };
      renderStatus();
    }, 1100);
  }

  async function syncToolCount(): Promise<void> {
    const mc = document.modelContext;
    if (mc) {
      try {
        const tools = await mc.getTools();
        toolCount = tools.length;
      } catch {
        toolCount = navigator.modelContextTesting?.listTools().length ?? 0;
      }
    } else {
      toolCount = navigator.modelContextTesting?.listTools().length ?? 0;
    }
    renderStatus();
  }

  function wireModelContextEvents(): void {
    const mc = document.modelContext;
    if (!mc) return;
    mc.addEventListener("toolchange", () => {
      void syncToolCount();
    });
    mc.addEventListener("toolactivated", (ev) => {
      const toolName = (ev as Event & { toolName?: string }).toolName ?? "tool";
      flashActivity("active", toolName);
    });
    mc.addEventListener("toolcancel", (ev) => {
      const toolName = (ev as Event & { toolName?: string }).toolName ?? "tool";
      flashActivity("cancel", toolName);
    });
    void syncToolCount();
  }

  async function refreshDrawerContent(): Promise<void> {
    if (!drawerOpen) return;

    currentSections = reader.listSections();
    if (selectedSectionId && !currentSections.some((s) => s.id === selectedSectionId)) {
      selectedSectionId = null;
    }

    const testing = navigator.modelContextTesting;
    if (selectedSectionId) {
      drawerTool.textContent = `read_page_section({ id: "${selectedSectionId}" })`;
      if (testing) {
        try {
          const raw = await testing.executeTool(
            "read_page_section",
            JSON.stringify({ id: selectedSectionId }),
          );
          currentMarkdown = extractTextFromToolResult(raw);
        } catch {
          currentMarkdown = reader.readSection({ id: selectedSectionId })?.markdown ?? "";
        }
      } else {
        currentMarkdown = reader.readSection({ id: selectedSectionId })?.markdown ?? "";
      }
    } else {
      drawerTool.textContent = "read_page_markdown()";
      if (testing) {
        try {
          const raw = await testing.executeTool("read_page_markdown", "{}");
          currentMarkdown = extractTextFromToolResult(raw);
        } catch {
          currentMarkdown = reader.toMarkdown();
        }
      } else {
        currentMarkdown = reader.toMarkdown();
      }
    }

    sectionChips.innerHTML = [
      `<button type="button" class="section-chip ${selectedSectionId === null ? "is-active" : ""}" data-section-id="">Full Page</button>`,
      ...currentSections.map(
        (s) =>
          `<button type="button" class="section-chip ${selectedSectionId === s.id ? "is-active" : ""}" data-section-id="${escapeHtml(s.id)}">#${escapeHtml(s.id)}</button>`,
      ),
    ].join("");

    sectionChips.querySelectorAll<HTMLButtonElement>(".section-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const nextId = chip.dataset.sectionId || null;
        selectedSectionId = nextId;
        void refreshDrawerContent();
      });
    });

    outputPre.textContent = currentMarkdown;
    const lineCount = currentMarkdown ? currentMarkdown.split("\n").length : 0;
    drawerMeta.textContent = `${currentMarkdown.length.toLocaleString()} chars · ${lineCount} lines · ${currentSections.length} sections`;
  }

  function setDrawerOpen(next: boolean): void {
    drawerOpen = next;
    toggleBtn.setAttribute("aria-expanded", String(next));
    toggleBtn.textContent = next ? "Close Inspector" : "Inspect Markdown";
    backdrop.hidden = !next;
    drawer.hidden = !next;
    if (next) {
      void refreshDrawerContent();
    }
  }

  toggleBtn.addEventListener("click", () => setDrawerOpen(!drawerOpen));
  closeBtn.addEventListener("click", () => setDrawerOpen(false));
  backdrop.addEventListener("click", () => setDrawerOpen(false));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawerOpen) {
      setDrawerOpen(false);
    }
  });

  copyBtn.addEventListener("click", () => {
    if (!currentMarkdown) return;
    void navigator.clipboard?.writeText(currentMarkdown);
    copyBtn.textContent = "Copied";
    if (copiedTimeout) clearTimeout(copiedTimeout);
    copiedTimeout = setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 1200);
  });

  if (document.modelContext) {
    wireModelContextEvents();
  } else {
    document.addEventListener("webmcp-ready", wireModelContextEvents, { once: true });
  }

  return {
    refresh() {
      if (drawerOpen) {
        void refreshDrawerContent();
      }
    },
  };
}
