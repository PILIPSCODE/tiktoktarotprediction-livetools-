const CARD_EMOJIS = ['💕', '❤️', '⚡', '💑'];

export class TarotDisplay {
  constructor() {
    this.cards = [null, null, null, null];
    this.revealedCount = 0;
    this.isReading = false;
    this.currentUser = null;
    this.expectedCount = 0;

    // Default labels
    this.slotLabels = [
      '💕 Percintaan',
      '❤️ Perasaan Dia',
      '⚡ Hambatan',
      '💑 Potensi Jodoh'
    ];

    this.cardElements = [
      document.getElementById('tarotCard1'),
      document.getElementById('tarotCard2'),
      document.getElementById('tarotCard3'),
      document.getElementById('tarotCard4'),
    ];

    this.labelElements = [
      document.getElementById('labelCard1'),
      document.getElementById('labelCard2'),
      document.getElementById('labelCard3'),
      document.getElementById('labelCard4'),
    ];
    
    this.frontLabelElements = [
      document.getElementById('frontLabelCard1'),
      document.getElementById('frontLabelCard2'),
      document.getElementById('frontLabelCard3'),
      document.getElementById('frontLabelCard4'),
    ];

    this.progressFill = document.getElementById('progressFill');
    this.progressText = document.getElementById('progressText');
    this.readingProgress = document.getElementById('readingProgress');
    this.subtitle = document.getElementById('tarotSubtitle');
    this.cardsRevealedEl = document.getElementById('cardsRevealed');

    this.priceElements = [
      document.getElementById('priceCard1'),
      document.getElementById('priceCard2'),
      document.getElementById('priceCard3'),
      document.getElementById('priceCard4'),
    ];

    // Callbacks
    this.onReadingStart = null; // () => void
    this.onReadingReset = null; // () => void
    this.onCardIntro = null; // (slotIndex) => void
    this.onCardReveal = null; // (slotIndex, card) => void
    this.onReadingComplete = null; // () => void
  }
  /**
   * Update the coin prices displayed on each card slot
   */
  updatePrices(slotData) {
    if (!slotData) return;
    this.priceElements.forEach((el, i) => {
      if (el) {
        if (this.visualSettings && this.visualSettings.show_target === false) {
          el.style.display = 'none';
          return;
        }
        const data = slotData[i];
        const { minCoins, hasFollow, hasShare, hasSpam, hasLikeSpam, likeSpamCount } = data;

        const isFlipped = this.cardElements[i]?.classList.contains('flipped');
        
        // Social Text Logic
        const socialTexts = [];
        if (hasFollow) socialTexts.push('FOLLOW');
        if (hasShare) socialTexts.push('SHARE');
        if (hasSpam) {
          const keyword = data.spamKeyword || 'buka';
          const count = data.spamCount || 5;
          socialTexts.push(`"${keyword}" x${count}`);
        }
        if (hasLikeSpam) {
          socialTexts.push(`TAP x${likeSpamCount || 100}`);
        }

        const hasSocial = socialTexts.length > 0;

        if ((minCoins > 0 || hasSocial) && !isFlipped) {
          const slotNum = i + 1;
          const customValStr = this.visualSettings?.[`value_text_${slotNum}`];
          const coinStr = this.visualSettings?.coin_text ?? '';
          
          let html = '<div class="price-content">';
          
          if (customValStr) {
            // Override everything with user custom text
            html += `<div class="price-value">${customValStr}</div>`;
          } else if (hasSocial) {
            // Show ONLY text if social triggers are active
            const textContent = socialTexts.join(' / ');
            html += `<div class="price-value">${textContent}</div>`;
          } else if (minCoins > 0) {
            // Show coins only if no social triggers
            html += `<div class="price-value">${minCoins}<span class="price-unit">${coinStr}</span></div>`;
          } else if (minCoins === 0) {
            html += `<div class="price-value free">FREE</div>`;
          }

          html += '</div>';
          el.innerHTML = html;
          el.classList.remove('locked');
          el.style.display = 'flex';
        } else if (minCoins === -1 && !hasSocial && !isFlipped) {
          // Locked state only if not flipped
          el.innerHTML = `
            <span class="price-label">SLOT ${i+1}</span>
            <div class="price-value" style="font-size: 0.65rem; color: #94a3b8;">DIKUNCI</div>
          `;
          el.classList.add('locked');
          el.style.display = 'flex';
        } else {
          // Hide
          el.style.display = 'none';
        }
      }
    });
  }

  /**
   * Update the labels displayed on the board
   */
  updateLabels(labels) {
    if (!labels || labels.length < 4) return;
    this.slotLabels = [...labels];
    this.labelElements.forEach((el, i) => {
      if (el && labels[i]) el.textContent = labels[i];
    });
    this.frontLabelElements.forEach((el, i) => {
      if (el && labels[i]) el.textContent = labels[i];
    });
    console.log('[Tarot] Labels updated:', labels);
  }

