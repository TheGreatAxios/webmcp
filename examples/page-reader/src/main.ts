import "./styles.css";
import { registerPageReaderElement, type WebMCPPageReaderElement } from "./page-reader";
import { mountDossierApp } from "./dossier-app";
import { mountMarkdownInspector } from "./inspector";

// Register <webmcp-provider>, <webmcp-tool>, <webmcp-journey>, and <webmcp-page-reader>.
registerPageReaderElement();

const reader = document.getElementById("dossier-reader") as WebMCPPageReaderElement | null;
const dossierRoot = document.getElementById("dossier-root");
const inspectorRoot = document.getElementById("inspector-root");

if (reader && dossierRoot && inspectorRoot) {
  const inspector = mountMarkdownInspector(inspectorRoot, reader);
  mountDossierApp(dossierRoot, () => {
    inspector.refresh();
  });
}
