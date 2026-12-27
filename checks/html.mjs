// html-validate on the site's own pages (hub and reading). Artifacts are exempt; a missing page fails.
import { readFileSync } from 'node:fs';
import { HtmlValidate } from 'html-validate';
import { selected } from './pages.mjs';
import { fileFor } from './serve.mjs';

const validator = new HtmlValidate(JSON.parse(readFileSync(new URL('.htmlvalidate.json', import.meta.url))));
let failures = 0;
for (const { path, kind } of selected()) {
  if (kind === 'artifact') continue;
  const { results } = await validator.validateFile(fileFor(path));
  const messages = results.flatMap((result) => result.messages);
  console.log(`${messages.length ? 'FAIL' : 'ok  '} ${path}`);
  for (const { line, column, ruleId, message } of messages) console.log(`     ${line}:${column} ${ruleId}: ${message}`);
  failures += messages.length;
}
console.log(failures ? `html: ${failures} problem(s)` : 'html: all pass');
process.exitCode = failures ? 1 : 0;
