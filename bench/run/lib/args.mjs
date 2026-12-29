/** A command's flags, each with a value or without: `--kit 0.10.0 --only L2,S3 --self-test`. */
export function flagsOf(argv, known) {
  const flags = {};
  for (let at = 0; at < argv.length; at++) {
    const name = argv[at].replace(/^--/, '');
    if (!argv[at].startsWith('--') || !(name in known))
      throw new Error(
        `unknown argument ${argv[at]}; the flags are ${Object.keys(known)
          .map((flag) => `--${flag}`)
          .join(', ')}`,
      );
    if (known[name] === 'switch') flags[name] = true;
    else {
      at += 1;
      if (argv[at] === undefined) throw new Error(`--${name} takes a value`);
      flags[name] = argv[at];
    }
  }
  return flags;
}

/** A flag's value as a list: `a,b` is two. */
export const listOf = (value) =>
  value
    ? String(value)
        .split(',')
        .map((each) => each.trim())
        .filter(Boolean)
    : [];