  /**
   * Apply visual customizations (slot, scale, offset, theme, toggles)
   */
  updateVisuals(s) {
    if (!s) return;
    console.log('[Tarot] Updating visuals:', s);

    // 1. Avatar placement (slot 0-3)
    const overlaySlots = document.querySelectorAll('.tarot-overlay-slot');
    const userCard = document.getElementById('currentUserCard');
    if (userCard && overlaySlots[s.avatar_slot]) {
      overlaySlots[s.avatar_slot].appendChild(userCard);
    }

    // 2. CSS Variables for Scale and Y-Offset
    const root = document.documentElement;
    root.style.setProperty('--avatar-y-offset', `${s.y_offset}px`);
    root.style.setProperty('--avatar-scale', s.scale);
    root.style.setProperty('--spread-scale', s.scale);
    root.style.setProperty('--popup-x', `${s.popup_x || 0}px`);
    root.style.setProperty('--popup-y', `${s.popup_y || 100}px`);
    root.style.setProperty('--card-gap', `${s.card_gap ?? 10}px`);

    // 3. Card Back Theme
    this.cardElements.forEach(el => {
      if (!el) return;
      // Remove existing themes
      el.classList.remove('theme-mystic', 'theme-void', 'theme-royal', 'theme-custom');
      // Add new theme if not classic
      if (s.card_back !== 'classic') {
        el.classList.add(`theme-${s.card_back}`);
      }
    });

    if (s.card_back === 'custom' && s.custom_card_back_path) {
      const fileName = s.custom_card_back_path.split(/[\\/]/).pop();
      root.style.setProperty('--custom-card-back', `url("tarot-data://cards/${fileName}")`);
    } else {
      root.style.removeProperty('--custom-card-back');
    }

    // 4. UI Toggles & Title
    const header = document.querySelector('.tarot-header');
    if (header) {
      header.style.display = s.show_header ? 'block' : 'none';
      
      const titleEl = header.querySelector('.tarot-title');
      if (titleEl) {
        if (s.title_text) titleEl.textContent = s.title_text;
        root.style.setProperty('--title-x', `${s.title_x || 0}px`);
        root.style.setProperty('--title-y', `${s.title_y || 0}px`);
      }
    }

    this.visualSettings = s; // Store for updatePrices

    const popup = document.getElementById('joinLikePopup');
    if (popup) {
      popup.style.display = s.show_join_popup ? 'flex' : 'none';
    }

    this.labelElements.forEach(el => {
      if (el) el.style.display = s.show_theme ? '' : 'none';
    });
    this.frontLabelElements.forEach(el => {
      if (el) el.style.display = s.show_theme ? '' : 'none';
    });
  }

  /**
   * Start a new reading session with fetched cards
   */
  async startReading(username, cardCount = 4) {
    this.resetCards();
    this.isReading = true;
    this.currentUser = username;
    this.revealedCount = 0;
    this.expectedCount = cardCount;

    try {
      // Get random cards from DB (one per category)
      const allCards = await window.api.getTarotCards();
      
      if (!allCards || allCards.length === 0) {
        console.warn('[Tarot] No cards found in database! Please add cards in settings.');
        this.isReading = false;
        // Optionally show an alert directly if you had access to the alertManager,
        // but simple logging is safer here to prevent breaking the flow:
        this.subtitle.textContent = "Database kartu kosong, silahkan isi di Pengaturan.";
        return;
      }

      const categories = ['percintaan', 'perasaan', 'hambatan', 'jodoh'];

      this.cards = categories.map(cat => {
        const matching = allCards.filter(c => c.category === cat);
        if (matching.length > 0) {
          return matching[Math.floor(Math.random() * matching.length)];
        }
        // Fallback: pick any random
        return allCards[Math.floor(Math.random() * allCards.length)];
      });

      // Show progress
      if (this.readingProgress) this.readingProgress.classList.remove('hidden');
      if (this.subtitle) this.subtitle.textContent = `Membaca tarot untuk @${username}...`;
      this._updateProgress();

      // Trigger general intro sound
      if (this.onReadingStart) {
        this.onReadingStart();
      }

      // Set card data (staggered delay for rhythmic sounds)
      // LIMIT to requested cardCount!
      for (let i = 0; i < cardCount; i++) {
        const card = this.cards[i];
        if (card && this.cardElements[i]) {
          await new Promise(res => setTimeout(res, 300)); // Delay for animation rhythm
          this._setCardData(i, card);
          
          this.cardElements[i].classList.remove('visible'); // Remove idle visible state
          this.cardElements[i].classList.add('dealt', 'glowing');
          
          if (this.onCardIntro) {
            this.onCardIntro(i);
          }
        }
      }


      // Reveal cards based on count (CAP at 4 for UI slots)
      const revealLimit = Math.min(this.expectedCount, 4);
      if (revealLimit > 0) {
        this.isRevealingSequential = true;
        await this.revealAllSequential(revealLimit);
        this.isRevealingSequential = false;
      }

    } catch (err) {
      console.error('[Tarot] Error starting reading:', err);
      this.isReading = false; // Emergency reset on error
    }
  }

