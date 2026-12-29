import "@fontsource-variable/gabarito/index.css";
import "@fontsource-variable/onest/index.css";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/base.css";
import "./styles/visor.css";
import "./styles/shell.css";
import "./styles/lists.css";
import "./styles/dialog.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
