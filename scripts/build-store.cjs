/**
 * Google Play paketi (imzalı .aab). Çalıştırma: npm run build:store
 * İmza anahtarı yoksa önce: powershell -ExecutionPolicy Bypass -File scripts/store-key.ps1
 */
const { execFileSync, execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const android = path.join(root, "android");
const props = process.env.OTO_KEYSTORE_PROPS || path.join(android, "keystore.properties");
if (!fs.existsSync(props)) {
  console.error("✗ İmza anahtarı yok. Önce scripts/store-key.ps1 dosyasını çalıştır.");
  process.exit(1);
}
const jdk =
  process.env.JAVA_HOME ||
  fs.readdirSync(path.join(root, ".tooling")).filter((d) => d.startsWith("jdk-")).map((d) => path.join(root, ".tooling", d))[0];
const env = { ...process.env, JAVA_HOME: jdk, VITE_STORE_BUILD: "1" };
const run = (cmd) => execSync(cmd, { cwd: root, env, stdio: "inherit" });

run("npm run build");
run("npx cap sync android");
execFileSync(
  path.join(jdk, "bin", process.platform === "win32" ? "java.exe" : "java"),
  ["-classpath", path.join("gradle", "wrapper", "gradle-wrapper.jar"), "org.gradle.wrapper.GradleWrapperMain", "bundleRelease", "-q", "--parallel", "--build-cache"],
  { cwd: android, env, stdio: "inherit" }
);
const out = path.join(root, "yayin", "oto-baron.aab");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(path.join(android, "app", "build", "outputs", "bundle", "release", "app-release.aab"), out);
console.log(`✓ ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
