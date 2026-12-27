// ESLint and Stylelint over the hub repo's own code. Config files live at the repo root.
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import stylelint from 'stylelint';
import { HUB } from './serve.mjs';

const eslint = new ESLint({ cwd: HUB, errorOnUnmatchedPattern: false });
const results = await eslint.lintFiles(['js/**/*.js', 'checks/**/*.mjs', 'eslint.config.js']);
const js = (await eslint.loadFormatter('stylish')).format(results);
const jsFailed = results.some((result) => result.errorCount + result.warningCount > 0);

const css = await stylelint.lint({
  cwd: HUB,
  files: 'css/**/*.css',
  configBasedir: fileURLToPath(new URL('.', import.meta.url)),
  allowEmptyInput: true,
  formatter: 'string',
});

if (js) console.log(js);
if (css.report) console.log(css.report);
const failed = jsFailed || css.errored;
console.log(failed ? 'lint: failed' : 'lint: all pass');
process.exitCode = failed ? 1 : 0;
