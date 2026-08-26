/**
 * Segmented Button — SAC Custom Widget
 * ─────────────────────────────────────────────────────────────────────────────
 * A configurable segmented button group that replaces multiple individual SAC
 * button widgets with a single, scriptable widget.
 *
 * Properties   segments (string), selectedIndex (integer), cssClass (string)
 * Events       onSelect  — fired on user click; NOT fired by setSelected()
 * Methods      setSelected(indexOrKey), getSelectedIndex(), getSelectedValue()
 *
 * ── CSS Custom Properties (theming) ──────────────────────────────────────────
 * Apply a CSS class to the widget and override any of these variables:
 *
 *   --seg-border-color       Border colour & selected bg  (default: #0070f2)
 *   --seg-selected-bg        Selected fill                (default: #0070f2)
 *   --seg-selected-color     Selected text                (default: #ffffff)
 *   --seg-unselected-bg      Unselected fill              (default: #ffffff)
 *   --seg-unselected-color   Unselected text              (default: #0070f2)
 *   --seg-hover-bg           Hover fill (unselected)      (default: #e8f3ff)
 *   --seg-border-radius      Corner radius                (default: 16px)
 *   --seg-border-width       Border thickness             (default: 1.5px)
 *   --seg-font-size          Font size                    (default: 13px)
 *   --seg-font-family        Font family                  (default: SAP 72)
 *   --seg-font-weight        Font weight                  (default: normal)
 *   --seg-padding            Button padding               (default: 4px 14px)
 *   --seg-gap                Gap between buttons          (default: 6px)
 * ─────────────────────────────────────────────────────────────────────────────
 */
