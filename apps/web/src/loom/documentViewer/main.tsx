import "@fontsource-variable/inter";
import "../../index.css";
import "./documentViewer.css";

import { createRoot } from "react-dom/client";

import { I18nProvider } from "~/i18n/I18nProvider";
import "~/i18n/initializeI18n"; // GT sets itself up on import (#54122)
import { DocumentViewerApp } from "./DocumentViewerApp";

// Upstream components it renders (ChatMarkdownAssetImage) call useGT(), which needs GT set up and its provider.
createRoot(document.getElementById("root")!).render(
  <I18nProvider>
    <DocumentViewerApp />
  </I18nProvider>,
);
