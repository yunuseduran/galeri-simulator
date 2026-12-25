import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.otobaron.app",
  appName: "Oto Baron",
  webDir: "dist",
  android: {
    allowMixedContent: false,
  },
  backgroundColor: "#0f1420",
};

export default config;
