import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Force service worker update on page load - critical for Safari cache issues
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(registrations => {
    registrations.forEach(registration => {
      registration.update();
    });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
