import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { GameProvider } from "./game/state";
import { initCloud } from "./game/cloud";
import "./styles.css";
import { ErrorBoundary } from "./components/ErrorBoundary";

const root = ReactDOM.createRoot(document.getElementById("root")!);
root.render(<div className="boot-screen">☁️ Bağlanıyor…</div>);

// Oturum ve kayıt eşitlenmeden oyun çizilmez (internet yoksa en çok 6 sn bekler)
void initCloud().then(() => {
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <GameProvider>
          <App />
        </GameProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
});
