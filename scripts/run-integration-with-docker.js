import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const composeArgs = [
  "compose",
  "-p",
  "focus-forge-integration",
  "-f",
  "docker-compose.integration.yml"
];
const integrationEnv = readIntegrationEnvironment();
const user =
  integrationEnv.TEST_POSTGRES_USER ?? process.env.TEST_POSTGRES_USER ?? "focus_forge_test";
const password =
  integrationEnv.TEST_POSTGRES_PASSWORD ?? process.env.TEST_POSTGRES_PASSWORD ?? "focus_forge_test";
const database =
  integrationEnv.TEST_POSTGRES_DB ?? process.env.TEST_POSTGRES_DB ?? "focus_forge_test";
const port = integrationEnv.TEST_POSTGRES_PORT ?? process.env.TEST_POSTGRES_PORT ?? "5433";
const databaseUrl = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@127.0.0.1:${port}/${encodeURIComponent(database)}`;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.error) {
    console.error(`[integration] Unable to run ${command}: ${result.error.message}`);
    process.exitCode = 1;
    return false;
  }
  if (result.status !== 0) process.exitCode = result.status ?? 1;
  return result.status === 0;
}

function readIntegrationEnvironment() {
  if (!existsSync(".env.integration")) return {};

  return Object.fromEntries(
    readFileSync(".env.integration", "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separator = line.indexOf("=");
        return separator === -1 ? [] : [line.slice(0, separator), line.slice(separator + 1)];
      })
      .filter(([key]) => key)
  );
}

const dockerEnvironment = { ...process.env, ...integrationEnv };
const dockerStarted = run(
  "docker",
  [...composeArgs, "up", "--detach", "--wait", "postgres-integration"],
  {
    env: dockerEnvironment
  }
);

if (dockerStarted) {
  run("npm", ["run", "test:integration"], {
    env: { ...dockerEnvironment, TEST_DATABASE_URL: databaseUrl }
  });

  run("docker", [...composeArgs, "down", "--remove-orphans"], {
    env: dockerEnvironment
  });
} else {
  console.error(
    "[integration] Docker integration environment was not started. Start Docker Desktop or set TEST_DATABASE_URL and run npm run test:integration."
  );
}