  /**
   * Reveal a single card by slot index
   */
  async revealCard(slotIndex) {
    if (slotIndex >= this.expectedCount) {
      console.log(`[Tarot] Blocked attempted reveal of Slot ${slotIndex + 1} (Session Limit: ${this.expectedCount})`);
      return;
    }
    const card = this.cards[slotIndex];
    if (!card || this.cardElements[slotIndex].classList.contains('flipped')) return;

    const el = this.cardElements[slotIndex];
    el.classList.remove('glowing');
    el.classList.add('revealing');

    // Hide price badge as requested
    if (this.priceElements[slotIndex]) {
      this.priceElements[slotIndex].style.display = 'none';
    }

    await this._delay(500);
    el.classList.remove('revealing');
    el.classList.add('flipped');

    this.revealedCount++;
    this._updateProgress();

    // WAIT for the callback (TTS reading) to finish
    if (this.onCardReveal) {
      await this.onCardReveal(slotIndex, card);
    }
  }

  /**
   * Reveal next unrevealed card
   */
  async revealNext() {
    for (let i = 0; i < 4; i++) {
      if (!this.cardElements[i].classList.contains('flipped') && this.cards[i]) {
        await this.revealCard(i);
        return i;
      }
    }
    return -1;
  }

  /**
   * Reveal all cards one by one with delays
   */
  async revealAllSequential(limit = 4) {
    for (let i = 0; i < limit; i++) {
      // Check if reading was aborted
      if (!this.isReading) return;

      if (this.cards[i] && !this.cardElements[i].classList.contains('flipped')) {
        console.log(`[Tarot] Cycle: Opening & Reading Card ${i + 1}`);
        await this.revealCard(i);
        
        // Define "End" pause duration based on the specific cycle requested:
        // Card 1 (idx 0), Card 3 (idx 2), and Card 4 (idx 3) have "End" pauses.
        // Card 2 (idx 1) proceeds immediately.
        let pauseDuration = 500; // Default transition
        if (i === 0 || i === 2 || i === 3) {
          pauseDuration = 2000; // "End" pause for better pacing
        }

        if (i < limit - 1) {
          console.log(`[Tarot] Cycle: ${pauseDuration === 2000 ? 'End (Pause)' : 'Next Card immediately'}`);
          await this._delay(pauseDuration);
        }
      }
    }
  }

  /**
   * Set card data on a slot (without revealing)
   */
  _setCardData(slotIndex, card) {
    if (!card) return;
    const el = this.cardElements[slotIndex];
    const back = el.querySelector('.tarot-card__back');
    const img = back.querySelector('.card-image');
    const name = back.querySelector('.card-name');

    if (card.image_path) {
      const fileName = card.image_path.split(/[\\/]/).pop();
      img.src = `tarot-data://cards/${fileName}`;
      img.alt = card.name;
      img.style.display = 'block';
    } else {
      // No image - show emoji fallback
      img.style.display = 'none';
      let fallback = back.querySelector('.card-image-fallback');
      if (!fallback) {
        fallback = document.createElement('div');
        fallback.className = 'card-image-fallback';
        back.insertBefore(fallback, name);
      }
      fallback.textContent = CARD_EMOJIS[slotIndex] || '🔮';
    }

    name.textContent = card.name;
  }

  _updateProgress() {
    const pct = (this.revealedCount / 4) * 100;
    if (this.progressFill) this.progressFill.style.width = `${pct}%`;
    if (this.progressText) this.progressText.textContent = `Kartu ${this.revealedCount}/4`;
    if (this.cardsRevealedEl) this.cardsRevealedEl.textContent = `Kartu: ${this.revealedCount}/4`;
  }

  /**
   * Reset all cards and progress
   */
  resetCards() {
    this.cards = [null, null, null, null];
    this.isReading = false;
    this.isRevealingSequential = false;
    this.revealedCount = 0;
    this.currentUser = null;
    
    if (this.onReadingReset) {
      this.onReadingReset();
    }

    this.cardElements.forEach(el => {
      el.classList.remove('flipped', 'glowing', 'revealing', 'dealt', 'visible');
      const back = el.querySelector('.tarot-card__back');
      const img = back.querySelector('.card-image');
      const name = back.querySelector('.card-name');
      const fallback = back.querySelector('.card-image-fallback');
      img.src = '';
      img.style.display = 'block';
      name.textContent = '';
      if (fallback) fallback.remove();
    });

    if (this.readingProgress) this.readingProgress.classList.add('hidden');
    if (this.progressFill) this.progressFill.style.width = '0%';
    if (this.subtitle) this.subtitle.textContent = 'Kirim gift untuk membuka kartu tarot';
    if (this.cardsRevealedEl) this.cardsRevealedEl.textContent = 'Kartu: 0/4';
  }

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
