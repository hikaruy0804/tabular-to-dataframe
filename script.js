const SAMPLE = `name\tage\tscore
Alice\t24\t88.5
Bob\t31\t92
Charlie\t29\t76`;

const state = {
  inputText: SAMPLE,
  delimiterMode: 'auto',
  hasHeader: true,
  columns: [],
  rows: []
};

const elements = {
  inputText: document.getElementById('inputText'),
  delimiterMode: document.getElementById('delimiterMode'),
  hasHeader: document.getElementById('hasHeader'),
  delimiterLabel: document.getElementById('delimiterLabel'),
  previewTable: document.getElementById('previewTable'),
  pythonOutput: document.getElementById('pythonOutput'),
  csvOutput: document.getElementById('csvOutput'),
  sampleButton: document.getElementById('sampleButton'),
  addRowButton: document.getElementById('addRowButton'),
  addColumnButton: document.getElementById('addColumnButton'),
  copyPythonButton: document.getElementById('copyPythonButton'),
  copyCsvButton: document.getElementById('copyCsvButton'),
  copyBadge: document.getElementById('copyBadge')
};

function splitRow(line, delimiter) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      result.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  result.push(current);
  return result.map((value) => value.trim());
}

function detectDelimiter(text) {
  const firstLines = text.split(/\r?\n/).filter(Boolean).slice(0, 5);
  const candidates = ['\t', ',', ';', '|'];
  let best = '\t';
  let bestScore = -1;

  candidates.forEach((delimiter) => {
    const counts = firstLines.map((line) => splitRow(line, delimiter).length);
    const meaningful = counts.filter((count) => count > 1);
    if (!meaningful.length) return;

    const average = meaningful.reduce((a, b) => a + b, 0) / meaningful.length;
    const variance = meaningful.reduce((sum, count) => sum + Math.abs(count - average), 0);
    const score = average * 10 - variance;

    if (score > bestScore) {
      bestScore = score;
      best = delimiter;
    }
  });

  return best;
}

function parseText(text, delimiter, hasHeader) {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { columns: [], rows: [] };
  }

  const lines = normalized.split('\n').filter((line) => line.trim().length > 0);
  const rawRows = lines.map((line) => splitRow(line, delimiter));
  const maxColumns = Math.max(...rawRows.map((row) => row.length), 0);
  const paddedRows = rawRows.map((row) => {
    const copy = [...row];
    while (copy.length < maxColumns) copy.push('');
    return copy;
  });

  let columns = [];
  let bodyRows = paddedRows;

  if (hasHeader && paddedRows.length > 0) {
    columns = paddedRows[0].map((value, index) => value || `column_${index + 1}`);
    bodyRows = paddedRows.slice(1);
  } else {
    columns = Array.from({ length: maxColumns }, (_, index) => `column_${index + 1}`);
  }

  return { columns, rows: bodyRows };
}

