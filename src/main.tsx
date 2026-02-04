import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Forzar modo oscuro para descansar la vista 🌙
document.documentElement.classList.add("dark");

createRoot(document.getElementById("root")!).render(<App />);
