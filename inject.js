(function() {
  let latestLat = null;
  let latestLng = null;

  const processResponseText = (text) => {
    // 1. Try standard GetMetadata regex
    const regex = /\[null\s*,\s*null\s*,\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\]/;
    const match = text.match(regex);
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        latestLat = lat;
        latestLng = lng;
        window.postMessage({ type: 'GEOTRACKER_LOCATION', lat, lng }, '*');
        return true;
      }
    }
    
    // 2. Try aggressive scan for any valid coordinate pair in the text
    const aggressiveRegex = /(-?\d+\.\d{3,})\s*,\s*(-?\d+\.\d{3,})/g;
    let m;
    while ((m = aggressiveRegex.exec(text)) !== null) {
      const num1 = parseFloat(m[1]);
      const num2 = parseFloat(m[2]);
      if (num1 >= -90 && num1 <= 90 && num2 >= -180 && num2 <= 180) {
        latestLat = num1;
        latestLng = num2;
        window.postMessage({ type: 'GEOTRACKER_LOCATION', lat: num1, lng: num2 }, '*');
        return true;
      }
    }
    return false;
  };

  const placeGuess = () => {
    if (latestLat === null || latestLng === null) return;
    
    // Add randomness to prevent perfect 5000 score and bans (offset by ~1km to ~5km)
    const signLat = Math.random() > 0.5 ? 1 : -1;
    const signLng = Math.random() > 0.5 ? 1 : -1;
    const offsetLat = latestLat + signLat * (0.01 + Math.random() * 0.04);
    const offsetLng = latestLng + signLng * (0.01 + Math.random() * 0.04);

    // Wake up maps
    const mapContainers = document.querySelectorAll('.guess-map, [data-qa="guess-map"], .leaflet-container');
    mapContainers.forEach(c => {
      c.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      c.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    });

    // Find the React Fiber node with the map state setter
    let placed = false;
    const searchFiber = (node) => {
      if (placed || !node) return;
      const keys = Object.keys(node);
      const fiberKey = keys.find(k => k.startsWith('__reactFiber$'));
      
      if (fiberKey) {
        let fiber = node[fiberKey];
        while (fiber) {
          const props = fiber.memoizedProps;
          if (props && typeof props.setPinPoint === 'function') {
            props.setPinPoint({ lat: offsetLat, lng: offsetLng });
            placed = true;
            return;
          }
          fiber = fiber.return;
        }
      }
      
      // If not found on this node, search children
      if (node.children) {
        for (let i = 0; i < node.children.length; i++) {
          searchFiber(node.children[i]);
          if (placed) return;
        }
      }
    };

    // Start search from the map container if possible, otherwise the whole document body
    const mapContainer = document.querySelector('.guess-map') || document.querySelector('[data-qa="guess-map"]') || document.querySelector('.leaflet-container') || document.body;
    searchFiber(mapContainer);
    
    // Fallback: if we still haven't placed it, search the entire body
    if (!placed && mapContainer !== document.body) {
       searchFiber(document.body);
    }

    // Try clicking the Guess button repeatedly to account for React render delay
    let attempts = 0;
    const tryClickGuess = () => {
      const guessBtn = document.querySelector('.guessBtn') || 
                       document.querySelector('[data-qa="perform-guess"]') || 
                       document.querySelector('.guess-map__guess-button button') ||
                       document.querySelector('button[data-qa="perform-guess"]') ||
                       Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim().toLowerCase() === 'guess');
                       
      if (guessBtn && !guessBtn.disabled) {
        guessBtn.click();
        
        setTimeout(() => {
           const submitBtn = document.querySelector('[data-qa="perform-guess"]') || 
                             Array.from(document.querySelectorAll('button')).find(b => ['submit', 'yes', 'confirm'].includes(b.textContent.trim().toLowerCase()));
           if (submitBtn && submitBtn !== guessBtn && !submitBtn.disabled) submitBtn.click();
        }, 500);
      } else if (attempts < 15) {
        attempts++;
        setTimeout(tryClickGuess, 200);
      }
    };
    
    setTimeout(tryClickGuess, 100);
  };

  // Listen for messages from background/content script
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'PLACE_GUESS') {
      placeGuess();
    } else if (event.data && event.data.type === 'UPDATE_COORDS') {
      latestLat = event.data.lat;
      latestLng = event.data.lng;
    }
  });

  // Listen for hotkeys (1 = guess)
  window.addEventListener('keydown', (e) => {
    if (e.key === '1' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      placeGuess();
    }
  });

  // --- UI INJECTION & BUTTON HIJACKING ---

  // 1. Inject a big floating "Auto Guess" button directly into the page
  const injectFloatingButton = () => {
    if (document.getElementById('geotracker-floating-btn')) return;
    
    const btn = document.createElement('button');
    btn.id = 'geotracker-floating-btn';
    btn.innerText = '🤖 Auto Guess';
    btn.style.position = 'fixed';
    btn.style.bottom = '20px';
    btn.style.right = '20px';
    btn.style.zIndex = '9999999';
    btn.style.padding = '15px 25px';
    btn.style.fontSize = '20px';
    btn.style.fontWeight = 'bold';
    btn.style.color = 'white';
    btn.style.backgroundColor = '#ff4757';
    btn.style.border = '2px solid white';
    btn.style.borderRadius = '12px';
    btn.style.cursor = 'grab';
    btn.style.boxShadow = '0 8px 15px rgba(0,0,0,0.5)';
    btn.style.transition = 'transform 0.2s ease, background-color 0.2s ease';

    btn.onmouseover = () => {
      btn.style.transform = 'scale(1.05)';
      btn.style.backgroundColor = '#ff6b81';
    };
    btn.onmouseout = () => {
      btn.style.transform = 'scale(1)';
      btn.style.backgroundColor = '#ff4757';
    };

    let isDragging = false;
    let moved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    btn.addEventListener('mousedown', (e) => {
      isDragging = true;
      moved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      btn.style.cursor = 'grabbing';
      
      const rect = btn.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;
      
      // Clear right/bottom so left/top control the position purely
      btn.style.right = 'auto';
      btn.style.bottom = 'auto';
      btn.style.left = initialLeft + 'px';
      btn.style.top = initialTop + 'px';
      
      e.stopPropagation();
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        moved = true;
      }
      
      btn.style.left = (initialLeft + dx) + 'px';
      btn.style.top = (initialTop + dy) + 'px';
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
      btn.style.cursor = 'grab';
    });

    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!moved) {
        placeGuess();
      }
    };

    document.body.appendChild(btn);
  };

  // 2. Hijack the native "Guess" button in the game
  const hijackNativeGuessButton = () => {
    const guessBtn = document.querySelector('.guessBtn') || 
                     document.querySelector('[data-qa="perform-guess"]') || 
                     document.querySelector('.guess-map__guess-button button');
                     
    if (guessBtn) {
      // Force enable it so it can be clicked even if no marker is placed!
      if (guessBtn.disabled || guessBtn.classList.contains('unavailable')) {
        guessBtn.disabled = false;
        guessBtn.classList.remove('unavailable');
        guessBtn.style.opacity = '1';
        guessBtn.style.cursor = 'pointer';
      }
      
      // Attach our interceptor if not already attached
      if (!guessBtn.dataset.geohacked) {
        guessBtn.dataset.geohacked = 'true';
        guessBtn.addEventListener('click', (e) => {
          // e.isTrusted is true when a REAL human clicks the mouse.
          // It is false when our script calls guessBtn.click().
          if (e.isTrusted) {
            e.stopImmediatePropagation();
            e.preventDefault();
            placeGuess();
          }
        }, true); // Use capture phase to intercept BEFORE React
      }
    }
  };

  // Run the UI injectors constantly in case the page changes or React re-renders
  setInterval(() => {
    if (document.body) {
      injectFloatingButton();
      hijackNativeGuessButton();
    }
  }, 1000);

  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    let url = '';
    if (typeof args[0] === 'string') {
      url = args[0];
    } else if (args[0] && args[0].url) {
      url = args[0].url;
    }
    
    const response = await originalFetch.apply(this, args);
    
    if (url && (url.includes('GetMetadata') || url.includes('SingleImageSearch'))) {
      try {
        const clone = response.clone();
        clone.text().then(text => {
          processResponseText(text);
        }).catch(err => console.error('GeoTracker fetch clone error:', err));
      } catch (e) {
      }
    }
    
    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    this._url = typeof url === 'string' ? url : (url ? url.toString() : '');
    return originalOpen.call(this, method, url, ...rest);
  };
  
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function(...args) {
    this.addEventListener('load', function() {
      if (this._url && (this._url.includes('GetMetadata') || this._url.includes('SingleImageSearch'))) {
        processResponseText(this.responseText);
      }
    });
    return originalSend.apply(this, args);
  };
})();
