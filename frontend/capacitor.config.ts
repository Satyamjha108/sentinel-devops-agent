import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "io.github.satyamjha108.sentinel",
  appName: "Sentinel DevOps Agent",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
