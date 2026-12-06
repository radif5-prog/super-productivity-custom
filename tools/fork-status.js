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
    // Two numbers per file, because one misleads. "Наше" is what this fork
    // changed since the shared base; "его" is what the release changed. The
    // difference between the two trees alone cannot tell them apart: a file
    // reading +189 -325 against the release may be 325 of our own deletions
    // with three of his lines on top — which is most of this fork's header.
    // Risk is high only where BOTH sides moved a lot.
    const stat = (from, to, f) => {
      const line = git('diff', '--numstat', from, to, '--', f)[0] || '';
      const [add, del] = line.split('\t');
      return [Number(add) || 0, Number(del) || 0];
    };
    const rows = dirty.map((f) => {
      const [mineAdd, mineDel] = stat('v20.0.0', 'HEAD', f);
      const [hisAdd, hisDel] = stat('v20.0.0', base, f);
      return {
        f,
        mineAdd,
        mineDel,
        hisAdd,
        hisDel,
        both: mineAdd + mineDel && hisAdd + hisDel,
      };
    });
    rows.sort(
      (a, b) => b.both - a.both || b.mineAdd + b.mineDel - (a.mineAdd + a.mineDel),
    );

    console.log('  наше (v20.0.0..HEAD)   его (v20.0.0..' + base + ')   файл');
    for (const r of rows) {
      const tag = r.both ? 'ОБА ' : '    ';
      console.log(
        `  ${tag}+${r.mineAdd} -${r.mineDel}`.padEnd(24) +
          `+${r.hisAdd} -${r.hisDel}`.padEnd(20) +
          r.f,
      );
    }
    const bothMoved = rows.filter((r) => r.both).length;
    console.log('');
    console.log(
      `${bothMoved} файлов двигали ОБА (строка начинается с ОБА) — там и риск.`,
    );
    console.log('В остальных двигалась одна сторона: либо весь код наш, и он');
    console.log('добавил пару строк сверху, либо наоборот — решение мелкое.');
  }
  console.log('');
  console.log('Перед слиянием проверь те же файлы на его стороне:');
  console.log(`  git diff --name-only v20.0.0 ${base} -- <путь>`);
  console.log('Шаблон + .ts расходятся молча (шаблон не даёт конфликта, но ждёт');
  console.log('директивы, которую .ts больше не импортирует) — сверяй пары событийно.');
};

main();
