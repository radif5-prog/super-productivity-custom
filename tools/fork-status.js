#!/usr/bin/env node
/**
 * Одна команда на вопрос «что у нас своего и где мы разойдёмся с Иоганном».
 *
 * Зачем это отдельный скрипт, а не раздел в FORK_MAP.md: документ надо
 * открыть, а при слиянии открывают git. Здесь же цифры считаются из истории,
 * поэтому врأة не требуют доверия — их можно перепроверить любой веткой.
 *
 *   npm run fork:status
 *   npm run fork:status -- --base v20.2.0
 */
const { execFileSync } = require('child_process');
const path = require('path');

const repoRoot = path.join(__dirname, '..');
const git = (...args) =>
  execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\n')
    .filter(Boolean);

const argBase = () => {
  const i = process.argv.indexOf('--base');
  return i === -1 ? null : process.argv[i + 1];
};

/** Latest reachable version tag, e.g. v20.2.0 — the release we measure against. */
const latestTag = () => {
  const tags = git('tag', '--list', 'v[0-9]*', '--sort=-v:refname');
  if (!tags.length) throw new Error('No version tags found');
  return tags[0];
};

const upstreamRef = () => {
  for (const ref of ['upstream/master', 'origin/master', 'master']) {
    try {
      git('rev-parse', '--verify', '--quiet', ref);
      return ref;
    } catch {
      /* try the next one */
    }
  }
  return null;
};

const count = (args) => git(...args).length;

const main = () => {
  const base = argBase() || latestTag();
  const forkPoint = git('merge-base', 'HEAD', 'upstream/master').at(-1);
  const upstream = upstreamRef();

  const mine = git('diff', '--name-only', 'v20.0.0', 'HEAD', '--', 'src/');
  const his = git('diff', '--name-only', 'v20.0.0', base, '--', 'src/');
  const inter = mine.filter((f) => his.includes(f));

  // 12 of the 72 intersect but already match the release: nothing of ours is
  // left there, so they cannot conflict. Counting them as risk overstated the
  // field by a fifth and hid the real number.
  const clean = inter.filter(
    (f) => git('diff', '--numstat', base, 'HEAD', '--', f).length === 0,
  );
  const dirty = inter.filter((f) => !clean.includes(f));

  const ownCommits = git('log', 'v20.0.0..HEAD', '--no-merges', '--format=%s').filter(
    (s) => !/\(#\d+\)/.test(s),
  );

  console.log(`Ветка            ${git('rev-parse', '--abbrev-ref', 'HEAD')[0]}`);
  console.log(`База сравнения   ${base}`);
  if (upstream) console.log(`Точка ветвления  ${forkPoint.slice(0, 10)} (${upstream})`);
  console.log(`Своих коммитов   ${ownCommits.length}`);
  console.log(`Своих файлов     ${mine.length} в src/`);
  console.log(`Он изменил       ${his.length} в ${base}`);
  console.log(
    `Пересечение      ${inter.length} (из них уже его версии: ${clean.length})`,
  );
  console.log(`РЕАЛЬНЫЙ КОНФЛИКТ ${dirty.length} файлов`);
  console.log('');
  if (dirty.length) {
    console.log('Файлы, где наши строки поверх его:');
    for (const f of dirty) {
      const stat = git('diff', '--numstat', base, 'HEAD', '--', f)[0] || '';
      const [add, del] = stat.split('\t');
      console.log(`  +${add} -${del}  ${f}`);
    }
  }
  console.log('');
  console.log('Перед слиянием проверь те же файлы на его стороне:');
  console.log(`  git diff --name-only v20.0.0 ${base} -- <путь>`);
  console.log('Шаблон + .ts расходятся молча (шаблон не даёт конфликта, но ждёт');
  console.log('директивы, которую .ts больше не импортирует) — сверяй пары событийно.');
};

main();
