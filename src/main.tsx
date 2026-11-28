import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { AppStoreProvider } from "./store/AppStore";
import "./styles.css";
import "./modern.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/500.css";
import "@fontsource/source-sans-3/600.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppStoreProvider>
      <App />
    </AppStoreProvider>
  </React.StrictMode>,
);
