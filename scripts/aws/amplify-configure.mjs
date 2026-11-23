// Point an Amplify Hosting app at the infrastructure the CDK stack created.
//
// Run once after (a) `npx cdk deploy` and (b) creating the Amplify app in the
// console by connecting the GitHub repository. Idempotent; run again after
// any `cdk deploy` that changes outputs.
//
//   node scripts/aws/amplify-configure.mjs --app-id d1abc2def3ghij [--branch main] [--region us-east-1]
//        [--service-lock adult_spine|adult_ortho] [--dry-run]
//
// What it sets on the app:
//   - the SSR compute role (gives server code AWS credentials; no keys in env)
//   - the environment variables (bucket, worker, model ids, Practice Hub URL)
//   - the branch framework and stage
//
// The environment variables are merged, not replaced. `aws amplify update-app
// --environment-variables` overwrites the app's whole map, so the script reads
// what the app has first: the stack's values win for the keys the stack
// defines, and every other key already on the app is kept. That matters most
// for NEXT_PUBLIC_SERVICE_LOCK, which the stack cannot define (one stack serves
// both adult sites) and which pins a site to its service (lib/siteLock.js).
//
//   --service-lock  sets NEXT_PUBLIC_SERVICE_LOCK on the app. Needed the first
//                   time an app is configured; afterwards the value is kept.
//   --dry-run       reads everything, prints the merged variable names (never
//                   the values) and the service lock check, and changes nothing.
//
// The script refuses to write, and exits with status 2, when the result would
// leave the site with no service lock: none on the app after the merge and
// none on the branch. A site built that way serves the unlocked combined form.
// A setting the stack no longer defines stays on the app until it is removed
// in the Amplify console.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LOCK = 'NEXT_PUBLIC_SERVICE_LOCK';
// What --service-lock accepts: the two sites this stack serves.
const LOCK_CHOICES = ['adult_spine', 'adult_ortho'];
// What the app treats as a lock (lib/service.js); any other value is no lock.
const SERVICE_KEYS = ['adult_spine', 'adult_ortho', 'peds_spine', 'peds_ortho'];
const USAGE =
  'Usage: node scripts/aws/amplify-configure.mjs --app-id <amplify app id> [--branch main] [--region us-east-1]\n' +
  '         [--service-lock adult_spine|adult_ortho] [--dry-run]\n' +
  '  --service-lock  set NEXT_PUBLIC_SERVICE_LOCK on the app (otherwise the value already there is kept)\n' +
  '  --dry-run       print the merged variable names and the service lock check; change nothing';

const arg = (name, d) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? d : process.argv[i + 1];
};
const appId = arg('app-id');
const branch = arg('branch', 'main');
const region = arg('region', 'us-east-1');
const stack = arg('stack', 'SpineIntakeStack');
const serviceLock = arg('service-lock');
const dryRun = process.argv.includes('--dry-run');
if (!appId) {
  console.error(USAGE);
  process.exit(1);
}
if (process.argv.includes('--service-lock') && !LOCK_CHOICES.includes(serviceLock)) {
  console.error(`--service-lock must be one of: ${LOCK_CHOICES.join(', ')}\n${USAGE}`);
  process.exit(1);
}

