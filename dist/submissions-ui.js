(function () {
  const data = window.BAOXUAN_SUBMISSIONS;
  if (!data || !document.getElementById('submission-journals')) return;
  let language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const t = (zh, en) => language === 'zh' ? zh : en;
  const copy = (item, key) => item[key + (language === 'zh' ? 'Zh' : 'En')];
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const link = (url, text, cls = '') => { const n = el('a', cls, text); n.href = url; n.target = '_blank'; n.rel = 'noopener noreferrer'; return n; };
  const dateKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const journals = window.BAOXUAN_JOURNALS || {};
  const quartiles = window.BAOXUAN_QUARTILES || {};
  const topicControl = document.getElementById('submission-topic');
  const rankControl = document.getElementById('submission-quartile');
  const pastControl = document.getElementById('submission-show-past');
  const chineseIndexControl = document.getElementById('submission-cn-index');
  const issueRankControl = document.getElementById('submission-issue-rank');
  function issueRanks(item) {
    const journal = journals[item.journal] || {}, ranks = quartiles[item.journal] || {};
    return { cas: item.cas ?? ranks.cas, xinrui: Number(item.xinrui ?? journal.xinrui), casSource: item.casSource || ranks.casSource || journal.source, xinruiSource: item.xinruiSource || 'https://kjc.cdmc.edu.cn/module/download/downfile.jsp?classid=0&filename=77490d1d77c14c02936e1737479be025.xlsx' };
  }
  function issueState(item) {
    if (item.trackingOnly && !item.deadline) return { cls: 'pending', label: t('重点跟踪 · 状态待复核', 'Watchlist · status unconfirmed') };
    if (item.closed || (item.deadline && item.deadline < dateKey())) return { cls: 'closed', label: t('已截止', 'Closed'), closed: true };
    if (item.openDate && item.openDate > dateKey()) return { cls: 'pending', label: t('尚未开放', 'Not yet open') };
    if (!item.deadline) return { cls: 'pending', label: t('截止日待核验', 'Deadline unverified') };
    if (item.sourceStatus === 'cached') return { cls: 'pending', label: t('最近有效征稿记录', 'Last valid call') };
    return { cls: 'open', label: t('征稿中', 'Open for submission') };
  }
  function matches(item, rank) {
    return (topicControl.value === 'all' || item.topics.includes(topicControl.value)) && (rankControl.value === 'all' || String(rank) === rankControl.value);
  }
  function detail(label, text) { const p = el('p'); p.append(el('strong', '', label), document.createTextNode(text)); return p; }
  function render() {
    const journalGrid = document.getElementById('submission-journals');
    const issueGrid = document.getElementById('submission-issues');
    const selected = data.journals.filter(item => matches(item, quartiles[item.name]?.jcr));
    journalGrid.replaceChildren(...selected.map(item => {
      const journal = journals[item.name] || {}, rank = quartiles[item.name]?.jcr;
      const card = el('article', 'submission-journal');
      const header = el('div', 'submission-journal-head');
      if (journal.cover) { const cover = link(journal.homepage, '', 'submission-cover'); const img = el('img'); img.src = journal.cover; img.alt = `${item.name} cover`; img.loading = 'lazy'; cover.append(img); header.append(cover); }
      const heading = el('div'); heading.append(el('span', 'submission-priority', copy(item, 'priority')), el('h4'));
      heading.lastChild.append(link(journal.homepage, `${item.name} ↗`));
      const metrics = el('div', 'submission-metrics');
      metrics.append(link(item.name === 'Ships and Offshore Structures' ? item.scopeUrl : (quartiles[item.name]?.jcrSource || journal.source), `JCR 2025 · Q${rank}`));
      if (journal.impactFactor != null) metrics.append(link(journal.source, `IF ${journal.impactFactor}`));
      heading.append(metrics); header.append(heading); card.append(header);
      card.append(el('p', 'submission-scope', copy(item, 'scope')), detail(t('适合的研究：', 'Research fit: '), copy(item, 'fit')));
      const more = el('details', 'submission-analysis'); more.append(el('summary', '', t('投稿前的重点与范围依据', 'What to strengthen before submission')));
      more.append(el('p', '', copy(item, 'advice')), link(item.scopeUrl, t('出版社范围说明 ↗', 'Publisher aims & scope ↗'))); card.append(more);
      const actions = el('div', 'submission-actions'); actions.append(link(journal.homepage, t('期刊主页 ↗', 'Journal website ↗')));
      if (journal.homepage.includes('sciencedirect.com')) actions.append(link(`${journal.homepage}/about/call-for-papers`, t('官网特刊目录 ↗', 'Official special issues ↗')));
      else actions.append(link(item.scopeUrl, t('范围与投稿说明 ↗', 'Scope & journal information ↗')));
      card.append(actions); return card;
    }));
    const selectedChinese = (data.chineseJournals || []).filter(item => (topicControl.value === 'all' || item.topics.includes(topicControl.value)) && (chineseIndexControl.value === 'all' || item.indexing.some(index => index.code === chineseIndexControl.value)));
    const chineseGrid = document.getElementById('submission-chinese-journals');
    chineseGrid.replaceChildren(...selectedChinese.map(item => {
      const card = el('article', 'submission-journal');
      const header = el('div', 'submission-journal-head');
      if (item.cover) { const cover = link(item.homepage, '', 'submission-cover'); const img = el('img'); img.src = item.cover; img.alt = `${item.name} cover`; img.loading = 'lazy'; cover.append(img); header.append(cover); }
      const heading = el('div'); heading.append(el('span', 'submission-priority', copy(item, 'priority')), el('h4'));
      heading.lastChild.append(link(item.homepage, `${language === 'en' ? item.nameEn : item.name} ↗`));
      const metrics = el('div', 'submission-metrics');
      item.indexing.forEach(index => metrics.append(link(index.source, copy(index, 'label'))));
      heading.append(metrics); header.append(heading); card.append(header);
      card.append(el('p', 'submission-scope', copy(item, 'scope')), detail(t('适合的研究：', 'Research fit: '), copy(item, 'fit')));
      const more = el('details', 'submission-analysis'); more.append(el('summary', '', t('投稿前的重点与范围依据', 'What to strengthen before submission')));
      more.append(el('p', '', copy(item, 'advice')), link(item.scopeUrl, t('期刊范围与投稿说明 ↗', 'Scope & author guidance ↗'))); card.append(more);
      card.append(el('p', 'submission-check', t(`资料核验：${item.checkedDate}`, `Information checked: ${item.checkedDate}`)));
      const actions = el('div', 'submission-actions'); actions.append(link(item.homepage, t('期刊主页 ↗', 'Journal website ↗')));
      if (item.scopeUrl !== item.homepage) actions.append(link(item.scopeUrl, t('范围与投稿说明 ↗', 'Scope & author guidance ↗')));
      card.append(actions);
      return card;
    }));
    if (!selectedChinese.length) chineseGrid.append(el('p', 'submission-empty', t('该筛选下暂无推荐中文期刊。', 'No Chinese journals match these filters.')));
    const selectedIssues = data.issues.filter(item => {
      const ranks = issueRanks(item), rule = issueRankControl.value;
      const qualifies = rule === 'cas' ? ranks.cas === 1 : rule === 'xinrui' ? ranks.xinrui === 1 : ranks.cas === 1 || ranks.xinrui === 1;
      return qualifies && (topicControl.value === 'all' || item.topics.includes(topicControl.value)) && (pastControl.checked || !issueState(item).closed);
    }).sort((a,b) => String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')));
    issueGrid.replaceChildren(...selectedIssues.map(item => {
      const card = el('article', 'submission-issue'); const state = issueState(item);
      const top = el('div', 'submission-issue-top'); top.append(el('span', 'submission-priority', item.journal), el('span', `submission-state is-${state.cls}`, state.label));
      const heading = el('h4'); heading.append(link(item.url, `${item.title} ↗`));
      const ranks = issueRanks(item), badges = el('div', 'submission-metrics');
      if (ranks.cas && ranks.casSource) badges.append(link(ranks.casSource, t(`中科院 ${ranks.cas} 区 · ${item.casYear || 2025}`, `CAS ${ranks.cas} · ${item.casYear || 2025}`), 'submission-rank-primary'));
      if (ranks.xinrui && ranks.xinruiSource) badges.append(link(ranks.xinruiSource, t(`新锐 ${ranks.xinrui} 区 · ${item.xinruiYear || 2026}`, `XinRui ${ranks.xinrui} · ${item.xinruiYear || 2026}`), 'submission-rank-primary'));
      if (item.jcr) badges.append(link(item.rankSource, `JCR Q${item.jcr} · ${item.category}`));
      if (item.indexing) badges.append(el('span', '', item.indexing));
      const deadline = el('p', 'submission-deadline', t(`全文截止：${item.deadline || '待公布'}`, `Manuscript deadline: ${item.deadline || 'TBA'}`));
      card.append(top, heading, badges, deadline, el('p', 'submission-scope', copy(item, 'scope')), detail(t('与你的研究契合点：', 'Fit with your work: '), copy(item, 'fit')));
      if (item.statusNoteZh && (!item.deadline || item.deadline === item.historicalDeadline)) card.append(el('p', 'submission-check', copy(item, 'statusNote')));
      if (item.adviceZh) {
        const analysis = el('details', 'submission-analysis'); analysis.append(el('summary', '', t('选题与投稿重点', 'Manuscript strategy')), el('p', '', copy(item, 'advice'))); card.append(analysis);
      }
      if (item.editors) card.append(el('p', 'submission-editors', t(`客座编辑：${item.editors}`, `Guest editors: ${item.editors}`)));
      const checkText = item.checkedDate
        ? t(`最近依据核验：${item.checkedDate} · ${item.sourceStatus === 'cached' ? '详情页暂不可读取，保留已核依据' : '征稿依据已核验'}`, `Evidence checked: ${item.checkedDate} · ${item.sourceStatus === 'cached' ? 'Detail page unavailable; evidence retained' : 'Call evidence checked'}`)
        : t('已发现官网入口 · 当前征稿状态待核验', 'Official link found · Current call status unverified');
      card.append(el('p', 'submission-check', checkText));
      const actions = el('div', 'submission-actions'); actions.append(link(item.url, t('查看征稿与投稿入口', 'Official call & submission')), link(item.journalUrl, t('期刊主页', 'Journal website')));
      if (item.evidenceUrl && item.evidenceUrl !== item.url) actions.append(link(item.evidenceUrl, t('日期与范围依据', 'Date and scope evidence')));
      card.append(actions); return card;
    }));
    if (!selected.length) journalGrid.append(el('p', 'submission-empty', t('该筛选下暂无推荐期刊。', 'No journals match these filters.')));
    if (!selectedIssues.length) issueGrid.append(el('p', 'submission-empty', t('该筛选下暂无符合中科院／新锐一区口径的未截止记录，可查看上述期刊的官网征稿目录。', 'No unexpired tracked calls meet this CAS/XinRui first-tier filter; check the official journal call directories above.')));
    document.getElementById('submission-count').textContent = t(`${selected.length} 本国际期刊 · ${selectedChinese.length} 本中文期刊 · ${selectedIssues.length} 个特刊`, `${selected.length} international · ${selectedChinese.length} Chinese journals · ${selectedIssues.length} calls`);
    const attempt = data.generatedAt ? new Date(data.generatedAt).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short' }) : data.curatedDate;
    document.getElementById('submission-updated').textContent = t(`每日检查已追踪征稿 · 最近检查 ${attempt}`, `Tracked calls checked daily · Last check ${attempt}`);
  }
  [topicControl, rankControl, pastControl, chineseIndexControl, issueRankControl].forEach(control => control.addEventListener('change', render));
  document.addEventListener('site:language', event => { language = event.detail.language; render(); });
  render();
})();