function escapePythonString(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function inferValue(value) {
  const trimmed = String(value).trim();
  if (trimmed === '') return 'None';
  if (/^(true|false)$/i.test(trimmed)) return trimmed.toLowerCase() === 'true' ? 'True' : 'False';
  if (/^-?\d+$/.test(trimmed)) return trimmed;
  if (/^-?\d*\.\d+$/.test(trimmed)) return trimmed;
  return `"${escapePythonString(trimmed)}"`;
}

function dataframeCode(columns, rows) {
  if (!columns.length) {
    return 'df = pd.DataFrame({})';
  }

  const columnLines = columns.map((column, columnIndex) => {
    const values = rows.map((row) => inferValue(row[columnIndex] ?? '')).join(', ');
    return `    "${escapePythonString(column)}": [${values}]`;
  });

  return `df = pd.DataFrame({\n${columnLines.join(',\n')}\n})`;
}

function csvText(columns, rows) {
  if (!columns.length) return '';

  const escape = (value) => {
    const stringValue = String(value ?? '');
    if (/[",\n]/.test(stringValue)) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  return [columns, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

function showCopyBadge(message) {
  elements.copyBadge.textContent = message;
  elements.copyBadge.classList.remove('hidden');
  window.clearTimeout(showCopyBadge.timer);
  showCopyBadge.timer = window.setTimeout(() => {
    elements.copyBadge.classList.add('hidden');
    elements.copyBadge.textContent = '';
  }, 1800);
}

function legacyCopyText(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  textarea.style.left = '-1000px';
  document.body.appendChild(textarea);

  const selection = document.getSelection();
  const originalRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (error) {
    console.error(error);
    copied = false;
  }

  document.body.removeChild(textarea);

  if (selection) {
    selection.removeAllRanges();
    if (originalRange) selection.addRange(originalRange);
  }

  return copied;
}

async function copyText(text, successMessage) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showCopyBadge(successMessage);
      return;
    }

    if (legacyCopyText(text)) {
      showCopyBadge(successMessage);
      return;
    }

    showCopyBadge('コピー失敗');
  } catch (error) {
    console.error(error);
    if (legacyCopyText(text)) {
      showCopyBadge(successMessage);
      return;
    }
    showCopyBadge('コピー失敗');
  }
}

function effectiveDelimiter() {
  return state.delimiterMode === 'auto' ? detectDelimiter(state.inputText) : state.delimiterMode;
}

function refreshFromInput() {
  const parsed = parseText(state.inputText, effectiveDelimiter(), state.hasHeader);
  state.columns = parsed.columns;
  state.rows = parsed.rows;
}

function addRow() {
  const width = state.columns.length || 1;
  state.rows.push(Array.from({ length: width }, () => ''));
  if (state.columns.length === 0) {
    state.columns = ['column_1'];
  }
  render();
}

function addColumn() {
  const newName = `column_${state.columns.length + 1}`;
  state.columns.push(newName);
  state.rows = state.rows.map((row) => [...row, '']);
  render();
}

function deleteRow(rowIndex) {
  state.rows.splice(rowIndex, 1);
  render();
}

function deleteColumn(columnIndex) {
  state.columns.splice(columnIndex, 1);
  state.rows = state.rows.map((row) => row.filter((_, index) => index !== columnIndex));
  render();
}

function renderTable() {
  const table = elements.previewTable;
  table.innerHTML = '';

  const columns = state.columns;
  const rows = state.rows;

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');

  const numTh = document.createElement('th');
  numTh.textContent = '#';
  numTh.className = 'number-cell';
  headRow.appendChild(numTh);

  columns.forEach((column, columnIndex) => {
    const th = document.createElement('th');

    const wrapper = document.createElement('div');
    wrapper.style.display = 'grid';
    wrapper.style.gridTemplateColumns = '1fr auto';
    wrapper.style.gap = '8px';

    const input = document.createElement('input');
    input.value = column;
    input.setAttribute('aria-label', `column-${columnIndex}`);
    input.addEventListener('input', (event) => {
      state.columns[columnIndex] = event.target.value;
      renderOutputs();
    });

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'danger-button';
    button.textContent = '削除';
    button.addEventListener('click', () => deleteColumn(columnIndex));

    wrapper.appendChild(input);
    wrapper.appendChild(button);
    th.appendChild(wrapper);
    headRow.appendChild(th);
  });

  const actionTh = document.createElement('th');
  actionTh.textContent = '操作';
  actionTh.className = 'actions-cell';
  headRow.appendChild(actionTh);
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');

  if (!rows.length || !columns.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = Math.max(columns.length + 2, 3);
    td.className = 'empty-cell';
    td.textContent = 'ここにプレビューが表示されます';
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    rows.forEach((row, rowIndex) => {
      const tr = document.createElement('tr');

      const numTd = document.createElement('td');
      numTd.className = 'number-cell';
      numTd.textContent = String(rowIndex + 1);
      tr.appendChild(numTd);

      columns.forEach((_, columnIndex) => {
        const td = document.createElement('td');
        const input = document.createElement('input');
        input.value = row[columnIndex] ?? '';
        input.addEventListener('input', (event) => {
          state.rows[rowIndex][columnIndex] = event.target.value;
          renderOutputs();
        });
        td.appendChild(input);
        tr.appendChild(td);
      });

      const actionTd = document.createElement('td');
      actionTd.className = 'actions-cell';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'danger-button';
      button.textContent = '削除';
      button.addEventListener('click', () => deleteRow(rowIndex));
      actionTd.appendChild(button);
      tr.appendChild(actionTd);

      tbody.appendChild(tr);
    });
  }

  table.appendChild(tbody);
}

function renderOutputs() {
  elements.pythonOutput.textContent = dataframeCode(state.columns, state.rows);
  elements.csvOutput.textContent = csvText(state.columns, state.rows);
}

function render() {
  const delimiter = effectiveDelimiter();
  elements.delimiterLabel.textContent = delimiter === '\t' ? 'タブ' : delimiter;
  renderTable();
  renderOutputs();
}

function parseAndRender() {
  refreshFromInput();
  render();
}

function resetSample() {
  state.inputText = SAMPLE;
  state.delimiterMode = 'auto';
  state.hasHeader = true;

  elements.inputText.value = state.inputText;
  elements.delimiterMode.value = state.delimiterMode;
  elements.hasHeader.checked = state.hasHeader;

  parseAndRender();
}

function bindEvents() {
  elements.inputText.addEventListener('input', (event) => {
    state.inputText = event.target.value;
    parseAndRender();
  });

  elements.delimiterMode.addEventListener('change', (event) => {
    state.delimiterMode = event.target.value;
    parseAndRender();
  });

  elements.hasHeader.addEventListener('change', (event) => {
    state.hasHeader = event.target.checked;
    parseAndRender();
  });

  elements.sampleButton.addEventListener('click', resetSample);
  elements.addRowButton.addEventListener('click', addRow);
  elements.addColumnButton.addEventListener('click', addColumn);
  elements.copyPythonButton.addEventListener('click', () => {
    copyText(elements.pythonOutput.textContent, 'Pythonコードをコピーしました');
  });
  elements.copyCsvButton.addEventListener('click', () => {
    copyText(elements.csvOutput.textContent, 'CSVをコピーしました');
  });
}

function init() {
  elements.inputText.value = state.inputText;
  elements.delimiterMode.value = state.delimiterMode;
  elements.hasHeader.checked = state.hasHeader;
  bindEvents();
  parseAndRender();
}

init();
