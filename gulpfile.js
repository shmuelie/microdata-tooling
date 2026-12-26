import gulp from 'gulp'
import fs from 'fs'
import fsa from 'fs/promises'
import path from 'path'
import { execFile } from 'child_process'
import { createRequire } from 'module'
import { promisify } from 'util'
import { minify as terserMinify } from 'terser'
import * as typedoc from 'typedoc'

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

/** @type {{version:string}} */
const pj = JSON.parse(fs.readFileSync("package.json", "utf8"));
const unpkgRoot = "https://unpkg.com/microdata-tooling@" + pj.version + "/dist/";

/** @returns {Promise<Record<string, string>>} */
async function getImportMappings() {
    /** @type {Record<string, string>} */
    const mappings = {};
    for (const srcFile of await fsa.readdir("src")) {
        if (srcFile.endsWith(".ts")) {
            const name = path.basename(srcFile, ".ts");
            mappings["./" + name + ".js"] = unpkgRoot + name + ".min.js";
        }
    }
    return mappings;
}

/**
 * @param {string} code
 * @param {Record<string, string>} mappings
 */
function rewriteLocalImports(code, mappings) {
    return code.replace(
        /((?:from|import)\s*)(['"])(\.\/[^'"]+\.js)\2/g,
        (match, prefix, quote, specifier) => {
            const mapped = mappings[specifier];
            return mapped ? `${prefix}${quote}${mapped}${quote}` : match;
        }
    );
}

/**
 * @param {string} binSpec
 * @param {string[]} args
 */
async function runNodeBin(binSpec, args) {
    const binPath = require.resolve(binSpec);
    try {
        const { stdout, stderr } = await execFileAsync(process.execPath, [binPath, ...args]);
        if (stdout) {
            process.stdout.write(stdout);
        }
        if (stderr) {
            process.stderr.write(stderr);
        }
    } catch (err) {
        if (err && typeof err === "object") {
            if ("stdout" in err && err.stdout) {
                process.stdout.write(String(err.stdout));
            }
            if ("stderr" in err && err.stderr) {
                process.stderr.write(String(err.stderr));
            }
        }
        throw err;
    }
}

gulp.task("docs", async function () {
    const app = await typedoc.Application.bootstrap({
        entryPoints: ["src/index.ts"],
        out: "docs",
        excludeExternals: true,
        excludePrivate: true,
        excludeInternal: true,
        cleanOutputDir: true
    });
    const project = await app.convert();
    if (!project) {
        throw new Error("TypeDoc failed to convert project.");
    }
    await app.generateOutputs(project);
});

gulp.task("ts-build", async function () {
    await runNodeBin("typescript/bin/tsc", ["-p", "tsconfig.json"]);
});

gulp.task("minify", async function () {
    const mappings = await getImportMappings();
    const files = (await fsa.readdir("dist"))
        .filter(file => file.endsWith(".js") && !file.endsWith(".min.js"));

    for (const file of files) {
        const filePath = path.join("dist", file);
        const mapPath = filePath + ".map";
        const minFile = file.replace(/\.js$/, ".min.js");
        const minPath = path.join("dist", minFile);
        const minMapPath = minPath + ".map";

        const source = await fsa.readFile(filePath, "utf8");
        const rewritten = rewriteLocalImports(source, mappings);

        /** @type {string | undefined} */
        let inputMap;
        try {
            inputMap = await fsa.readFile(mapPath, "utf8");
        } catch {
            inputMap = undefined;
        }

        const result = await terserMinify(
            { [file]: rewritten },
            {
                module: true,
                sourceMap: {
                    content: inputMap,
                    filename: minFile,
                    url: minFile + ".map"
                }
            }
        );

        if (result.code === undefined) {
            throw new Error(`Terser produced no output for ${file}`);
        }
        await fsa.writeFile(minPath, result.code, "utf8");
        if (typeof result.map === "string") {
            await fsa.writeFile(minMapPath, result.map, "utf8");
        }
    }
});

gulp.task("clean", async function () {
    await fsa.rm("dist", { recursive: true, force: true });
});

gulp.task("build", gulp.series(["clean", "ts-build", "minify"]));