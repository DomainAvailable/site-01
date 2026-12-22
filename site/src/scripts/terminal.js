// Simulated agent terminal. Scene 1 types the intro; scene 2 works through the goal and
// stops on a blinking cursor. Content is built with textContent only (strict CSP, no HTML injection).

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STOP = Symbol('stop');
// Scene 1: time to read after each paragraph, and before scene 2 starts.
const READ_PAUSE = 7000;
const LAST_PAUSE = 10000;

// Scene 2. Each step: msg (typed), tool (name, args, spinner time, result lines), or pause.
// Result lines: plain strings, or [text, className] pairs.
const GOAL_STEPS = [
  { msg: "Goal set. I'll keep working until every server in servers.txt is confirmed. First, a look at the project folder.", hold: 5000 },
  { tool: 'List', args: '.', ms: 600, out: ['SysinternalsSuite\\  SentinelOneInstaller_windows_64bit.exe  SentinelOneInstaller_windows_32bit.exe  servers.txt'] },
  { tool: 'Read', args: 'servers.txt', ms: 500, out: ['100 lines · APP-SQL01, APP-SQL02, APP-WEB01 … WEB-PRD24'] },
  { tool: 'PowerShell', args: '$AdminCred.UserName', ms: 500, out: ['CORP\\svc-deploy'] },
  { msg: 'Plan: check that each server responds, find where the agent is missing or stopped, install or start it, then verify all 100.' },
  { tool: 'PowerShell', args: 'Test-Connection -Count 1 (100 servers, parallel)', ms: 1600, out: ['98 reply', ['2 no reply: FS-ARCH02, APP-SQL07', 't-warn']] },
  { tool: 'PowerShell', args: 'Test-NetConnection FS-ARCH02, APP-SQL07 -Port 5985', ms: 1100, out: ['both reachable on WinRM · ICMP blocked by the host firewall'] },
  { tool: 'PowerShell', args: 'Invoke-Command -Credential $AdminCred { Get-Service SentinelAgent } (100 servers)', ms: 2200, out: ['58 running · 4 stopped · 33 not installed', ['5 failed: WinRM access denied', 't-warn']] },
  { msg: "Five servers refuse remote PowerShell. I'll use PsExec from the Sysinternals Suite for those." },
  { tool: 'Shell', args: 'PsExec64.exe @winrm-denied.txt -accepteula sc query SentinelAgent', ms: 1400, out: ['1 running · 4 not installed'] },
  { tool: 'PowerShell', args: 'Invoke-Command { Start-Service SentinelAgent } (4 servers)', ms: 1100, out: ['4 started'] },
  { tool: 'PowerShell', args: 'Copy-Item SentinelOneInstaller_windows_64bit.exe \\\\<server>\\C$\\Windows\\Temp (37 servers)', ms: 1800, out: ['37 copied'] },
  { tool: 'PowerShell', args: 'Invoke-Command { SentinelOneInstaller_windows_64bit.exe -t ******** -q } (33 servers)', ms: 2600, out: ['31 installed', ['2 failed: exit 1603, reboot pending (APP-WEB09, FS-PRD03)', 't-warn']] },
  { tool: 'Shell', args: 'PsExec64.exe @winrm-denied.txt -s C:\\Windows\\Temp\\SentinelOneInstaller_windows_64bit.exe -t ******** -q', ms: 2000, out: ['4 installed'] },
  { msg: 'Two servers have a reboot pending from earlier updates. Restarting them, then retrying the install.' },
  { tool: 'PowerShell', args: 'Restart-Computer APP-WEB09, FS-PRD03 -Wait -For WinRM', ms: 2200, out: ['2 restarted'] },
  { tool: 'PowerShell', args: 'Invoke-Command { SentinelOneInstaller_windows_64bit.exe -t ******** -q } (2 servers)', ms: 1500, out: ['2 installed'] },
  { msg: 'Verifying every server in the list.' },
  { tool: 'PowerShell', args: "Invoke-Command { Get-Service SentinelAgent; & 'C:\\Program Files\\SentinelOne\\*\\SentinelCtl.exe' status } (100 servers)", ms: 2400, out: ['100 of 100 running · agent connected to the management console'] },
  { tool: 'Write', args: 's1-report.csv', ms: 500, out: ['100 rows'] },
];

const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

