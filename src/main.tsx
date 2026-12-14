  import { createRoot } from "react-dom/client";
  import { BrowserRouter } from "react-router";
  import App from "./app/App.tsx";
  import { pageLanguage } from "./app/text/text.mjs";
  import "./styles/index.css";

  // The language comes from the address only. Spanish pages live under /es/, and the
  // router is told so: every link inside a Spanish page then stays under /es/.
  const language = pageLanguage();
  document.documentElement.lang = language;
  if (window.location.pathname === "/es") window.history.replaceState(null, "", `/es/${window.location.search}`);

  createRoot(document.getElementById("root")!).render(<BrowserRouter basename={language === "es" ? "/es/" : "/"}><App /></BrowserRouter>);
