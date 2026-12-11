import {
  copyFile,
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const artifactsDirectory = join(repositoryRoot, "artifacts");
const consumerTemplateDirectory = join(
  repositoryRoot,
  "fixtures",
  "package-consumer",
);
const npmCacheDirectory = join(
  tmpdir(),
  "weekly-time-scheduler-package-verification-cache",
);

const expectedPackageFiles = [
  "README.md",
  "dist/WeeklyTimeScheduler.d.ts",
  "dist/index.d.ts",
  "dist/index.js",
  "dist/style.css",
  "dist/types.d.ts",
  "LICENSE",
  "style.css.d.ts",
  "docs/styling.md",
  "package.json",
].sort();

function npmCommand(
  args,
  { captureOutput = false, cwd = repositoryRoot } = {},
) {
  const npmExecutable = process.env.npm_execpath;

  if (!npmExecutable) {
    throw new Error("Run package verification through `npm run verify:package`.");
  }

  const result = spawnSync(process.execPath, [npmExecutable, ...args], {
    cwd,
    encoding: captureOutput ? "utf8" : undefined,
    env: {
      ...process.env,
      npm_config_cache: npmCacheDirectory,
    },
    stdio: captureOutput ? ["ignore", "pipe", "pipe"] : "inherit",
  });

  if (result.error) {
    throw result.error;
  }

  if (captureOutput && result.stderr) {
    process.stderr.write(result.stderr);
  }

  if (result.status !== 0) {
    throw new Error(`npm ${args.join(" ")} failed with exit code ${result.status}.`);
  }

  return captureOutput ? result.stdout : "";
}

function inspectPackResult(output) {
  const results = JSON.parse(output);

  if (!Array.isArray(results) || results.length !== 1) {
    throw new Error("Expected npm pack to produce exactly one artifact.");
  }

  const [artifact] = results;
  const actualFiles = artifact.files.map(({ path }) => path).sort();

  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedPackageFiles)) {
    throw new Error(
      [
        "Packed files do not match the public package contract.",
        `Expected: ${expectedPackageFiles.join(", ")}`,
        `Actual: ${actualFiles.join(", ")}`,
      ].join("\n"),
    );
  }

  const emptyFile = artifact.files.find(({ size }) => size === 0);

  if (emptyFile) {
    throw new Error(`Packed file is empty: ${emptyFile.path}`);
  }

  return artifact;
}

async function prepareConsumerFixture(
  artifact,
  artifactPath,
  consumerDirectory,
) {
  await cp(consumerTemplateDirectory, consumerDirectory, {
    recursive: true,
    filter(source) {
      const relativePath = relative(consumerTemplateDirectory, source);
      const topLevelDirectory = relativePath.split(sep)[0];

      return topLevelDirectory !== "dist" && topLevelDirectory !== "node_modules";
    },
  });

  const vendorDirectory = join(consumerDirectory, "vendor");
  await mkdir(vendorDirectory);
  await copyFile(artifactPath, join(vendorDirectory, artifact.filename));

  const packageJsonPath = join(consumerDirectory, "package.json");
  const packageJson = JSON.parse(await readFile(packageJsonPath, "utf8"));
  packageJson.dependencies[artifact.name] = `file:vendor/${artifact.filename}`;
  await writeFile(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);

  npmCommand(
    [
      "install",
      "--package-lock-only",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--workspaces=false",
    ],
    { cwd: consumerDirectory },
  );
  npmCommand(
    [
      "ci",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--workspaces=false",
    ],
    { cwd: consumerDirectory },
  );
}

async function verifyInstalledArtifact(artifact, consumerDirectory) {
  const installedPackageDirectory = join(
    consumerDirectory,
    "node_modules",
    artifact.name,
  );
  const installedPackageStats = await lstat(installedPackageDirectory);

  if (installedPackageStats.isSymbolicLink()) {
    throw new Error("The consumer installed a source link instead of the tarball.");
  }

  const installedPackage = JSON.parse(
    await readFile(join(installedPackageDirectory, "package.json"), "utf8"),
  );

  if (installedPackage.version !== artifact.version) {
    throw new Error(
      `Expected installed version ${artifact.version}, received ${installedPackage.version}.`,
    );
  }
}

await mkdir(artifactsDirectory, { recursive: true });
await mkdir(npmCacheDirectory, { recursive: true });

npmCommand(["test"]);
npmCommand(["run", "test:browser"]);

const artifact = inspectPackResult(
  npmCommand(
    ["pack", "--pack-destination", artifactsDirectory, "--json"],
    { captureOutput: true },
  ),
);
const artifactPath = join(artifactsDirectory, artifact.filename);

await lstat(artifactPath);

const temporaryDirectory = await mkdtemp(
  join(tmpdir(), "weekly-time-scheduler-consumer-"),
);
const consumerDirectory = join(temporaryDirectory, "package-consumer");

try {
  await prepareConsumerFixture(artifact, artifactPath, consumerDirectory);
  await verifyInstalledArtifact(artifact, consumerDirectory);
  npmCommand(["run", "test:styles", "--", join(
    consumerDirectory, "node_modules", artifact.name, "dist", "style.css",
  )]);
  npmCommand(["run", "check"], { cwd: consumerDirectory });
} finally {
  await rm(temporaryDirectory, { force: true, recursive: true });
}

console.log(
  `Verified ${artifact.filename}: ${artifact.entryCount} packaged files, ` +
    `${artifact.size} bytes.`,
);
