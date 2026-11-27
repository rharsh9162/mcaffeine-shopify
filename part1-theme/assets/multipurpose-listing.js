/**
 * Multipurpose Listing Carousel Web Component
 * Isolated per-instance DOM and event handling so multiple sections on the
 * same page never collide or leak duplicate event listeners.
 */
if (!customElements.get('mp-listing-carousel')) {
  class MpListingCarousel extends HTMLElement {
    constructor() {
      super();
      this._rafId = null;
      this._resizeObserver = null;
      this._onScroll = this._handleScroll.bind(this);
      this._onPrevClick = this._handleStep.bind(this, -1);
      this._onNextClick = this._handleStep.bind(this, 1);
      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onBlockSelect = this._handleBlockSelect.bind(this);
    }

    connectedCallback() {
      this._track = this.querySelector('[data-mp-track]');
      this._prevBtn = this.querySelector('[data-mp-prev]');
      this._nextBtn = this.querySelector('[data-mp-next]');
      this._controls = this.querySelector('.mp-listing__controls');

      if (!this._track || this.dataset.slider !== 'true') {
        if (this._controls) {
          this._controls.hidden = true;
        }
        return;
      }

      this._track.addEventListener('scroll', this._onScroll, { passive: true });
      this.addEventListener('keydown', this._onKeyDown);

      if (this._prevBtn) {
        this._prevBtn.addEventListener('click', this._onPrevClick);
      }
      if (this._nextBtn) {
        this._nextBtn.addEventListener('click', this._onNextClick);
      }

      if ('ResizeObserver' in window) {
        this._resizeObserver = new ResizeObserver(() => this._scheduleSync());
        this._resizeObserver.observe(this._track);
      } else {
        window.addEventListener('resize', this._onScroll, { passive: true });
      }

      // Support Shopify Theme Editor block selection scrolling
      document.addEventListener('shopify:block:select', this._onBlockSelect);

      this._syncButtonStates();
    }

    disconnectedCallback() {
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      if (this._track) {
        this._track.removeEventListener('scroll', this._onScroll);
      }
      this.removeEventListener('keydown', this._onKeyDown);
      if (this._prevBtn) {
        this._prevBtn.removeEventListener('click', this._onPrevClick);
      }
      if (this._nextBtn) {
        this._nextBtn.removeEventListener('click', this._onNextClick);
      }
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      } else {
        window.removeEventListener('resize', this._onScroll);
      }
      document.removeEventListener('shopify:block:select', this._onBlockSelect);
    }

    _scheduleSync() {
      if (this._rafId) return;
      this._rafId = requestAnimationFrame(() => {
        this._rafId = null;
        this._syncButtonStates();
      });
    }

    _handleScroll() {
      this._scheduleSync();
    }

    _handleStep(direction) {
      if (!this._track) return;
      const slide = this._track.querySelector('.mp-listing__slide');
      const gap = parseFloat(getComputedStyle(this._track).columnGap || '20') || 20;
      const slideWidth = slide ? slide.getBoundingClientRect().width + gap : this._track.clientWidth * 0.8;
      const visibleCount = Math.max(1, Math.floor(this._track.clientWidth / slideWidth));
      const delta = direction * slideWidth * visibleCount;

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this._track.scrollBy({
        left: delta,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }

    _handleKeyDown(event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const activeTag = document.activeElement?.tagName;
      // Only intercept arrow keys when focused on the track or carousel nav buttons
      if (
        document.activeElement === this._track ||
        document.activeElement === this._prevBtn ||
        document.activeElement === this._nextBtn
      ) {
        event.preventDefault();
        this._handleStep(event.key === 'ArrowRight' ? 1 : -1);
      } else if (activeTag === 'A' && this._track?.contains(document.activeElement)) {
        // Allow keyboard users tabbing between cards to also step with arrows if desired
        event.preventDefault();
        this._handleStep(event.key === 'ArrowRight' ? 1 : -1);
      }
    }

    _handleBlockSelect(event) {
      if (!this._track || !event.detail?.blockId) return;
      const targetSlide = this._track.querySelector(`[data-block-id="${event.detail.blockId}"]`);
      if (targetSlide) {
        targetSlide.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
      }
    }

    _syncButtonStates() {
      if (!this._track) return;
      const maxScroll = this._track.scrollWidth - this._track.clientWidth;
      const hasOverflow = maxScroll > 2;

      if (this._controls) {
        this._controls.hidden = !hasOverflow;
      }
      if (!this._prevBtn || !this._nextBtn) return;

      const atStart = this._track.scrollLeft <= 2;
      const atEnd = this._track.scrollLeft >= maxScroll - 2;

      this._prevBtn.disabled = !hasOverflow || atStart;
      this._prevBtn.setAttribute('aria-disabled', String(this._prevBtn.disabled));

      this._nextBtn.disabled = !hasOverflow || atEnd;
      this._nextBtn.setAttribute('aria-disabled', String(this._nextBtn.disabled));
    }
  }

  customElements.define('mp-listing-carousel', MpListingCarousel);
}
