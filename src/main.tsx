  import { createRoot } from "react-dom/client";
  import { BrowserRouter } from "react-router";
  import App from "./app/App.tsx";
  import { preloadPage } from "./app/components/lazyPages.tsx";
  import { pageLanguage } from "./app/text/text.mjs";
  import "./styles/index.css";

  // The language comes from the address only. Spanish pages live under /es/, and the
  // router is told so: every link inside a Spanish page then stays under /es/.
  const language = pageLanguage();
  document.documentElement.lang = language;
  if (window.location.pathname === "/es") window.history.replaceState(null, "", `/es/${window.location.search}`);

  // A player, club or compare page waits for its own code, so the plain page is replaced by the finished one. If that
  // download fails the app draws anyway and says so.
  const inside = window.location.pathname.replace(/^\/es(?=\/)/, "");
  const draw = () => createRoot(document.getElementById("root")!).render(<BrowserRouter basename={language === "es" ? "/es/" : "/"}><App /></BrowserRouter>);
  preloadPage(inside).then(draw, draw);