const aws = (args) => execFileSync('aws', [...args, '--region', region, '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

const outputs = Object.fromEntries(
  JSON.parse(aws(['cloudformation', 'describe-stacks', '--stack-name', stack])).Stacks[0].Outputs.map((o) => [o.OutputKey, o.OutputValue]),
);
const stackEnv = JSON.parse(outputs.AmplifyEnvironment);
const role = outputs.ComputeRoleArn;

// What the app and the branch have now. Both are read before anything is
// written, so a wrong app id or branch name stops the script with no change.
const app = JSON.parse(aws(['amplify', 'get-app', '--app-id', appId])).app;
const currentEnv = app.environmentVariables || {};
const branchEnv = JSON.parse(aws(['amplify', 'get-branch', '--app-id', appId, '--branch-name', branch])).branch.environmentVariables || {};

const env = { ...currentEnv, ...stackEnv, ...(serviceLock ? { [LOCK]: serviceLock } : {}) };

const isLock = (v) => SERVICE_KEYS.includes(v);
const source = (k) => {
  if (k === LOCK && serviceLock) return k in currentEnv && currentEnv[k] !== serviceLock ? 'from --service-lock (changes the value on the app)' : 'from --service-lock';
  if (!(k in stackEnv)) return 'kept (on the app, not in the stack output)';
  if (!(k in currentEnv)) return 'from the stack (new)';
  return currentEnv[k] === stackEnv[k] ? 'from the stack (unchanged)' : 'from the stack (changes the value on the app)';
};
const names = Object.keys(env).sort();
const width = Math.max(...names.map((k) => k.length));

console.log(`Stack ${stack}: bucket ${outputs.SubmissionsBucket}, worker ${outputs.WorkerFunctionName}`);
console.log(`App ${appId} (${app.name}), branch ${branch}: ${names.length} environment variables after the merge`);
for (const k of names) console.log(`  ${k.padEnd(width)}  ${source(k)}`);

// A branch-level value overrides the app-level one in that branch's builds.
const lockOnApp = isLock(env[LOCK]);
const lockOnBranch = isLock(branchEnv[LOCK]);
if (!lockOnApp && !lockOnBranch) {
  const bad = [env[LOCK] && 'the app', branchEnv[LOCK] && `branch ${branch}`].filter(Boolean);
  console.error(
    `\nWARNING: app ${appId}, branch ${branch} would have no ${LOCK}.\n` +
      (bad.length
        ? `  The value on ${bad.join(' and ')} is not a service the form knows, so it locks nothing.\n`
        : `  It is not set on the app, not set on the branch, and the stack output does not define it.\n`) +
      '  A site built without it serves the unlocked combined form (every service).\n' +
      `  Nothing was changed. Run again with --service-lock ${LOCK_CHOICES.join(' or --service-lock ')}\n` +
      '  (adult_spine for intake.aaronweymd.com, adult_ortho for ortho.aaronweymd.com).',
  );
  process.exit(2);
}
if (branchEnv[LOCK] && !lockOnBranch) {
  // Set on the branch but not to a service: the branch value still overrides the app's.
  console.error(
    `\nWARNING: branch ${branch} sets ${LOCK} to a value the form does not know. A branch value overrides\n` +
      '  the app value, so this branch would build unlocked. Nothing was changed. Fix or remove the branch value\n' +
      '  in the Amplify console (Hosting > Environment variables), then run again.',
  );
  process.exit(2);
}
console.log(
  lockOnBranch
    ? `Service lock: ${branchEnv[LOCK]}, set on branch ${branch}${lockOnApp && env[LOCK] !== branchEnv[LOCK] ? ` (it overrides the app value, ${env[LOCK]})` : ''}`
    : `Service lock: ${env[LOCK]}, set on the app (${serviceLock ? 'from --service-lock' : 'kept'})`,
);

if (dryRun) {
  console.log('Dry run: nothing was changed.');
  process.exit(0);
}

console.log(`Attaching compute role ${role} and ${names.length} environment variables to app ${appId}`);

// As a JSON file, not the CLI's k=v shorthand: values such as the sender name
// ("Dr. Aaron Wey's office <...>") carry characters the shorthand cannot.
const envFile = path.join(os.tmpdir(), `amplify-env-${appId}.json`);
fs.writeFileSync(envFile, JSON.stringify(env));
try {
  aws(['amplify', 'update-app', '--app-id', appId, '--platform', 'WEB_COMPUTE', '--compute-role-arn', role, '--environment-variables', `file://${envFile}`]);
} finally {
  fs.rmSync(envFile, { force: true });
}
aws(['amplify', 'update-branch', '--app-id', appId, '--branch-name', branch, '--framework', 'Next.js - SSR', '--stage', 'PRODUCTION']);

console.log(`Done. Default domain: https://${branch.replace(/\//g, '-')}.${app.defaultDomain}`);
console.log('Next: add that origin to cdk.json "allowedOrigins" and run `npx cdk deploy` again so the bucket accepts uploads from it; then start a build (push to the branch or "Redeploy this version" in the console).');
