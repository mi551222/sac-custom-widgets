/**
 * Segmented Button — Builder Panel (design-time only)
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders a custom Builder tab in the SAC Story Builder when the widget is
 * selected. Provides:
 *   • A label/key table editor for the segments property (replaces the
 *     comma-separated string input with proper Add / Remove rows)
 *   • A labelled dropdown for the default selected segment (replaces the
 *     opaque integer index field)
 *
 * Communication contract (SAC Custom Widget API):
 *   • SAC calls property setters (set segments, set selectedIndex) to push
 *     current values into this component.
 *   • This component dispatches CustomEvent('propertiesChanged', { detail:
 *     { properties: { ... } } }) to push changes back to SAC.
 *   • The _isEditing flag prevents SAC's setter callbacks from triggering a
 *     full re-render while the user is actively typing in a field.
 * ─────────────────────────────────────────────────────────────────────────────
 */
(function () {
  'use strict';

  const TAG = 'custom-segmented-button-builder';

  // ─── Helpers ───────────────────────────────────────────────────────────────

  function parseSegments(str) {
    if (!str) return [];
    return String(str).split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(s => {
        const p = s.indexOf('|');
        return p >= 0
          ? { label: s.slice(0, p), key: s.slice(p + 1) }
          : { label: s, key: '' };
      });
  }

  function serialize(segs) {
    return segs
      .filter(s => s.label.trim())
      .map(s => (s.key.trim() && s.key !== s.label) ? `${s.label}|${s.key}` : s.label)
      .join(',');
  }

  // ─── Styles ────────────────────────────────────────────────────────────────

  const STYLES = `
    :host {
      display: block;
      font-family: "72", "72full", Arial, Helvetica, sans-serif;
      font-size: 13px;
      color: #32363a;
      padding: 12px;
      box-sizing: border-box;
    }

    h3 {
      font-size: 11px;
      font-weight: 600;
      color: #6a6d70;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin: 0 0 8px 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 6px;
    }

    th {
      font-size: 11px;
      font-weight: 600;
      color: #6a6d70;
      text-align: left;
      padding: 4px 4px 6px 0;
      border-bottom: 1px solid #e5e5e5;
    }

    td { padding: 3px 4px 3px 0; vertical-align: middle; }

    input[type="text"] {
      width: 100%;
      padding: 4px 6px;
      border: 1px solid #d9d9d9;
      border-radius: 3px;
      font-size: 12px;
      font-family: inherit;
      color: #32363a;
      box-sizing: border-box;
      outline: none;
      transition: border-color 0.1s;
    }
    input[type="text"]:focus { border-color: #0070f2; }

    .btn-del {
      background: none;
      border: 1px solid transparent;
      color: #9f0000;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
      padding: 1px 5px;
      border-radius: 3px;
    }
    .btn-del:hover { background: #fce8e0; border-color: #e8a09d; }

    .btn-add {
      width: 100%;
      padding: 6px 0;
      margin-bottom: 16px;
      border: 1px dashed #0070f2;
      background: none;
      color: #0070f2;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
      font-family: inherit;
      transition: background 0.1s;
    }
    .btn-add:hover { background: #e8f3ff; }

    hr {
      border: none;
      border-top: 1px solid #e5e5e5;
      margin: 12px 0;
    }

    select {
      width: 100%;
      padding: 5px 6px;
      border: 1px solid #d9d9d9;
      border-radius: 3px;
      font-size: 12px;
      font-family: inherit;
      color: #32363a;
      background: white;
      outline: none;
      transition: border-color 0.1s;
    }
    select:focus { border-color: #0070f2; }

    .hint {
      font-size: 11px;
      color: #8c8c8c;
      margin: 4px 0 0 0;
    }

    .empty-hint {
      font-size: 12px;
      color: #8c8c8c;
      font-style: italic;
      padding: 6px 0;
    }
  `;

  // ─── Web Component ─────────────────────────────────────────────────────────

  class SegmentedButtonBuilder extends HTMLElement {
    constructor() {
      super();

      this._segments = [];
      this._selectedIndex = 0;
      this._isEditing = false;
      this._select = null;

      this._root = this.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = STYLES;
      this._root.appendChild(style);

      this._wrap = document.createElement('div');
      this._root.appendChild(this._wrap);
    }

    connectedCallback() {
      this._render();
    }

    // ── SAC property setters ───────────────────────────────────────────────

    set segments(val) {
      if (this._isEditing) return;
      this._segments = parseSegments(typeof val === 'string' ? val : '');
      if (this._selectedIndex >= this._segments.length) {
        this._selectedIndex = Math.max(0, this._segments.length - 1);
      }
      this._render();
    }
    get segments() { return serialize(this._segments); }

    set selectedIndex(val) {
      if (this._isEditing) return;
      const n = parseInt(val, 10);
      this._selectedIndex = isNaN(n) ? 0 : n;
      this._syncDropdown();
    }
    get selectedIndex() { return this._selectedIndex; }

    // ── Rendering ─────────────────────────────────────────────────────────

    _render() {
      this._wrap.innerHTML = '';
      this._select = null;

      const h1 = document.createElement('h3');
      h1.textContent = 'Segments';
      this._wrap.appendChild(h1);

      if (this._segments.length > 0) {
        const table = document.createElement('table');
        const thead = document.createElement('thead');
        thead.innerHTML = '<tr><th>Label</th><th>Key</th><th></th></tr>';
        table.appendChild(thead);
        const tbody = document.createElement('tbody');
        this._segments.forEach((seg, i) => tbody.appendChild(this._buildRow(seg, i)));
        table.appendChild(tbody);
        this._wrap.appendChild(table);
      } else {
        const empty = document.createElement('p');
        empty.className = 'empty-hint';
        empty.textContent = 'No segments yet. Add one below.';
        this._wrap.appendChild(empty);
      }

      const addBtn = document.createElement('button');
      addBtn.className = 'btn-add';
      addBtn.type = 'button';
      addBtn.textContent = '+ Add segment';
      addBtn.addEventListener('click', () => {
        this._segments.push({ label: '', key: '' });
        this._fireAll();
        this._render();
        const labels = this._root.querySelectorAll('[data-role="label"]');
        if (labels.length) labels[labels.length - 1].focus();
      });
      this._wrap.appendChild(addBtn);

      this._wrap.appendChild(document.createElement('hr'));

      const h2 = document.createElement('h3');
      h2.textContent = 'Default Selection';
      this._wrap.appendChild(h2);

      this._select = document.createElement('select');
      this._syncDropdown();
      this._select.addEventListener('change', () => {
        this._selectedIndex = parseInt(this._select.value, 10);
        this._fire('selectedIndex', this._selectedIndex);
      });
      this._wrap.appendChild(this._select);

      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = 'Segment highlighted as active when the story opens.';
      this._wrap.appendChild(hint);
    }

    _buildRow(seg, i) {
      const tr = document.createElement('tr');

      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.value = seg.label;
      labelInput.placeholder = 'Label';
      labelInput.setAttribute('data-role', 'label');
      labelInput.addEventListener('input', e => {
        this._segments[i].label = e.target.value;
        this._fireSegments();
        this._syncDropdown();
      });
      const tdL = document.createElement('td'); tdL.appendChild(labelInput);

      const keyInput = document.createElement('input');
      keyInput.type = 'text';
      keyInput.value = seg.key;
      keyInput.placeholder = '(same as label)';
      keyInput.addEventListener('input', e => {
        this._segments[i].key = e.target.value;
        this._fireSegments();
      });
      const tdK = document.createElement('td'); tdK.appendChild(keyInput);

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-del';
      delBtn.type = 'button';
      delBtn.textContent = '\u00d7';
      delBtn.title = 'Remove segment';
      delBtn.addEventListener('click', () => {
        this._segments.splice(i, 1);
        if (this._selectedIndex >= this._segments.length) {
          this._selectedIndex = Math.max(0, this._segments.length - 1);
        }
        this._fireAll();
        this._render();
      });
      const tdD = document.createElement('td'); tdD.appendChild(delBtn);

      tr.append(tdL, tdK, tdD);
      return tr;
    }

    _syncDropdown() {
      const sel = this._select || this._root.querySelector('select');
      if (!sel) return;
      const current = String(this._selectedIndex);
      sel.innerHTML = '';
      if (!this._segments.length) {
        const opt = document.createElement('option');
        opt.value = ''; opt.textContent = '(no segments defined)';
        sel.appendChild(opt); sel.disabled = true;
        return;
      }
      sel.disabled = false;
      this._segments.forEach((seg, i) => {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = seg.label || `Segment ${i + 1}`;
        opt.selected = (String(i) === current);
        sel.appendChild(opt);
      });
    }

    // ── Dispatch helpers ───────────────────────────────────────────────────

    _fire(name, value) {
      this.dispatchEvent(new CustomEvent('propertiesChanged', {
        detail: { properties: { [name]: value } }
      }));
    }

    _fireAll() {
      this.dispatchEvent(new CustomEvent('propertiesChanged', {
        detail: {
          properties: {
            segments: serialize(this._segments),
            selectedIndex: this._selectedIndex
          }
        }
      }));
    }

    _fireSegments() {
      this._isEditing = true;
      this._fire('segments', serialize(this._segments));
      requestAnimationFrame(() => { this._isEditing = false; });
    }
  }

  if (!customElements.get(TAG)) {
    customElements.define(TAG, SegmentedButtonBuilder);
  }
})();