(function () {
  'use strict';

  const TAG = 'custom-segmented-button';

  // ─── Styles ───────────────────────────────────────────────────────────────
  const STYLES = `
    :host {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      width: 100%;
      height: 100%;
      box-sizing: border-box;

      --seg-border-color:     #0070f2;
      --seg-selected-bg:      #0070f2;
      --seg-selected-color:   #ffffff;
      --seg-unselected-bg:    #ffffff;
      --seg-unselected-color: #0070f2;
      --seg-hover-bg:         #e8f3ff;
      --seg-border-radius:    16px;
      --seg-border-width:     1.5px;
      --seg-font-size:        13px;
      --seg-font-family:      "72", "72full", Arial, Helvetica, sans-serif;
      --seg-font-weight:      normal;
      --seg-padding:          4px 14px;
      --seg-gap:              6px;
    }

    .container {
      display: flex;
      flex-wrap: wrap;
      gap: var(--seg-gap);
      align-items: center;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: var(--seg-padding);
      border: var(--seg-border-width) solid var(--seg-border-color);
      border-radius: var(--seg-border-radius);
      background: var(--seg-unselected-bg);
      color: var(--seg-unselected-color);
      font-size: var(--seg-font-size);
      font-family: var(--seg-font-family);
      font-weight: var(--seg-font-weight);
      line-height: 1.4;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.15s ease, color 0.15s ease;
      box-sizing: border-box;
      outline: none;
      user-select: none;
      -webkit-user-select: none;
    }

    .btn:hover:not(.selected) {
      background: var(--seg-hover-bg);
    }

    .btn.selected {
      background: var(--seg-selected-bg);
      color: var(--seg-selected-color);
      border-color: var(--seg-selected-bg);
    }

    .btn:focus-visible {
      box-shadow: 0 0 0 2px var(--seg-border-color);
    }
  `;

  // ─── Segment parser ────────────────────────────────────────────────────────
  /**
   * Normalises a segment entry into { label, key }.
   *
   * Supported formats:
   *   "R2Q"          ->  { label: "R2Q",  key: "R2Q"  }   plain string
   *   "CQ+1|CQ1"     ->  { label: "CQ+1", key: "CQ1"  }   Label|Key format
   *   { label, key } ->  passed through (legacy object format)
   */
  function parseSeg(seg) {
    if (seg !== null && typeof seg === 'object') {
      return { label: seg.label || seg.key || '', key: seg.key || seg.label || '' };
    }
    const str = String(seg);
    const pipe = str.indexOf('|');
    if (pipe >= 0) {
      return { label: str.slice(0, pipe), key: str.slice(pipe + 1) };
    }
    return { label: str, key: str };
  }

  // ─── Web Component ─────────────────────────────────────────────────────────
  class SegmentedButton extends HTMLElement {
    constructor() {
      super();

      // Internal state
      this._segmentsRaw = '';   // original comma-separated string from SAC
      this._segments = [];      // parsed array used for rendering
      this._selectedIndex = 0;
      this._cssClass = '';
      this._connected = false;  // anti-flicker guard: true after connectedCallback

      // Shadow DOM
      this._root = this.attachShadow({ mode: 'open' });

      const style = document.createElement('style');
      style.textContent = STYLES;
      this._root.appendChild(style);

      this._container = document.createElement('div');
      this._container.className = 'container';
      this._root.appendChild(this._container);
    }

    connectedCallback() {
      // SAC lifecycle: connectedCallback runs AFTER the first
      // onCustomWidgetAfterUpdate, so this is the safe point to render.
      this._connected = true;
      this._render();
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    _render() {
      this._container.innerHTML = '';

      this._segments.forEach((seg, i) => {
        const { label } = parseSeg(seg);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn' + (i === this._selectedIndex ? ' selected' : '');
        btn.textContent = label;
        btn.addEventListener('click', () => this._onUserClick(i));
        this._container.appendChild(btn);
      });
    }

    /** Called only on direct user interaction — fires onSelect. */
    _onUserClick(index) {
      if (index === this._selectedIndex) return; // No-op if already selected
      this._selectedIndex = index;
      this._render();
      this.dispatchEvent(new CustomEvent('onSelect', { bubbles: true, composed: true }));
    }

    // ─── Properties (set by SAC builder / script engine) ──────────────────────

    /**
     * Comma-separated string of segment labels, e.g. "R4Q,R2Q,CQ+1,F2Q,F4Q".
     * Supports Label|Key format per item, e.g. "CQ+1|CQ1".
     *
     * SAC may set selectedIndex before segments during story load — handled
     * gracefully: the stored index is clamped once segments arrive.
     */
    set segments(val) {
      this._segmentsRaw = typeof val === 'string' ? val : '';
      this._segments = this._segmentsRaw
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      // Clamp selectedIndex in case it was set before segments arrived
      if (this._selectedIndex >= this._segments.length) {
        this._selectedIndex = Math.max(0, this._segments.length - 1);
      }
      // No _render() here — SAC calls onCustomWidgetAfterUpdate after all
      // setters have run, which is the correct place to render.
    }
    get segments() { return this._segmentsRaw; }

    /**
     * Zero-based index of the selected segment.
     * Stored unconditionally so that it survives being set before segments.
     */
    set selectedIndex(val) {
      const n = parseInt(val, 10);
      if (!isNaN(n) && n >= 0) {
        this._selectedIndex = n;
        // No _render() here — onCustomWidgetAfterUpdate handles it.
      }
    }
    get selectedIndex() { return this._selectedIndex; }

    /**
     * CSS class name(s) applied to the host element (light DOM).
     * Because SAC custom widget styles cascade from the story into the host
     * element, CSS custom properties defined on a host class penetrate the
     * shadow boundary and theme the widget's internal buttons.
     */
    set cssClass(val) {
      if (this._cssClass) {
        this.classList.remove(...this._cssClass.split(/\s+/).filter(Boolean));
      }
      this._cssClass = (val || '').trim();
      if (this._cssClass) {
        this.classList.add(...this._cssClass.split(/\s+/).filter(Boolean));
      }
    }
    get cssClass() { return this._cssClass; }

    // ─── SAC Script API ─────────────────────────────────────────────────────

    /**
     * Programmatically activate a segment.
     * Does NOT fire the onSelect event.
     * setSelected() renders directly because SAC does not call lifecycle
     * hooks after method calls (only after property setter calls).
     */
    setSelected(indexOrKey) {
      let idx = -1;
      const asNum = Number(indexOrKey);

      if (Number.isFinite(asNum) && Number.isInteger(asNum)) {
        if (asNum >= 0 && asNum < this._segments.length) {
          idx = asNum;
        }
      } else {
        const str = String(indexOrKey);
        idx = this._segments.findIndex(seg => {
          const p = parseSeg(seg);
          return p.key === str || p.label === str;
        });
      }

      if (idx >= 0 && idx !== this._selectedIndex) {
        this._selectedIndex = idx;
        this._render();
      }
    }

    /** Returns the zero-based index of the currently selected segment. */
    getSelectedIndex() {
      return this._selectedIndex;
    }

    /** Returns the key of the currently selected segment (falls back to label). */
    getSelectedValue() {
      const seg = this._segments[this._selectedIndex];
      if (seg === undefined) return '';
      return parseSeg(seg).key;
    }

    // ─── SAC Lifecycle Hooks ───────────────────────────────────────────────────
    //
    // SAC calls these in this order on FIRST render:
    //   constructor -> onCustomWidgetBeforeUpdate -> setters
    //   -> onCustomWidgetAfterUpdate -> connectedCallback
    //
    // On SUBSEQUENT property updates:
    //   onCustomWidgetBeforeUpdate -> setters -> onCustomWidgetAfterUpdate
    //
    // !! Never dispatch propertiesChanged from any lifecycle hook --
    //    it causes an infinite update loop.

    /** Called BEFORE SAC applies property changes. Merge values; do NOT render. */
    onCustomWidgetBeforeUpdate(changedProperties) {
      this._pendingProps = Object.assign(this._pendingProps || {}, changedProperties);
    }

    /**
     * Called AFTER all setters have run for this update cycle.
     * The _connected guard prevents a double-render on first load:
     * connectedCallback fires after this on the first cycle and renders
     * once the DOM is truly ready.
     */
    onCustomWidgetAfterUpdate(changedProperties) {
      if (this._connected) this._render();
    }

    /** Called when the widget canvas area is resized by the story author. */
    onCustomWidgetResize(width, height) {
      if (this._connected) this._render();
    }

    /** Called when the widget is removed or the story closes. Release resources here. */
    onCustomWidgetDestroy() {
      // No external resources to release for this widget.
    }
  }

  // Guard against duplicate registration (e.g. hot-reload scenarios)
  if (!customElements.get(TAG)) {
    customElements.define(TAG, SegmentedButton);
  }
})();
