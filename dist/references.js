window.createReferenceExporter = function (t) {
  const get = id => document.getElementById('ref-' + id);
  const selected = new Set();
  let all = [], visible = [];

  function metadata(work) {
    const record = window.BAOXUAN_REFERENCES?.[work.doi] || {};
    const names = (work.authors || []).map(name => {
      const words = name.trim().split(/\s+/);
      const family = words.pop();
      return [words.join(' '), family];
    });
    const corrections = { 'Liang Hua Xu': ['Xu','Liang'], 'Yuehua Chen': ['Yue','Chen'], 'Haitao Zhang': ['Hao','Zhang'] };
    const confirmed = window.BAOXUAN_CONFIRMED_WORKS?.some(item => item.doi === work.doi);
    const authors = !confirmed && record.authors?.length ? record.authors.map(a => corrections[a.join(' ')] || a) : names;
    return { ...record, ...work, authors, venue: record.event ? [record.event, record.venue].filter(Boolean).join('. ') : work.journal || record.venue };
  }

  function format(work, index, style) {
    const w = metadata(work);
    const conference = w.type === 'conference-paper';
    const url = 'https://doi.org/' + w.doi;
    const names = w.authors.map(([given, family]) => [family, given].filter(Boolean).join(', '));
    const location = w.pages || w.articleNumber;
    if (style === 'ris') {
      const pages = (w.pages || '').split(/\s*[-–—]+\s*/);
      const tags = [['TY',conference ? 'CONF' : 'JOUR'], ['TI',w.title], ...names.map(name => ['AU',name]),
        ['PY',w.year], [conference ? 'T2' : 'JO',w.venue], ['VL',w.volume], ['IS',w.issue],
        ['SP',pages[0] || w.articleNumber], ['EP',pages[1]], ['DO',w.doi], ['UR',url]];
      return tags.filter(([,v]) => v).map(([k,v]) => k + '  - ' + v).concat('ER  -').join('\r\n');
    }
    if (style === 'bib') {
      const fields = { title: '{' + w.title + '}', author: names.join(' and '), year: w.year,
        [conference ? 'booktitle' : 'journal']: w.venue, volume: w.volume, number: w.issue,
        pages: w.pages?.replace(/(\d)[–—-](\d)/g,'$1--$2') || w.articleNumber, doi: w.doi, url };
      const lines = Object.entries(fields).filter(([,v]) => v).map(([k,v]) => '  ' + k + ' = {' + String(v).replace(/[&%#_$]/g, c => '\\' + c) + '}');
      return '@' + (conference ? 'inproceedings' : 'article') + '{' + w.doi + ',\n' + lines.join(',\n') + '\n}';
    }
    const authorList = w.authors.map(a => a.filter(Boolean).join(' ')).join(', ');
    const volume = [w.volume, w.issue && '(' + w.issue + ')'].filter(Boolean).join('');
    const venue = [w.venue, style === 'numbered' && w.year, volume, location].filter(Boolean).join(', ');
    const lead = style === 'year' ? [authorList, '(' + w.year + ')'].filter(Boolean).join(' ') : '[' + (index+1) + '] ' + authorList;
    return [lead,w.title,venue].filter(Boolean).map(s => s.replace(/\.$/,'') + '.').concat(url).join(' ');
  }

  async function output(items, copy) {
    const style = get('format').value;
    const value = items.map((w,i) => format(w,i,style)).join('\r\n\r\n');
    if (copy) {
      try { await navigator.clipboard.writeText(value); }
      catch {
        const dialog = get('manual'), field = dialog.querySelector('textarea');
        field.value = value; dialog.showModal(); field.focus(); field.select();
        get('status').textContent = t('请手动复制已选文本','Copy the selected text manually');
        return;
      }
    } else {
      const ext = ['bib','ris'].includes(style) ? style : 'txt';
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([value + '\r\n'], {type:'text/plain;charset=utf-8'}));
      link.download = 'references-' + items.length + '.' + ext;
      link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    }
    get('status').textContent = copy ? t('已复制','Copied') : t('已导出','Exported');
  }

  function sync() {
    get('count').textContent = t('已选 ' + selected.size + ' 篇', selected.size + ' selected');
    for (const id of ['copy','download','clear']) get(id).disabled = !selected.size;
    const count = visible.filter(w => selected.has(w.doi)).length;
    get('visible').checked = !!visible.length && count === visible.length;
    get('visible').disabled = !visible.length;
    get('visible').indeterminate = count > 0 && count < visible.length;
    document.querySelectorAll('input[data-ref-doi]').forEach(box => { box.checked = selected.has(box.dataset.refDoi); });
  }
  get('visible').onchange = e => {
    for (const w of visible) e.target.checked ? selected.add(w.doi) : selected.delete(w.doi);
    sync();
  };
  get('clear').onclick = () => { selected.clear(); sync(); };
  for (const id of ['copy','download']) get(id).onclick = () => output(all.filter(w => selected.has(w.doi)), id === 'copy');
  return {
    update(items, results) {
      all = items; visible = results;
      for (const doi of selected) if (!all.some(w => w.doi === doi)) selected.delete(doi);
      sync();
    },
    row(work) {
      const bar = document.createElement('div'); bar.className = 'reference-row';
      const label = document.createElement('label'), box = document.createElement('input');
      box.type = 'checkbox'; box.dataset.refDoi = work.doi; box.checked = selected.has(work.doi);
      box.setAttribute('aria-label', t('选择 ', 'Select ') + work.title);
      box.onchange = () => { box.checked ? selected.add(work.doi) : selected.delete(work.doi); sync(); };
      label.append(box, t(' 选择',' Select')); bar.append(label);
      for (const copy of [true,false]) {
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = copy ? t('复制引用','Copy citation') : t('下载引用','Download citation');
        button.onclick = () => output([work],copy); bar.append(button);
      }
      return bar;
    }
  };
};
