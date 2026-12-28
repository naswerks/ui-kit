/**
 * The spec census: prints every component and directive an entry exports that no spec in the library names, and exits 1 when it
 * prints anything. The same rule is a law (`specCensus`) that `npm run check:pins` holds with a planted control.
 *
 *   node scripts/spec-census.mjs
 */
import { repositoryFiles, specCensus } from './pins/laws.mjs';

const found = specCensus(repositoryFiles());
for (const line of found) console.log(line);
process.exitCode = found.length > 0 ? 1 : 0;
