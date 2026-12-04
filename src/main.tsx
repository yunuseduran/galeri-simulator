import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { GameProvider } from "./game/state";
import { initCloud } from "./game/cloud";
import { capturePendingInvite } from "./game/pendingInvite";
import "./styles.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Splash } from "./components/Splash";

capturePendingInvite();

// Oturum ve kayıt eşitlenmeden oyun çizilmez (internet yoksa en çok 6 sn bekler)
const cloudReady = initCloud();

function Root() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void cloudReady.then(() => setReady(true));
  }, []);
  return (
    <>
      {ready && (
        <React.StrictMode>
          <ErrorBoundary>
            <GameProvider>
              <App />
            </GameProvider>
          </ErrorBoundary>
        </React.StrictMode>
      )}
      <Splash ready={ready} />
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Root />);