for (const fig of document.querySelectorAll('[data-term]')) {
  const body = fig.querySelector('[data-term-body]');
  const statusBar = fig.querySelector('.term-status');
  const goalLabel = fig.querySelector('[data-term-goal]');
  const timeLabel = fig.querySelector('[data-term-time]');
  const sceneBtns = [...fig.querySelectorAll('[data-scene]')];
  const replay = fig.querySelector('[data-term-replay]');
  const intro = [...fig.querySelectorAll('[data-intro] p')].slice(0, 3).map((p) => p.textContent.trim().replace(/\s+/g, ' '));
  const goal = fig.dataset.goal;

  let gen = 0;
  let clock = null;
  let started = false;

  const scroll = () => { body.scrollTop = body.scrollHeight; };

  function setStatus(mode, text) {
    statusBar.classList.toggle('is-active', mode === 'active');
    statusBar.classList.toggle('is-done', mode === 'done');
    goalLabel.textContent = text;
  }

  function startClock(fast) {
    clearInterval(clock);
    let secs = 0;
    const show = () => {
      const m = String(Math.floor(secs / 60)).padStart(2, '0');
      const s = String(secs % 60).padStart(2, '0');
      timeLabel.textContent = `${m}:${s}`;
    };
    show();
    if (fast) return (secs = 1122), show();
    clock = setInterval(() => { secs += 9; show(); }, 300);
  }

  function setScene(i) {
    sceneBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  }

  async function play(scene) {
    const g = ++gen;
    const fast = reduce;
    const wait = (ms) => new Promise((r) => setTimeout(r, fast ? 0 : ms)).then(() => { if (g !== gen) throw STOP; });

    const add = (node, parent = body) => {
      if (!fast) node.classList.add('t-fade');
      parent.appendChild(node);
      scroll();
      return node;
    };

    async function type(node, text, cps = 60) {
      if (fast) { node.textContent += text; return; }
      const per = Math.max(1, Math.round(cps / 30));
      for (let i = 0; i < text.length; i += per) {
        node.textContent += text.slice(i, i + per);
        if (i % (per * 8) === 0) scroll();
        await wait(33);
      }
      scroll();
    }

    async function wipe() {
      if (!fast && body.childElementCount) {
        body.classList.add('is-wiping');
        await wait(450);
      }
      body.classList.remove('is-wiping');
      body.replaceChildren();
    }

    function welcome() {
      const w = el('div', 't-welcome');
      const head = el('div');
      head.append(el('b', '', '◇ agent'), document.createTextNode('  research preview'));
      w.append(head, el('span', 't-dim', ' '), el('span', 't-dim', 'An AI agent for your terminal.'), el('span', 't-dim', '/help for commands · /goal to set a goal'), el('span', 't-dim', ' '), el('span', 't-dim', 'cwd: C:\\ops\\s1-rollout'));
      add(w);
    }

    function tree() {
      const t = el('div', 't-tree');
      const rows = [
        ['C:\\ops\\s1-rollout', 't-acc'],
        ['├─ SysinternalsSuite\\'],
        ['├─ SentinelOneInstaller_windows_64bit.exe'],
        ['├─ SentinelOneInstaller_windows_32bit.exe'],
        ['└─ servers.txt            100 servers'],
        [' '],
        ['PS> $AdminCred = Get-Credential CORP\\svc-deploy', 't-acc'],
      ];
      for (const [text, cls] of rows) t.append(el('div', cls || '', text));
      add(t);
    }

    async function prompt(text, cursor) {
      const p = add(el('div', 't-prompt'));
      p.append(el('span', 't-caret', '›'));
      if (text) {
        const cmd = text.startsWith('/') ? el('span', 't-cmd') : null;
        const rest = el('span');
        if (cmd) {
          p.append(cmd, rest);
          const word = text.split(' ')[0];
          await type(cmd, word, 40);
          await type(rest, text.slice(word.length), 55);
        } else {
          p.append(rest);
          await type(rest, text, 55);
        }
      }
      if (cursor) p.append(el('span', 't-cursor'));
      return p;
    }

    async function spinner(ms) {
      if (fast) return;
      const sp = add(el('div', 't-spin'));
      const t0 = performance.now();
      let f = 0;
      while (performance.now() - t0 < ms) {
        sp.textContent = `${SPIN[f++ % SPIN.length]} working`;
        await wait(80);
      }
      sp.remove();
    }

    try {
      clearInterval(clock);
      setScene(scene);
      await wipe();

      if (scene === 0) {
        setStatus('', 'no goal set');
        timeLabel.textContent = '';
        welcome();
        await wait(900);
        for (let i = 0; i < intro.length; i++) {
          const t = add(el('p', 't-text'));
          await type(t, intro[i], 50);
          const last = i === intro.length - 1;
          await wait(last ? LAST_PAUSE : READ_PAUSE);
          if (i === 1) { tree(); await wait(READ_PAUSE); }
        }
        if (fast) return;
        return play(1);
      }

      // Scene 2.
      setStatus('', 'no goal set');
      timeLabel.textContent = '';
      add(el('div', 't-line t-dim', '◇ agent · C:\\ops\\s1-rollout'));
      await wait(700);
      const p = await prompt(`/goal ${goal}`);
      await wait(500);
      p.classList.add('t-dim');
      setStatus('active', 'goal active');
      startClock(fast);

      for (const step of GOAL_STEPS) {
        const block = add(el('div', 't-block'));
        if (step.msg) {
          const line = el('div', 't-line t-msg');
          line.append(el('span', 't-dot t-msgdot', '●'));
          const text = el('span');
          line.append(text);
          add(line, block);
          await type(text, step.msg, 110);
          await wait(step.hold ?? 500);
          continue;
        }
        const line = el('div', 't-line');
        line.append(el('span', 't-dot', '●'), el('span', 't-name', step.tool), el('span', 't-args', `(${step.args})`));
        add(line, block);
        await spinner(step.ms);
        for (const o of step.out) {
          const [text, cls] = Array.isArray(o) ? o : [o, ''];
          add(el('div', `t-line t-out ${cls}`, `└ ${text}`), block);
          await wait(160);
        }
        await wait(450);
      }

      clearInterval(clock);
      const done = add(el('div', 't-block'));
      const d1 = el('div', 't-line');
      d1.append(el('span', 't-done', '✓ Goal complete. '), el('span', 't-msg', 'The SentinelOne agent is installed and running on all 100 servers in servers.txt.'));
      add(d1, done);
      add(el('div', 't-line t-out', '37 installed · 4 started · 2 restarted · report saved to s1-report.csv'), done);
      setStatus('done', 'goal complete');
      await wait(600);
      await prompt('', true);
    } catch (e) {
      if (e !== STOP) throw e;
    }
  }

  sceneBtns.forEach((b, i) => b.addEventListener('click', () => { started = true; play(i); }));
  replay.addEventListener('click', () => { started = true; play(0); });

  if (reduce) {
    started = true;
    play(0);
  } else {
    // Show the welcome screen at once, start typing when the terminal is in view.
    setScene(0);
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !started) {
        started = true;
        io.disconnect();
        play(0);
      }
    }, { threshold: 0.45 });
    io.observe(fig);
  }
}
