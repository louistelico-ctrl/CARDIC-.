/* ================================================================
   SUPABASE SETUP – RUN THIS SQL IN YOUR SUPABASE SQL EDITOR
   ================================================================
   CREATE TABLE cars (
     id BIGSERIAL PRIMARY KEY,
     user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     year TEXT,
     engine TEXT,
     specs TEXT,
     image_url TEXT,
     created_at TIMESTAMPTZ DEFAULT now()
   );

   CREATE TABLE posts (
     id BIGSERIAL PRIMARY KEY,
     user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     username TEXT NOT NULL,
     avatar TEXT,
     badge TEXT,
     content TEXT NOT NULL,
     media_url TEXT,
     likes INT DEFAULT 0,
     comments INT DEFAULT 0,
     shares INT DEFAULT 0,
     created_at TIMESTAMPTZ DEFAULT now()
   );

   CREATE TABLE comments (
     id BIGSERIAL PRIMARY KEY,
     post_id BIGINT REFERENCES posts(id) ON DELETE CASCADE,
     user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     username TEXT NOT NULL,
     text TEXT NOT NULL,
     created_at TIMESTAMPTZ DEFAULT now()
   );

   CREATE TABLE meets (
     id BIGSERIAL PRIMARY KEY,
     user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     date TEXT NOT NULL,
     time TEXT NOT NULL,
     location TEXT NOT NULL,
     description TEXT,
     image_url TEXT,
     attendees TEXT[] DEFAULT '{}',
     notify_users TEXT[] DEFAULT '{}',
     created_at TIMESTAMPTZ DEFAULT now()
   );

   CREATE TABLE videos (
     id BIGSERIAL PRIMARY KEY,
     user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     description TEXT,
     url TEXT NOT NULL,
     type TEXT,
     views INT DEFAULT 0,
     created_at TIMESTAMPTZ DEFAULT now()
   );

   CREATE TABLE showcase (
     id BIGSERIAL PRIMARY KEY,
     user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
     car_name TEXT NOT NULL,
     specs TEXT,
     image_url TEXT,
     votes INT DEFAULT 0,
     voters TEXT[] DEFAULT '{}',
     month TEXT NOT NULL,
     created_at TIMESTAMPTZ DEFAULT now()
   );

   CREATE TABLE past_winners (
     id BIGSERIAL PRIMARY KEY,
     car_name TEXT NOT NULL,
     owner TEXT NOT NULL,
     image_url TEXT,
     votes INT DEFAULT 0,
     month TEXT NOT NULL,
     created_at TIMESTAMPTZ DEFAULT now()
   );
   ================================================================ */

   (function() {
    // ============================================================
    // 0. SUPABASE CONFIG – FILL IN YOUR KEYS
    // ============================================================
    const SUPABASE_URL = ''; // ← paste your Supabase URL here
    const SUPABASE_ANON_KEY = ''; // ← paste your anon key here
  
    const USE_SUPABASE = SUPABASE_URL && SUPABASE_ANON_KEY;
    let supabase = null;
    let supabaseInitialized = false;
  
    // ----- Load Supabase client -----
    function initSupabase() {
      if (supabaseInitialized) return;
      if (USE_SUPABASE) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        script.onload = () => {
          const { createClient } = supabaseJs;
          supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
          supabaseInitialized = true;
          handleOAuthCallback();
          checkSession();
        };
        document.head.appendChild(script);
      } else {
        supabase = {
          auth: {
            signUp: () => Promise.reject('Supabase not configured'),
            signInWithPassword: () => Promise.reject('Supabase not configured'),
            signOut: () => Promise.reject('Supabase not configured'),
            getSession: () => Promise.resolve({ data: { session: null } }),
            signInWithOAuth: () => Promise.reject('Supabase not configured')
          },
          from: () => ({
            select: () => ({ order: () => ({ then: () => ({ data: [], error: null }) }) }),
            insert: () => ({ then: () => ({ data: [], error: null }) }),
            update: () => ({ eq: () => ({ then: () => ({ data: [], error: null }) }) }),
            delete: () => ({ eq: () => ({ then: () => ({ data: [], error: null }) }) })
          }),
          storage: { from: () => ({ upload: () => ({ then: () => ({ data: null, error: null }) }) }) }
        };
        supabaseInitialized = true;
        console.log('Supabase not configured – using localStorage.');
        const oauthEl = document.getElementById('oauthButtons');
        if (oauthEl) oauthEl.style.display = 'none';
        checkSession();
      }
    }
  
    // ============================================================
    // AUTH & SESSION
    // ============================================================
    let currentUser = localStorage.getItem('carDicCurrentUser') || null;
    let supabaseUser = null;
  
    async function handleOAuthCallback() {
      if (!USE_SUPABASE || !supabase) return;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) { console.error('OAuth error:', error); return; }
        if (data.session) {
          supabaseUser = data.session.user;
          currentUser = supabaseUser.email;
          localStorage.setItem('carDicCurrentUser', currentUser);
          const displayName = supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || currentUser;
          if (!users[currentUser]) {
            users[currentUser] = {
              password: '',
              displayName: displayName,
              bio: 'Car enthusiast',
              avatarUrl: supabaseUser.user_metadata?.avatar_url || '',
              created: new Date().toISOString()
            };
            saveUsers();
          }
          mainApp.style.display = 'block';
          authOverlay.classList.remove('active');
          initApp();
          setupRealtime();
        }
      } catch (e) { console.error('OAuth callback error:', e); }
    }
  
    function checkSession() {
      if (!USE_SUPABASE || !supabase) {
        if (currentUser && users[currentUser]) {
          mainApp.style.display = 'block';
          authOverlay.classList.remove('active');
          initApp();
        } else {
          mainApp.style.display = 'none';
          authOverlay.classList.add('active');
        }
        return;
      }
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          supabaseUser = session.user;
          currentUser = session.user.email;
          localStorage.setItem('carDicCurrentUser', currentUser);
          mainApp.style.display = 'block';
          authOverlay.classList.remove('active');
          initApp();
          setupRealtime();
        } else {
          mainApp.style.display = 'none';
          authOverlay.classList.add('active');
        }
      });
    }
  
    async function signInWithGoogle() {
      if (!USE_SUPABASE || !supabase) {
        alert('Supabase not configured. Please add SUPABASE_URL and SUPABASE_ANON_KEY.');
        return;
      }
      try {
        await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin + window.location.pathname }
        });
      } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.add('show');
      }
    }
  
    async function signInWithApple() {
      if (!USE_SUPABASE || !supabase) {
        alert('Supabase not configured.');
        return;
      }
      try {
        await supabase.auth.signInWithOAuth({
          provider: 'apple',
          options: { redirectTo: window.location.origin + window.location.pathname }
        });
      } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.add('show');
      }
    }
  
    document.addEventListener('DOMContentLoaded', function() {
      const googleBtn = document.getElementById('googleLoginBtn');
      const appleBtn = document.getElementById('appleLoginBtn');
      if (googleBtn) googleBtn.addEventListener('click', signInWithGoogle);
      if (appleBtn) appleBtn.addEventListener('click', signInWithApple);
    });
  
    // ----- Email/password auth -----
    async function authSignIn(email, password) {
      if (USE_SUPABASE && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
      } else {
        if (users[email] && users[email].password === password) return { user: { email } };
        else throw new Error('Invalid credentials');
      }
    }
  
    async function authSignUp(email, password, displayName) {
      if (USE_SUPABASE && supabase) {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } });
        if (error) throw error;
        return data;
      } else {
        if (users[email]) throw new Error('User exists');
        users[email] = { password, displayName: displayName || email, bio: 'Building dreams...', avatarUrl: '' };
        saveUsers();
        return { user: { email } };
      }
    }
  
    async function authSignOut() {
      if (USE_SUPABASE && supabase) await supabase.auth.signOut();
      localStorage.removeItem('carDicCurrentUser');
      currentUser = null;
      supabaseUser = null;
      mainApp.style.display = 'none';
      authOverlay.classList.add('active');
      document.getElementById('loginUsername').value = '';
      document.getElementById('loginPassword').value = '';
      document.getElementById('signupUsername').value = '';
      document.getElementById('signupDisplayName').value = '';
      document.getElementById('signupPassword').value = '';
      loginError.classList.remove('show');
      signupError.classList.remove('show');
      signupSuccess.classList.remove('show');
      loginForm.style.display = 'block';
      signupForm.style.display = 'none';
    }
  
    document.getElementById('loginBtn').addEventListener('click', async function() {
      const email = document.getElementById('loginUsername').value.trim();
      const password = document.getElementById('loginPassword').value.trim();
      if (!email || !password) { loginError.textContent = 'Fill in all fields'; loginError.classList.add('show'); return; }
      try {
        await authSignIn(email, password);
        if (USE_SUPABASE && supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            supabaseUser = session.user;
            currentUser = session.user.email;
            localStorage.setItem('carDicCurrentUser', currentUser);
            mainApp.style.display = 'block';
            authOverlay.classList.remove('active');
            initApp();
            setupRealtime();
          }
        } else {
          if (users[email] && users[email].password === password) {
            currentUser = email;
            localStorage.setItem('carDicCurrentUser', email);
            mainApp.style.display = 'block';
            authOverlay.classList.remove('active');
            initApp();
          } else { loginError.textContent = 'Invalid credentials'; loginError.classList.add('show'); }
        }
        loginError.classList.remove('show');
      } catch (err) { loginError.textContent = err.message; loginError.classList.add('show'); }
    });
  
    document.getElementById('signupBtn').addEventListener('click', async function() {
      const email = document.getElementById('signupUsername').value.trim();
      const displayName = document.getElementById('signupDisplayName').value.trim() || email;
      const password = document.getElementById('signupPassword').value.trim();
      signupError.classList.remove('show'); signupSuccess.classList.remove('show');
      if (!email || !password) { signupError.textContent = 'Email and password required'; signupError.classList.add('show'); return; }
      if (password.length < 6) { signupError.textContent = 'Password min 6 chars'; signupError.classList.add('show'); return; }
      try {
        await authSignUp(email, password, displayName);
        signupSuccess.textContent = 'Account created! Please sign in.';
        signupSuccess.classList.add('show');
        document.getElementById('signupUsername').value = '';
        document.getElementById('signupDisplayName').value = '';
        document.getElementById('signupPassword').value = '';
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
        document.getElementById('loginUsername').value = email;
        document.getElementById('loginPassword').value = '';
      } catch (err) { signupError.textContent = err.message; signupError.classList.add('show'); }
    });
  
    document.getElementById('logoutBtn').addEventListener('click', function() { if (confirm('Logout?')) authSignOut(); });
    document.getElementById('showSignup').addEventListener('click', function(e) { e.preventDefault(); loginForm.style.display = 'none'; signupForm.style.display = 'block'; });
    document.getElementById('showLogin').addEventListener('click', function(e) { e.preventDefault(); loginForm.style.display = 'block'; signupForm.style.display = 'none'; });
    document.getElementById('loginPassword').addEventListener('keypress', function(e) { if (e.key === 'Enter') document.getElementById('loginBtn').click(); });
    document.getElementById('signupPassword').addEventListener('keypress', function(e) { if (e.key === 'Enter') document.getElementById('signupBtn').click(); });
  
    // ============================================================
    // 1. RACES (full)
    // ============================================================
    const baseRaces = [
      { id: 1, title: "Formula 1 Monaco Grand Prix", series: "F1", category: "f1", date: "2026-05-24", time: "15:00", location: "Monte Carlo, Monaco", description: "The crown jewel of Formula 1.", image: "https://images.unsplash.com/photo-1580281651557-5e3d2ef1b4a5?w=600&h=350&fit=crop&auto=format", flag: "🇲🇨", reminder: false },
      { id: 2, title: "Indy 500", series: "IndyCar", category: "indy", date: "2026-05-25", time: "12:30", location: "Indianapolis, USA", description: "The greatest spectacle in racing.", image: "https://images.unsplash.com/photo-1541348263662-ea6621d3a6fa?w=600&h=350&fit=crop&auto=format", flag: "🇺🇸", reminder: false },
      { id: 3, title: "24 Hours of Le Mans", series: "WEC", category: "wec", date: "2026-06-14", time: "16:00", location: "Le Mans, France", description: "The world's oldest endurance race.", image: "https://images.unsplash.com/photo-1542567453-3e0b7c9c3e8e?w=600&h=350&fit=crop&auto=format", flag: "🇫🇷", reminder: false },
      { id: 4, title: "Daytona 500", series: "NASCAR", category: "nascar", date: "2026-02-15", time: "14:30", location: "Daytona Beach, USA", description: "The Great American Race.", image: "https://images.unsplash.com/photo-1542567453-3e0b7c9c3e8e?w=600&h=350&fit=crop&auto=format", flag: "🇺🇸", reminder: false },
      { id: 5, title: "WRC Monte Carlo Rally", series: "WRC", category: "wrc", date: "2026-01-22", time: "08:00", location: "Monte Carlo, Monaco", description: "The legendary rally.", image: "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=600&h=350&fit=crop&auto=format", flag: "🇲🇨", reminder: false },
      { id: 6, title: "Formula 1 British GP", series: "F1", category: "f1", date: "2026-07-06", time: "14:00", location: "Silverstone, UK", description: "Home of British motorsport.", image: "https://images.unsplash.com/photo-1580281651557-5e3d2ef1b4a5?w=600&h=350&fit=crop&auto=format", flag: "🇬🇧", reminder: false },
      { id: 7, title: "MotoGP Italian GP", series: "MotoGP", category: "moto", date: "2026-06-01", time: "13:00", location: "Mugello, Italy", description: "Mugello – the spiritual home of MotoGP.", image: "https://images.unsplash.com/photo-1542567453-3e0b7c9c3e8e?w=600&h=350&fit=crop&auto=format", flag: "🇮🇹", reminder: false },
      { id: 8, title: "Bathurst 1000", series: "Supercars", category: "supercars", date: "2026-10-12", time: "11:00", location: "Bathurst, Australia", description: "The Great Race – 1000km at Mount Panorama.", image: "https://images.unsplash.com/photo-1580281651557-5e3d2ef1b4a5?w=600&h=350&fit=crop&auto=format", flag: "🇦🇺", reminder: false },
      { id: 9, title: "Formula 1 Japanese GP", series: "F1", category: "f1", date: "2026-04-06", time: "14:00", location: "Suzuka, Japan", description: "Suzuka – the figure-eight challenge.", image: "https://images.unsplash.com/photo-1580281651557-5e3d2ef1b4a5?w=600&h=350&fit=crop&auto=format", flag: "🇯🇵", reminder: false },
      { id: 10, title: "WRC Safari Rally Kenya", series: "WRC", category: "wrc", date: "2026-03-28", time: "07:00", location: "Nairobi, Kenya", description: "The toughest rally in the world.", image: "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=600&h=350&fit=crop&auto=format", flag: "🇰🇪", reminder: false }
    ];
  
    function getDynamicRaces() {
      const now = new Date();
      return baseRaces.map(race => {
        const raceDate = new Date(race.date + 'T' + race.time);
        if (raceDate < now) {
          const nextYear = raceDate.getFullYear() + 1;
          const newDate = new Date(raceDate);
          newDate.setFullYear(nextYear);
          if (newDate < now) newDate.setFullYear(nextYear + 1);
          const dateStr = newDate.toISOString().split('T')[0];
          return { ...race, date: dateStr };
        }
        return { ...race };
      });
    }
  
    let races = JSON.parse(localStorage.getItem('carDicRaces')) || getDynamicRaces();
    let reminders = JSON.parse(localStorage.getItem('carDicRaceReminders')) || {};
    let currentFilter = 'all';
    let countdownSeconds = 30;
  
    function saveRaces() {
      localStorage.setItem('carDicRaces', JSON.stringify(races));
      localStorage.setItem('carDicRaceReminders', JSON.stringify(reminders));
    }
  
    function updateTimeDisplay() {
      const el = document.getElementById('lastUpdateTime');
      if (el) el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  
    setInterval(() => {
      countdownSeconds--;
      if (countdownSeconds <= 0) countdownSeconds = 30;
      const timer = document.getElementById('countdownTimer');
      if (timer) timer.textContent = countdownSeconds;
    }, 1000);
  
    function getCountdown(race) {
      const now = new Date();
      const raceDate = new Date(race.date + 'T' + race.time);
      const diff = raceDate - now;
      if (diff < 0) return { text: '✅ Past Event', live: false, past: true };
      if (diff < 3600000) return { text: '🔴 LIVE NOW!', live: true, past: false };
      if (diff < 86400000) {
        const hours = Math.floor(diff / 3600000);
        return { text: `⏱️ ${hours}h`, live: false, past: false };
      }
      const days = Math.floor(diff / 86400000);
      return { text: `📅 ${days}d`, live: false, past: false };
    }
  
    let youtubeApiKey = localStorage.getItem('carDic_youtubeApiKey') || '';
  
    async function findLiveStream(query) {
      const livestreamIframe = document.getElementById('livestreamIframe');
      const livestreamContainer = document.getElementById('raceLivestream');
      try {
        if (youtubeApiKey) {
          const searchQuery = encodeURIComponent(query + ' live race');
          const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${searchQuery}&type=video&eventType=live&key=${youtubeApiKey}`;
          const response = await fetch(url);
          const data = await response.json();
          if (data.items && data.items.length > 0) {
            const videoId = data.items[0].id.videoId;
            livestreamIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
            livestreamContainer.classList.add('active');
            addNotification('system', 'Live Stream Found', `Playing: ${data.items[0].snippet.title}`);
            return;
          } else {
            const fallbackUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${searchQuery}&type=video&key=${youtubeApiKey}`;
            const fallbackRes = await fetch(fallbackUrl);
            const fallbackData = await fallbackRes.json();
            if (fallbackData.items && fallbackData.items.length > 0) {
              const videoId = fallbackData.items[0].id.videoId;
              livestreamIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
              livestreamContainer.classList.add('active');
              addNotification('system', 'Stream Found', `Playing: ${fallbackData.items[0].snippet.title}`);
              return;
            }
          }
        }
        const searchQuery = encodeURIComponent(query + ' live race');
        const response = await fetch(`https://invidious.jing.rocks/api/v1/search?q=${searchQuery}&type=video&sort=relevance`);
        const data = await response.json();
        if (data && data.length > 0) {
          const videoId = data[0].videoId;
          livestreamIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
          livestreamContainer.classList.add('active');
          addNotification('system', 'Live Stream Found', `Playing: ${data[0].title}`);
        } else {
          alert('No live stream found. Try the "Search Live" button for Google results.');
        }
      } catch (e) {
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}+live+stream`;
        window.open(searchUrl, '_blank');
        addNotification('system', 'Google Search', `Searching for "${query}" live stream`);
      }
    }
  
    document.getElementById('findLiveStreamBtn').addEventListener('click', function() {
      const liveRace = races.find(r => getCountdown(r).live);
      if (liveRace) findLiveStream(liveRace.title);
      else alert('No race is currently live. Pick a race card and click "Find Live".');
    });
    document.getElementById('clearLiveStreamBtn').addEventListener('click', function() {
      document.getElementById('raceLivestream').classList.remove('active');
      document.getElementById('livestreamIframe').src = '';
    });
  
    function renderRaces(filter = currentFilter) {
      currentFilter = filter;
      const grid = document.getElementById('racesGrid');
      const sidebar = document.getElementById('nextRaceSidebar');
      const badge = document.getElementById('raceNavBadge');
      const livestream = document.getElementById('raceLivestream');
  
      const sorted = [...races].sort((a, b) => new Date(a.date + ' ' + a.time) - new Date(b.date + ' ' + b.time));
      let filtered = filter === 'all' ? sorted : sorted.filter(r => r.category === filter);
  
      const reminderCount = Object.values(reminders).filter(v => v === true).length;
      badge.textContent = reminderCount > 0 ? reminderCount : '0';
      badge.style.display = reminderCount > 0 ? 'inline-block' : 'none';
  
      const liveRace = sorted.find(r => getCountdown(r).live);
      if (liveRace) livestream.classList.add('active');
      else livestream.classList.remove('active');
  
      const upcoming = sorted.filter(r => new Date(r.date + ' ' + r.time) > new Date());
      if (upcoming.length > 0) {
        const next = upcoming[0];
        const dateStr = new Date(next.date + 'T' + next.time);
        sidebar.innerHTML = `
          <div style="padding:8px 12px; background:var(--bg-input); border-radius:16px;">
            <div style="font-weight:700; font-size:0.95rem;">${next.series}</div>
            <div style="font-size:0.85rem;">${next.title}</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
              ${dateStr.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${dateStr.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
            </div>
          </div>
        `;
      } else sidebar.innerHTML = '<p style="color:var(--text-muted); font-size:0.9rem;">No upcoming races</p>';
  
      grid.innerHTML = '';
      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-muted);">
          <i class="fas fa-trophy" style="font-size:3rem; opacity:0.5; display:block; margin-bottom:12px;"></i>
          <p>No races found</p>
          <button onclick="renderRaces('all')" style="margin-top:12px; background:var(--accent); color:white; border:none; padding:8px 24px; border-radius:40px; cursor:pointer;">Show All</button>
        </div>`;
        return;
      }
  
      filtered.forEach(race => {
        const card = document.createElement('div');
        card.className = 'race-card';
        const dateObj = new Date(race.date + 'T' + race.time);
        const formattedDate = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const formattedTime = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        const isReminded = reminders[race.id] || false;
        const countdown = getCountdown(race);
        const badgeClass = race.category || 'default';
        const seriesName = race.series || 'Racing';
        const imageUrl = race.image || 'https://images.unsplash.com/photo-1542567453-3e0b7c9c3e8e?w=600&h=350&fit=crop&auto=format';
        const isLive = countdown.live;
        const isPast = countdown.past;
        const liveBadgeClass = isLive ? 'live' : badgeClass;
  
        card.innerHTML = `
          <div class="race-badge ${liveBadgeClass}">${isLive ? '🔴 LIVE' : seriesName}</div>
          <div class="race-image">
            <img src="${imageUrl}" alt="${race.title}">
            <span class="race-flag">${race.flag || '🏁'}</span>
            <div class="race-overlay"><div class="play-icon"><i class="fas fa-play-circle"></i></div></div>
          </div>
          <div class="race-title">${race.title}</div>
          <div class="race-detail"><i class="fas fa-calendar-alt"></i> ${formattedDate} at ${formattedTime}</div>
          <div class="race-detail"><i class="fas fa-map-marker-alt"></i> ${race.location}</div>
          <div class="race-desc">${race.description}</div>
          <div class="race-countdown ${isLive ? 'live' : (isPast ? 'past' : '')}">${countdown.text}</div>
          <div class="race-info">
            <span><i class="fas fa-clock"></i> ${isLive ? 'LIVE NOW' : (isPast ? 'Past Event' : 'Upcoming')}</span>
            <span><i class="fas fa-tag"></i> ${seriesName}</span>
          </div>
          <div class="race-actions">
            <button class="remind-btn ${isReminded ? 'active' : ''}" data-id="${race.id}">
              <i class="fas ${isReminded ? 'fa-bell' : 'fa-bell-slash'}"></i> ${isReminded ? 'Remind' : 'Set Reminder'}
            </button>
            <button class="google-race-btn" data-query="${encodeURIComponent(race.title + ' ' + race.series)}">
              <i class="fab fa-google"></i> Search
            </button>
            <button class="find-live-btn" data-query="${encodeURIComponent(race.title)}">
              <i class="fab fa-youtube"></i> Find Live
            </button>
            <button><i class="fas fa-share-alt"></i> Share</button>
          </div>
        `;
        grid.appendChild(card);
      });
  
      document.querySelectorAll('.remind-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const id = parseInt(this.dataset.id);
          const race = races.find(r => r.id === id);
          if (!race) return;
          const isActive = this.classList.contains('active');
          const dateObj = new Date(race.date + 'T' + race.time);
          const formattedDate = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
          if (isActive) {
            delete reminders[id];
            this.classList.remove('active');
            this.innerHTML = '<i class="fas fa-bell-slash"></i> Set Reminder';
            addNotification('system', 'Reminder removed', `No longer reminding for ${race.title}`);
          } else {
            reminders[id] = true;
            this.classList.add('active');
            this.innerHTML = '<i class="fas fa-bell"></i> Remind';
            addNotification('race', `Reminder set for ${race.series}`, `${race.title} on ${formattedDate}`, '#races');
            scheduleRaceReminder(race);
          }
          saveRaces();
          renderRaces(currentFilter);
        });
      });
  
      document.querySelectorAll('.google-race-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const query = this.dataset.query || 'race';
          window.open(`https://www.google.com/search?q=${query}+race+results+schedule`, '_blank');
          addNotification('system', 'Google Search', `Searching for "${decodeURIComponent(query)}"`);
        });
      });
  
      document.querySelectorAll('.find-live-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const query = this.dataset.query || 'race';
          findLiveStream(decodeURIComponent(query));
        });
      });
  
      updateTimeDisplay();
    }
  
    function scheduleRaceReminder(race) {
      const raceTime = new Date(race.date + 'T' + race.time);
      const now = new Date();
      const diff = raceTime - now;
      if (diff > 0) {
        setTimeout(() => {
          if (Notification.permission === 'granted') {
            new Notification(`🏁 ${race.series} is starting soon!`, {
              body: `${race.title} at ${race.location} – ${raceTime.toLocaleString()}`,
              icon: 'https://img.icons8.com/color/48/000000/race-flag.png'
            });
          }
        }, diff - 3600000);
      }
    }
  
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  
    function autoUpdateRaces() {
      const newRaces = getDynamicRaces();
      races = newRaces;
      saveRaces();
      renderRaces(currentFilter);
      updateTimeDisplay();
    }
  
    document.getElementById('refreshRacesBtn').addEventListener('click', function() {
      autoUpdateRaces();
      addNotification('system', 'Races Refreshed', 'Race calendar updated');
      const btn = this;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
      setTimeout(() => { btn.innerHTML = '<i class="fas fa-sync-alt"></i> Refresh'; }, 800);
    });
  
    document.getElementById('googleLiveRacesBtn').addEventListener('click', function() {
      window.open('https://www.google.com/search?q=upcoming+racing+events+schedule+2026+live+stream', '_blank');
      addNotification('system', 'Google Live Search', 'Searching for live racing events on Google');
    });
  
    document.querySelectorAll('.race-filter button').forEach(btn => {
      btn.addEventListener('click', function() {
        document.querySelectorAll('.race-filter button').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        renderRaces(this.dataset.filter);
      });
    });
  
    setInterval(autoUpdateRaces, 30000);
    renderRaces('all');
  
    // ============================================================
    // 2. AI with automatic Google search
    // ============================================================
    let serpApiKey = localStorage.getItem('carDic_serpApiKey') || '';
  
    async function searchWikipedia(query) {
      try {
        const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}?redirect=true`;
        const response = await fetch(url);
        const data = await response.json();
        if (data && data.extract) return data.extract;
        return null;
      } catch (e) { return null; }
    }
  
    async function searchSerpApi(query) {
      if (!serpApiKey) return null;
      try {
        const url = `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&api_key=${serpApiKey}`;
        const response = await fetch(url);
        const data = await response.json();
        if (data && data.organic_results && data.organic_results.length > 0) {
          const first = data.organic_results[0];
          if (first.snippet) return first.snippet;
          if (first.title) return first.title;
        }
        return null;
      } catch (e) { return null; }
    }
  
    async function searchWeb(query) {
      if (serpApiKey) {
        const serpResult = await searchSerpApi(query);
        if (serpResult) return serpResult;
      }
      const wikiResult = await searchWikipedia(query);
      if (wikiResult) return wikiResult;
      return null;
    }
  
    function getStaticAnswer(query) {
      const q = query.toLowerCase();
      const brandInfo = {
        'toyota': { brand: 'Toyota', founded: 1937, country: 'Japan', best: 'Corolla, Camry, Supra, Land Cruiser', desc: 'Reliability and innovation.' },
        'honda': { brand: 'Honda', founded: 1948, country: 'Japan', best: 'Civic, Accord, NSX, CR-V', desc: 'Engineering excellence.' },
        'bmw': { brand: 'BMW', founded: 1916, country: 'Germany', best: '3 Series, M3, X5, 7 Series', desc: 'The Ultimate Driving Machine.' },
        'mercedes': { brand: 'Mercedes-Benz', founded: 1926, country: 'Germany', best: 'S-Class, E-Class, AMG GT, G-Class', desc: 'Luxury and performance.' },
        'ferrari': { brand: 'Ferrari', founded: 1939, country: 'Italy', best: 'LaFerrari, 488, F8 Tributo, SF90', desc: 'The prancing horse.' },
        'porsche': { brand: 'Porsche', founded: 1931, country: 'Germany', best: '911, Cayenne, Panamera, Taycan', desc: 'The sports car benchmark.' },
        'lamborghini': { brand: 'Lamborghini', founded: 1963, country: 'Italy', best: 'Aventador, Huracán, Urus, Revuelto', desc: 'The raging bull.' },
        'ford': { brand: 'Ford', founded: 1903, country: 'USA', best: 'Mustang, F-150, GT, Bronco', desc: 'American icon.' },
        'chevrolet': { brand: 'Chevrolet', founded: 1911, country: 'USA', best: 'Corvette, Camaro, Silverado, Tahoe', desc: 'American muscle.' },
        'nissan': { brand: 'Nissan', founded: 1933, country: 'Japan', best: 'GT-R, Z, Skyline, Leaf', desc: 'Innovation that excites.' }
      };
      for (const [key, info] of Object.entries(brandInfo)) {
        if (q.includes(key)) {
          return `🏎️ <strong>${info.brand}</strong> (Founded: ${info.founded}, ${info.country})<br><br>${info.desc}<br><br><strong>Best models:</strong> ${info.best}`;
        }
      }
      if (q.includes('sports car') && (q.includes('under') || q.includes('budget'))) {
        return `🏎️ <strong>Top 5 Sports Cars Under $50k:</strong><br><br>1. Mazda MX-5 Miata (~$30k)<br>2. Subaru BRZ / Toyota GR86 (~$30k)<br>3. Ford Mustang GT (~$45k)<br>4. Chevy Camaro LT1 (~$40k)<br>5. Nissan Z (~$42k)`;
      }
      if (q.includes('electric') || q.includes('ev')) {
        return `🔋 <strong>Top EVs:</strong><br>• Tesla Model 3 – best overall<br>• Hyundai Ioniq 5 – fast charging<br>• Ford Mustang Mach-E – fun to drive<br>• Porsche Taycan – luxury performance<br><br>Charging: Level 2 gives ~25 mi/hr, DC fast charging gives 80% in 30 min.`;
      }
      if (q.includes('maintenance') || q.includes('oil change')) {
        return `🔧 <strong>Maintenance schedule:</strong><br>• Oil change: 5,000-7,500 mi<br>• Tire rotation: 6,000-8,000 mi<br>• Brake fluid: every 2 years<br>• Coolant flush: 30,000-50,000 mi<br>• Timing belt: 60,000-100,000 mi<br><br>Always check your owner's manual!`;
      }
      if (q.includes('buy') || q.includes('price') || q.includes('cost')) {
        return `💰 <strong>Buying tips:</strong><br>• New: full warranty, but 15-20% depreciation in year 1.<br>• Used: get a PPI (Pre-Purchase Inspection).<br>• Best times: end of month, end of year, holiday sales.<br>• Get pre-approved at a credit union first.`;
      }
      if (q.includes('race') || q.includes('f1')) {
        return `🏁 Check the <strong>Races</strong> tab for upcoming events! Use the "Find Live" button on any race card to watch a live stream.`;
      }
      return null;
    }
  
    async function generateAIResponseAsync(query) {
      let webResult = null;
      if (serpApiKey) {
        webResult = await searchSerpApi(query);
        if (webResult) {
          return `🌐 <strong>Google Search result:</strong><br><br>${webResult}<br><br><small>Source: Google (SerpAPI)</small>`;
        }
      }
      if (!webResult) {
        webResult = await searchWikipedia(query);
        if (webResult) {
          return `🌐 <strong>Wikipedia result:</strong><br><br>${webResult}<br><br><small>Source: Wikipedia</small>`;
        }
      }
      const staticAns = getStaticAnswer(query);
      if (staticAns) return staticAns;
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      return `🤖 I couldn't find a specific answer online. You can try searching Google: <a href="${searchUrl}" target="_blank" style="color:var(--accent);">${query}</a>`;
    }
  
    // ----- Full-page AI -----
    window.sendAIMessage = function() {
      const input = document.getElementById('aiInput');
      const text = input.value.trim();
      if (!text) return;
      const messagesContainer = document.getElementById('aiMessages');
      const sendBtn = document.getElementById('aiSendBtn');
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMsg = document.createElement('div');
      userMsg.className = 'ai-message user';
      userMsg.innerHTML = `${text} <span class="msg-time">${timeStr}</span>`;
      messagesContainer.appendChild(userMsg);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
      input.value = '';
      sendBtn.disabled = true;
  
      const typingDiv = document.createElement('div');
      typingDiv.className = 'ai-message bot';
      typingDiv.id = 'typingIndicator';
      typingDiv.innerHTML = `<div class="typing-indicator"><span></span><span></span><span></span></div>`;
      messagesContainer.appendChild(typingDiv);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
  
      generateAIResponseAsync(text).then(response => {
        typingDiv.remove();
        const botMsg = document.createElement('div');
        botMsg.className = 'ai-message bot';
        const now2 = new Date();
        const timeStr2 = now2.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        botMsg.innerHTML = `${response} <span class="msg-time">${timeStr2}</span>`;
        messagesContainer.appendChild(botMsg);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        sendBtn.disabled = false;
      });
    };
  
    document.getElementById('aiInput').addEventListener('keypress', function(e) { if (e.key === 'Enter') window.sendAIMessage(); });
    window.askAI = function(query) { document.getElementById('aiInput').value = query; window.sendAIMessage(); };
    window.searchOnGoogleAI = function() {
      const input = document.getElementById('aiInput');
      const query = input.value.trim();
      if (!query) { alert('Enter a search term.'); return; }
      window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}+car`, '_blank');
    };
    document.getElementById('aiGoogleBtn').addEventListener('click', window.searchOnGoogleAI);
  
    // ============================================================
    // 3. AI CHAT PANEL (side panel with web search)
    // ============================================================
    const panel = document.getElementById('aiPanel');
    const overlay = document.getElementById('aiPanelOverlay');
    const panelMessages = document.getElementById('aiPanelMessages');
    const panelInput = document.getElementById('aiPanelInput');
    const panelSendBtn = document.getElementById('aiPanelSendBtn');
    const panelClose = document.getElementById('aiPanelClose');
    const floatBtn = document.getElementById('aiFloatingButton');
  
    function getPanelHistory() {
      const key = `carDic_${currentUser}_aiPanelHistory`;
      const stored = localStorage.getItem(key);
      if (stored) {
        try { return JSON.parse(stored); } catch(e) { return []; }
      }
      return [];
    }
  
    function savePanelHistory(history) {
      const key = `carDic_${currentUser}_aiPanelHistory`;
      localStorage.setItem(key, JSON.stringify(history));
    }
  
    function renderPanelMessages(history) {
      panelMessages.innerHTML = '';
      if (history.length === 0) {
        const welcome = document.createElement('div');
        welcome.className = 'ai-msg bot';
        welcome.innerHTML = `👋 Hi! I automatically search Google for the best answer. Ask me anything about cars! <span class="msg-time">Just now</span>`;
        panelMessages.appendChild(welcome);
        return;
      }
      history.forEach(msg => {
        const div = document.createElement('div');
        div.className = `ai-msg ${msg.role}`;
        div.innerHTML = `${msg.content} <span class="msg-time">${msg.time || ''}</span>`;
        panelMessages.appendChild(div);
      });
      panelMessages.scrollTop = panelMessages.scrollHeight;
    }
  
    function addPanelMessage(role, content) {
      const history = getPanelHistory();
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      history.push({ role, content, time: timeStr });
      savePanelHistory(history);
      renderPanelMessages(history);
    }
  
    window.sendPanelMessage = async function(forcedText) {
      const text = (forcedText || panelInput.value).trim();
      if (!text) return;
      panelInput.value = '';
      panelSendBtn.disabled = true;
  
      addPanelMessage('user', text);
  
      const typingDiv = document.createElement('div');
      typingDiv.className = 'typing-indicator';
      typingDiv.innerHTML = `<span></span><span></span><span></span>`;
      panelMessages.appendChild(typingDiv);
      panelMessages.scrollTop = panelMessages.scrollHeight;
  
      const response = await generateAIResponseAsync(text);
      typingDiv.remove();
      addPanelMessage('bot', response);
      panelSendBtn.disabled = false;
      panelInput.focus();
    };
  
    function openPanel() {
      panel.classList.add('open');
      overlay.classList.add('open');
      setTimeout(() => panelInput.focus(), 300);
      renderPanelMessages(getPanelHistory());
    }
  
    function closePanel() {
      panel.classList.remove('open');
      overlay.classList.remove('open');
    }
  
    floatBtn.addEventListener('click', openPanel);
    panelClose.addEventListener('click', closePanel);
    overlay.addEventListener('click', closePanel);
  
    panelInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') window.sendPanelMessage();
    });
    panelSendBtn.addEventListener('click', function() { window.sendPanelMessage(); });
  
    // ============================================================
    // 4. USERS (localStorage fallback)
    // ============================================================
    const users = JSON.parse(localStorage.getItem('carDicUsers')) || {};
    function saveUsers() { localStorage.setItem('carDicUsers', JSON.stringify(users)); }
  
    // ============================================================
    // 5. NOTIFICATIONS
    // ============================================================
    function getUserKey(key) { return `carDic_${currentUser}_${key}`; }
    let notifications = JSON.parse(localStorage.getItem(getUserKey('notifications'))) || [];
    let notifIdCounter = notifications.length > 0 ? Math.max(...notifications.map(n => n.id)) + 1 : 1;
  
    function saveNotifications() {
      localStorage.setItem(getUserKey('notifications'), JSON.stringify(notifications));
      updateNotifUI();
    }
    function addNotification(type, title, message, link = '#', from = 'system') {
      const notif = { id: notifIdCounter++, type, title, message, link, from, time: new Date().toLocaleString(), read: false };
      notifications.unshift(notif);
      if (notifications.length > 50) notifications.pop();
      saveNotifications();
      return notif;
    }
  
    function updateNotifUI() {
      const unread = notifications.filter(n => !n.read).length;
      const dot = document.getElementById('notifDot');
      const list = document.getElementById('notifList');
      dot.classList.toggle('active', unread > 0);
      const msgUnread = notifications.filter(n => n.type === 'message' && !n.read).length;
      document.getElementById('msgNavBadge').textContent = msgUnread > 0 ? msgUnread : '0';
      document.getElementById('msgNavBadge').style.display = msgUnread > 0 ? 'inline-block' : 'none';
      const meetUnread = notifications.filter(n => (n.type === 'meet' || n.type === 'meet_join') && !n.read).length;
      document.getElementById('meetNavBadge').textContent = meetUnread > 0 ? meetUnread : '0';
      document.getElementById('meetNavBadge').style.display = meetUnread > 0 ? 'inline-block' : 'none';
      const raceUnread = notifications.filter(n => n.type === 'race' && !n.read).length;
      document.getElementById('raceNavBadge').textContent = raceUnread > 0 ? raceUnread : '0';
      document.getElementById('raceNavBadge').style.display = raceUnread > 0 ? 'inline-block' : 'none';
      const videoUnread = notifications.filter(n => n.type === 'video' && !n.read).length;
      document.getElementById('videoNavBadge').textContent = videoUnread > 0 ? videoUnread : '0';
      document.getElementById('videoNavBadge').style.display = videoUnread > 0 ? 'inline-block' : 'none';
      if (notifications.length === 0) {
        list.innerHTML = `<div class="notif-empty"><i class="fas fa-bell-slash"></i><p>No notifications</p></div>`;
        return;
      }
      list.innerHTML = notifications.slice(0, 20).map(n => `
        <div class="notif-item ${n.read ? '' : 'unread'}" data-id="${n.id}">
          <div class="notif-icon"><i class="fas fa-bell"></i></div>
          <div class="notif-content">
            <div class="notif-text"><strong>${n.title}</strong> ${n.message}</div>
            <div class="notif-time">${n.time}</div>
          </div>
        </div>
      `).join('');
      list.querySelectorAll('.notif-item').forEach(el => {
        el.addEventListener('click', function() {
          const id = parseInt(this.dataset.id);
          const notif = notifications.find(n => n.id === id);
          if (notif) { notif.read = true; saveNotifications(); }
          const link = notifications.find(n => n.id === id)?.link;
          if (link && link !== '#') {
            const view = link.replace('#', '');
            const navLink = document.querySelector(`.nav-links a[data-view="${view}"]`);
            if (navLink) navLink.click();
          }
        });
      });
    }
  
    const notifBell = document.getElementById('notifBell');
    const notifDropdown = document.getElementById('notifDropdown');
    notifBell.addEventListener('click', function(e) { e.stopPropagation(); notifDropdown.classList.toggle('open'); });
    document.addEventListener('click', () => notifDropdown.classList.remove('open'));
    notifDropdown.addEventListener('click', e => e.stopPropagation());
    document.getElementById('markAllRead').addEventListener('click', function() {
      notifications.forEach(n => n.read = true);
      saveNotifications();
    });
  
    // ============================================================
    // 6. THEME TOGGLE
    // ============================================================
    const themeToggle = document.getElementById('themeToggle');
    const body = document.body;
    if (localStorage.getItem('carDicTheme') === 'dark') {
      body.classList.add('dark');
      themeToggle.innerHTML = '<i class="fas fa-sun"></i> <span>Light</span>';
    }
    themeToggle.addEventListener('click', function() {
      body.classList.toggle('dark');
      const isDark = body.classList.contains('dark');
      localStorage.setItem('carDicTheme', isDark ? 'dark' : 'light');
      themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i> <span>Light</span>' : '<i class="fas fa-moon"></i> <span>Theme</span>';
    });
  
    // ============================================================
    // 7. NAVIGATION
    // ============================================================
    const feedView = document.getElementById('feedView');
    const garageView = document.getElementById('garageView');
    const showcaseView = document.getElementById('showcaseView');
    const messagesView = document.getElementById('messagesView');
    const meetsView = document.getElementById('meetsView');
    const racesView = document.getElementById('racesView');
    const videosView = document.getElementById('videosView');
    const searchView = document.getElementById('searchView');
    const aiView = document.getElementById('aiView');
    const settingsView = document.getElementById('settingsView');
    const navLinks = document.querySelectorAll('.nav-links a[data-view]');
  
    navLinks.forEach(link => {
      link.addEventListener('click', function(e) {
        e.preventDefault();
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');
        const view = this.dataset.view;
        feedView.classList.remove('active');
        garageView.classList.remove('active');
        showcaseView.classList.remove('active');
        messagesView.classList.remove('active');
        meetsView.classList.remove('active');
        racesView.classList.remove('active');
        videosView.classList.remove('active');
        searchView.classList.remove('active');
        aiView.classList.remove('active');
        settingsView.classList.remove('active');
        if (view === 'feed') feedView.classList.add('active');
        else if (view === 'garage') { garageView.classList.add('active'); renderGarage(); }
        else if (view === 'showcase') { showcaseView.classList.add('active'); renderShowcase(); }
        else if (view === 'messages') { messagesView.classList.add('active'); renderMessages(); }
        else if (view === 'meets') { meetsView.classList.add('active'); renderMeets(); }
        else if (view === 'races') { racesView.classList.add('active'); renderRaces(currentFilter); }
        else if (view === 'videos') { videosView.classList.add('active'); renderVideos(); }
        else if (view === 'search') { searchView.classList.add('active'); }
        else if (view === 'ai') { aiView.classList.add('active'); }
        else if (view === 'settings') { settingsView.classList.add('active'); applySettings(); }
      });
    });
  
    // ============================================================
    // 8. GARAGE
    // ============================================================
    let cars = JSON.parse(localStorage.getItem(getUserKey('garage'))) || [];
  
    function saveCars() {
      localStorage.setItem(getUserKey('garage'), JSON.stringify(cars));
      if (USE_SUPABASE && supabaseUser) {
        const userCars = cars.map(c => ({ ...c, user_id: supabaseUser.id }));
        supabase.from('cars').delete().eq('user_id', supabaseUser.id).then(() => {
          if (userCars.length > 0) supabase.from('cars').insert(userCars).then(() => {});
        });
      }
    }
  
    async function loadGarage() {
      if (USE_SUPABASE && supabaseUser) {
        const { data, error } = await supabase.from('cars').select('*').eq('user_id', supabaseUser.id);
        if (!error && data) {
          cars = data.map(c => ({ name: c.name, year: c.year, engine: c.engine, specs: c.specs, image: c.image_url, id: c.id }));
          localStorage.setItem(getUserKey('garage'), JSON.stringify(cars));
          renderGarage();
        }
      } else {
        cars = JSON.parse(localStorage.getItem(getUserKey('garage'))) || [];
        renderGarage();
      }
    }
  
    function renderGarage() {
      const grid = document.getElementById('garageGrid');
      const empty = document.getElementById('emptyGarage');
      grid.innerHTML = '';
      if (cars.length === 0) { empty.style.display = 'block'; return; }
      empty.style.display = 'none';
      cars.forEach((car, index) => {
        const card = document.createElement('div');
        card.className = 'garage-card';
        const imageHtml = car.image ? `<img src="${car.image}" alt="${car.name}">` : `<i class="fas fa-car" style="font-size:4rem;"></i>`;
        card.innerHTML = `
          <div class="car-image">${imageHtml}</div>
          <div class="car-name">${car.name}</div>
          <div class="car-detail">${car.year ? car.year + ' · ' : ''}${car.engine || ''}</div>
          <div class="car-specs">
            ${car.specs ? `<span>${car.specs.substring(0, 40)}${car.specs.length > 40 ? '...' : ''}</span>` : ''}
          </div>
          <div class="car-actions">
            <button class="delete-car" data-index="${index}"><i class="fas fa-trash-alt"></i> Remove</button>
            <button class="submit-showcase-btn" data-index="${index}"><i class="fas fa-star"></i> Submit to Showcase</button>
            <button><i class="fas fa-share-alt"></i> Share</button>
          </div>
        `;
        grid.appendChild(card);
      });
      document.querySelectorAll('.delete-car').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          if (confirm(`Remove "${cars[idx].name}"?`)) {
            cars.splice(idx, 1);
            saveCars();
            renderGarage();
          }
        });
      });
      document.querySelectorAll('.submit-showcase-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          const car = cars[idx];
          if (!car) return;
          submitToShowcase(car);
        });
      });
    }
  
    // ============================================================
    // 9. SHOWCASE
    // ============================================================
    async function submitToShowcase(car) {
      const currentMonth = new Date().toISOString().slice(0, 7);
      if (USE_SUPABASE && supabaseUser) {
        const { data, error } = await supabase.from('showcase').select('*').eq('user_id', supabaseUser.id).eq('car_name', car.name).eq('month', currentMonth);
        if (data && data.length > 0) { alert('You already submitted this car this month!'); return; }
        const { error: insertError } = await supabase.from('showcase').insert({
          user_id: supabaseUser.id,
          car_name: car.name,
          specs: car.specs || '',
          image_url: car.image || '',
          votes: 0,
          voters: [],
          month: currentMonth
        });
        if (!insertError) {
          addNotification('system', 'Submitted to Showcase', `${car.name} is now in the Showcase!`, '#showcase');
          alert(`${car.name} submitted to the showcase!`);
          renderShowcase();
        } else alert('Error submitting.');
      } else {
        const showcase = JSON.parse(localStorage.getItem('carDic_showcase')) || [];
        if (showcase.find(c => c.owner === currentUser && c.carName === car.name && c.month === currentMonth)) {
          alert('You already submitted this car this month!');
          return;
        }
        showcase.push({
          id: Date.now(),
          carName: car.name,
          owner: currentUser,
          image: car.image || '',
          specs: car.specs || '',
          year: car.year || '',
          engine: car.engine || '',
          votes: 0,
          voters: [],
          month: currentMonth
        });
        localStorage.setItem('carDic_showcase', JSON.stringify(showcase));
        addNotification('system', 'Submitted to Showcase', `${car.name} is now in the Showcase!`, '#showcase');
        alert(`${car.name} submitted to the showcase!`);
        renderShowcase();
      }
    }
  
    async function renderShowcase() {
      const grid = document.getElementById('showcaseGrid');
      const cotmContainer = document.getElementById('cotmContainer');
      const pastContainer = document.getElementById('pastWinnersContainer');
      const currentMonth = new Date().toISOString().slice(0, 7);
      grid.innerHTML = '';
      cotmContainer.innerHTML = '';
      pastContainer.innerHTML = '';
  
      let showcase = [];
      if (USE_SUPABASE) {
        const { data, error } = await supabase.from('showcase').select('*').order('votes', { ascending: false });
        if (!error && data) showcase = data;
        const { data: pastData, error: pastError } = await supabase.from('past_winners').select('*').order('month', { ascending: false });
        if (!pastError && pastData && pastData.length > 0) {
          renderPastWinners(pastData);
        }
      } else {
        showcase = JSON.parse(localStorage.getItem('carDic_showcase')) || [];
        showcase.sort((a, b) => b.votes - a.votes);
        const pastWinners = JSON.parse(localStorage.getItem('carDic_pastWinners')) || [];
        if (pastWinners.length > 0) renderPastWinners(pastWinners);
      }
  
      const currentMonthItems = showcase.filter(item => (item.month || new Date().toISOString().slice(0, 7)) === currentMonth);
      const sorted = [...currentMonthItems].sort((a, b) => b.votes - a.votes);
  
      if (sorted.length > 0 && sorted[0].votes > 0) {
        const top = sorted[0];
        const imageHtml = top.image_url || top.image ? `<img src="${top.image_url || top.image}" alt="${top.car_name || top.carName}">` : `<i class="fas fa-car" style="font-size:3rem;"></i>`;
        cotmContainer.innerHTML = `
          <div class="cotm-banner">
            <div class="cotm-image">${imageHtml}</div>
            <div class="cotm-info">
              <div class="cotm-badge">🏆 Car of the Month</div>
              <h3>${top.car_name || top.carName}</h3>
              <div class="cotm-sub"><i class="fas fa-user"></i> ${top.owner || 'Anonymous'} · ${new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</div>
            </div>
            <div class="cotm-votes">⭐ ${top.votes || 0} votes</div>
          </div>
        `;
      } else {
        cotmContainer.innerHTML = `
          <div class="cotm-banner" style="background:var(--bg-card); border-color:var(--border-light);">
            <div style="padding:12px 0; color:var(--text-muted);">No cars have been voted on this month. Be the first!</div>
          </div>
        `;
      }
  
      if (sorted.length === 0) {
        grid.innerHTML = `<div class="empty-showcase"><i class="fas fa-star"></i><h3>No cars in the showcase this month</h3><p>Go to your Garage and submit your best ride!</p></div>`;
      } else {
        sorted.forEach((item, idx) => {
          const card = document.createElement('div');
          card.className = 'showcase-card';
          const imageHtml = item.image_url || item.image ? `<img src="${item.image_url || item.image}" alt="${item.car_name || item.carName}">` : `<i class="fas fa-car" style="font-size:4rem;"></i>`;
          const hasVoted = item.voters && item.voters.includes(currentUser);
          const isTop = idx === 0 && sorted.length > 1;
          card.innerHTML = `
            ${isTop ? '<div class="top-badge">🏆 Top Voted</div>' : ''}
            <div class="showcase-image">${imageHtml}</div>
            <div class="showcase-name">${item.car_name || item.carName}</div>
            <div class="showcase-owner"><i class="fas fa-user"></i> ${item.owner || 'Anonymous'}</div>
            ${item.specs ? `<div class="showcase-specs">${item.specs}</div>` : ''}
            <div class="showcase-votes">
              <span class="vote-count">⭐ ${item.votes || 0}</span>
              <button class="vote-btn ${hasVoted ? 'upvoted' : ''}" data-id="${item.id}">
                <i class="fas ${hasVoted ? 'fa-thumbs-up' : 'fa-thumbs-up'}"></i> ${hasVoted ? 'Voted' : 'Upvote'}
              </button>
            </div>
          `;
          grid.appendChild(card);
        });
      }
  
      document.querySelectorAll('.vote-btn').forEach(btn => {
        btn.addEventListener('click', async function() {
          const id = this.dataset.id;
          if (USE_SUPABASE) {
            const { data, error } = await supabase.from('showcase').select('*').eq('id', id);
            if (error || !data || data.length === 0) return;
            const item = data[0];
            if (item.voters && item.voters.includes(currentUser)) { alert('You already voted!'); return; }
            const newVoters = item.voters ? [...item.voters, currentUser] : [currentUser];
            const newVotes = (item.votes || 0) + 1;
            await supabase.from('showcase').update({ votes: newVotes, voters: newVoters }).eq('id', id);
            renderShowcase();
            addNotification('system', 'Showcase Vote', `You upvoted "${item.car_name}"!`);
          } else {
            const showcase = JSON.parse(localStorage.getItem('carDic_showcase')) || [];
            const item = showcase.find(c => c.id == id);
            if (!item) return;
            if (item.voters && item.voters.includes(currentUser)) { alert('You already voted!'); return; }
            item.votes = (item.votes || 0) + 1;
            if (!item.voters) item.voters = [];
            item.voters.push(currentUser);
            localStorage.setItem('carDic_showcase', JSON.stringify(showcase));
            renderShowcase();
            addNotification('system', 'Showcase Vote', `You upvoted "${item.carName}"!`);
          }
        });
      });
    }
  
    function renderPastWinners(winners) {
      const pastContainer = document.getElementById('pastWinnersContainer');
      if (!winners || winners.length === 0) { pastContainer.innerHTML = ''; return; }
      let html = `<div class="past-winners"><h3><i class="fas fa-trophy" style="color:#f5a623;"></i> Past Winners</h3>`;
      winners.slice(0, 6).forEach(w => {
        const monthName = new Date(w.month + '-01').toLocaleString('default', { month: 'long', year: 'numeric' });
        html += `
          <div class="winner-item">
            <span class="winner-month">${monthName}</span>
            <span class="winner-car">${w.car_name || w.carName} <span style="font-size:0.8rem; color:var(--text-muted);">by ${w.owner || 'Anonymous'}</span></span>
            <span class="winner-votes">⭐ ${w.votes || 0} votes</span>
          </div>
        `;
      });
      html += `</div>`;
      pastContainer.innerHTML = html;
    }
  
    // Add Car Modal
    const carModal = document.getElementById('addCarModal');
    const addCarBtn = document.getElementById('addCarBtn');
    const closeCarModal = document.getElementById('closeCarModal');
    const carForm = document.getElementById('addCarForm');
    const carImageFile = document.getElementById('carImageFile');
    const carImageFileName = document.getElementById('carImageFileName');
    const carImagePreview = document.getElementById('carImagePreview');
    const fileDropZone = document.getElementById('fileDropZone');
    let uploadedImageData = null;
  
    addCarBtn.addEventListener('click', () => carModal.classList.add('active'));
    closeCarModal.addEventListener('click', () => carModal.classList.remove('active'));
    carModal.addEventListener('click', function(e) { if (e.target === this) carModal.classList.remove('active'); });
  
    carImageFile.addEventListener('change', function() {
      if (this.files && this.files[0]) {
        const file = this.files[0];
        carImageFileName.textContent = file.name;
        const reader = new FileReader();
        reader.onload = function(e) {
          uploadedImageData = e.target.result;
          carImagePreview.src = e.target.result;
          carImagePreview.style.display = 'block';
        };
        reader.readAsDataURL(file);
      }
    });
  
    fileDropZone.addEventListener('dragover', function(e) { e.preventDefault(); this.style.borderColor = 'var(--accent)'; });
    fileDropZone.addEventListener('dragleave', function(e) { e.preventDefault(); this.style.borderColor = ''; });
    fileDropZone.addEventListener('drop', function(e) {
      e.preventDefault();
      this.style.borderColor = '';
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        const file = e.dataTransfer.files[0];
        if (file.type.startsWith('image/')) {
          carImageFile.files = e.dataTransfer.files;
          carImageFileName.textContent = file.name;
          const reader = new FileReader();
          reader.onload = function(ev) {
            uploadedImageData = ev.target.result;
            carImagePreview.src = ev.target.result;
            carImagePreview.style.display = 'block';
          };
          reader.readAsDataURL(file);
        } else alert('Please drop an image.');
      }
    });
    fileDropZone.addEventListener('click', function() { carImageFile.click(); });
  
    carForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const name = document.getElementById('carName').value.trim();
      if (!name) { alert('Car name is required!'); return; }
      const year = document.getElementById('carYear').value.trim();
      const engine = document.getElementById('carEngine').value.trim();
      const specs = document.getElementById('carSpecs').value.trim();
      const image = uploadedImageData || '';
      cars.unshift({ name, year, engine, specs, image });
      saveCars();
      renderGarage();
      carForm.reset();
      carImageFileName.textContent = 'No file selected';
      carImagePreview.style.display = 'none';
      uploadedImageData = null;
      carImageFile.value = '';
      carModal.classList.remove('active');
      addNotification('system', 'New Car Added', `${name} is now in your garage!`);
      document.querySelector('.nav-links a[data-view="garage"]')?.click();
    });
  
    // ============================================================
    // 10. MEETS
    // ============================================================
    let meets = JSON.parse(localStorage.getItem(getUserKey('meets'))) || [];
  
    function saveMeets() {
      localStorage.setItem(getUserKey('meets'), JSON.stringify(meets));
      if (USE_SUPABASE && supabaseUser) {
        const meetsForDb = meets.map(m => ({ ...m, user_id: supabaseUser.id }));
        supabase.from('meets').delete().eq('user_id', supabaseUser.id).then(() => {
          if (meetsForDb.length > 0) supabase.from('meets').insert(meetsForDb).then(() => {});
        });
      }
    }
  
    async function loadMeets() {
      if (USE_SUPABASE && supabaseUser) {
        const { data, error } = await supabase.from('meets').select('*').eq('user_id', supabaseUser.id);
        if (!error && data) {
          meets = data.map(m => ({ ...m, id: m.id }));
          localStorage.setItem(getUserKey('meets'), JSON.stringify(meets));
          renderMeets();
        }
      } else {
        meets = JSON.parse(localStorage.getItem(getUserKey('meets'))) || [];
        renderMeets();
      }
    }
  
    function renderMeets() {
      const grid = document.getElementById('meetsGrid');
      const empty = document.getElementById('emptyMeets');
      const sidebarUpcoming = document.getElementById('upcomingMeetsSidebar');
      grid.innerHTML = '';
      if (meets.length === 0) { empty.style.display = 'block'; sidebarUpcoming.innerHTML = '<p style="color:var(--text-muted); font-size:0.9rem;">No meets scheduled</p>'; return; }
      empty.style.display = 'none';
      const sorted = [...meets].sort((a, b) => new Date(a.date + ' ' + a.time) - new Date(b.date + ' ' + b.time));
      const upcoming = sorted.slice(0, 3);
      sidebarUpcoming.innerHTML = upcoming.map(m => `
        <div style="display:flex; gap:10px; align-items:center; margin-bottom:10px; padding:6px 10px; background:var(--bg-input); border-radius:16px;">
          <div style="background:var(--accent); color:white; padding:4px 10px; border-radius:40px; font-weight:600; font-size:0.7rem;">${new Date(m.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
          <div><strong style="font-size:0.85rem;">${m.title}</strong><br><span class="text-muted" style="font-size:0.7rem;">${m.location}</span></div>
        </div>
      `).join('') || '<p style="color:var(--text-muted); font-size:0.9rem;">No meets scheduled</p>';
  
      sorted.forEach((meet, index) => {
        const card = document.createElement('div');
        card.className = 'meet-card';
        const imageHtml = meet.image ? `<img src="${meet.image}" alt="${meet.title}">` : `<i class="fas fa-flag-checkered" style="font-size:4rem;"></i>`;
        const attendees = meet.attendees || [];
        const attendeeCount = Array.isArray(attendees) ? attendees.length : 0;
        const isJoined = Array.isArray(attendees) && attendees.includes(currentUser);
        const isOwner = meet.owner === currentUser;
        const dateStr = new Date(meet.date + 'T' + meet.time);
        const formattedDate = dateStr.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const formattedTime = dateStr.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        const isNotified = meet.notify_users && meet.notify_users.includes(currentUser);
  
        let attendeesHtml = '';
        if (Array.isArray(attendees) && attendees.length > 0) {
          attendees.slice(0, 5).forEach(user => {
            attendeesHtml += `<div class="attendee-avatar">${user.charAt(0).toUpperCase()}</div>`;
          });
          if (attendees.length > 5) {
            attendeesHtml += `<span class="attendee-count">+${attendees.length - 5}</span>`;
          }
        }
  
        card.innerHTML = `
          <div class="meet-image">${imageHtml}</div>
          <div class="meet-title">${meet.title}</div>
          <div class="meet-detail"><i class="fas fa-calendar-alt"></i> ${formattedDate} at ${formattedTime}</div>
          <div class="meet-detail"><i class="fas fa-map-marker-alt"></i> ${meet.location}</div>
          ${meet.description ? `<div class="meet-desc">${meet.description}</div>` : ''}
          <div class="meet-attendees">
            ${attendeesHtml || '<span class="text-muted">No attendees yet</span>'}
            <span class="attendee-count">${attendeeCount} attending</span>
          </div>
          <div class="meet-actions">
            ${isOwner ? `<button class="delete-meet" data-index="${index}"><i class="fas fa-trash-alt"></i> Cancel</button>` : ''}
            <button class="join-meet ${isJoined ? 'joined' : ''}" data-index="${index}">
              <i class="fas ${isJoined ? 'fa-check' : 'fa-user-plus'}"></i> ${isJoined ? 'Joined' : 'Join'}
            </button>
            <button class="map-btn" data-index="${index}"><i class="fas fa-map-marked-alt"></i> Show Map</button>
            <button class="notify-btn ${isNotified ? 'active' : ''}" data-index="${index}">
              <i class="fas ${isNotified ? 'fa-bell' : 'fa-bell-slash'}"></i> ${isNotified ? 'Remind' : 'Notify'}
            </button>
            <button><i class="fas fa-share-alt"></i> Share</button>
          </div>
          <div class="meet-map" id="map_${index}">
            <iframe src="https://www.google.com/maps?q=${encodeURIComponent(meet.location)}&output=embed" allowfullscreen loading="lazy"></iframe>
            <a href="https://www.google.com/maps?q=${encodeURIComponent(meet.location)}" target="_blank" style="display:block; text-align:center; padding:6px; font-size:0.8rem; color:var(--accent);">Open in Google Maps</a>
          </div>
        `;
        grid.appendChild(card);
      });
  
      document.querySelectorAll('.join-meet').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          const meet = meets[idx];
          if (!meet) return;
          if (!Array.isArray(meet.attendees)) meet.attendees = [];
          if (this.classList.contains('joined')) {
            meet.attendees = meet.attendees.filter(u => u !== currentUser);
            this.classList.remove('joined');
            this.innerHTML = '<i class="fas fa-user-plus"></i> Join';
          } else {
            if (!meet.attendees.includes(currentUser)) meet.attendees.push(currentUser);
            this.classList.add('joined');
            this.innerHTML = '<i class="fas fa-check"></i> Joined';
            addNotification('meet_join', 'Meet Joined', `You joined "${meet.title}"`, '#meets');
          }
          saveMeets();
          renderMeets();
        });
      });
  
      document.querySelectorAll('.delete-meet').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          if (confirm(`Cancel "${meets[idx].title}"?`)) {
            const title = meets[idx].title;
            meets.splice(idx, 1);
            saveMeets();
            renderMeets();
            addNotification('system', 'Meet Cancelled', `"${title}" was cancelled`);
          }
        });
      });
  
      document.querySelectorAll('.map-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          const mapDiv = document.getElementById(`map_${idx}`);
          mapDiv.classList.toggle('active');
        });
      });
  
      document.querySelectorAll('.notify-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          const meet = meets[idx];
          if (!meet) return;
          if (!meet.notify_users) meet.notify_users = [];
          if (this.classList.contains('active')) {
            meet.notify_users = meet.notify_users.filter(u => u !== currentUser);
            this.classList.remove('active');
            this.innerHTML = '<i class="fas fa-bell-slash"></i> Notify';
            addNotification('system', 'Reminder removed', `No longer reminding for "${meet.title}"`);
          } else {
            if (!meet.notify_users.includes(currentUser)) meet.notify_users.push(currentUser);
            this.classList.add('active');
            this.innerHTML = '<i class="fas fa-bell"></i> Remind';
            addNotification('meet', 'Reminder set', `You will be notified 1 hour before "${meet.title}"`, '#meets');
            const meetTime = new Date(meet.date + 'T' + meet.time);
            const now = new Date();
            const diff = meetTime - now;
            if (diff > 0 && Notification.permission === 'granted') {
              setTimeout(() => {
                new Notification(`📅 Meet starting soon: ${meet.title}`, {
                  body: `At ${meet.location} – ${meetTime.toLocaleString()}`,
                  icon: 'https://img.icons8.com/color/48/000000/calendar--v1.png'
                });
              }, diff - 3600000);
            }
          }
          saveMeets();
          renderMeets();
        });
      });
    }
  
    const meetModal = document.getElementById('createMeetModal');
    const createMeetBtn = document.getElementById('createMeetBtn');
    const closeMeetModal = document.getElementById('closeMeetModal');
    const meetForm = document.getElementById('createMeetForm');
    createMeetBtn.addEventListener('click', () => meetModal.classList.add('active'));
    closeMeetModal.addEventListener('click', () => meetModal.classList.remove('active'));
    meetModal.addEventListener('click', function(e) { if (e.target === this) meetModal.classList.remove('active'); });
    meetForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const title = document.getElementById('meetTitle').value.trim();
      const date = document.getElementById('meetDate').value;
      const time = document.getElementById('meetTime').value;
      const location = document.getElementById('meetLocation').value.trim();
      if (!title || !date || !time || !location) { alert('Fill in all fields!'); return; }
      meets.unshift({
        title, date, time, location,
        description: document.getElementById('meetDesc').value.trim(),
        image: document.getElementById('meetImage').value.trim(),
        attendees: [currentUser],
        owner: currentUser,
        notify_users: []
      });
      saveMeets();
      renderMeets();
      meetForm.reset();
      meetModal.classList.remove('active');
      addNotification('meet', 'Meet Hosted', `You created "${title}"`, '#meets');
      document.querySelector('.nav-links a[data-view="meets"]')?.click();
    });
  
    // ============================================================
    // 11. MESSAGES
    // ============================================================
    const contacts = [
      { id: 'mike', name: 'Mike_K', avatar: 'MK', online: true, unread: 0 },
      { id: 'ari', name: 'Ari_RS', avatar: 'AR', online: true, unread: 0 },
      { id: 'chris', name: 'Chris_P', avatar: 'CP', online: false, unread: 0 }
    ];
    let messages = JSON.parse(localStorage.getItem(getUserKey('messages'))) || {
      mike: [{ from: 'mike', text: 'Hey! Love your E30 build!', time: '2:30 PM', type: 'text' }],
      ari: [{ from: 'ari', text: 'Spotted a clean RX7 today!', time: '1:15 PM', type: 'text' }],
      chris: [{ from: 'chris', text: 'Going to the track this weekend?', time: '11:20 AM', type: 'text' }]
    };
    function saveMessages() { localStorage.setItem(getUserKey('messages'), JSON.stringify(messages)); }
    let currentContact = null;
    let msgFile = null;
    const msgFileInput = document.getElementById('msgFileInput');
    const msgFileBtn = document.getElementById('msgFileBtn');
  
    msgFileInput.addEventListener('change', function() {
      if (this.files && this.files[0]) {
        msgFile = this.files[0];
        msgFileBtn.innerHTML = '<i class="fas fa-check-circle" style="color:var(--accent);"></i>';
        setTimeout(() => { msgFileBtn.innerHTML = '<i class="fas fa-paperclip"></i>'; }, 3000);
      }
    });
  
    function renderMessages() {
      const list = document.getElementById('contactList');
      let totalUnread = 0;
      list.innerHTML = '';
      contacts.forEach(contact => {
        const msgs = messages[contact.id] || [];
        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
        let lastText = 'No messages yet';
        if (lastMsg) lastText = lastMsg.type === 'file' ? '📎 File' : lastMsg.text;
        const unread = contact.unread || 0;
        totalUnread += unread;
        const div = document.createElement('div');
        div.className = 'msg-contact' + (currentContact === contact.id ? ' active' : '');
        div.dataset.contact = contact.id;
        div.innerHTML = `
          <div class="contact-avatar">${contact.avatar}</div>
          <div class="contact-info">
            <div class="contact-name">${contact.name}</div>
            <div class="contact-last">${lastText.substring(0, 30)}</div>
          </div>
          ${unread > 0 ? `<span class="contact-unread">${unread}</span>` : ''}
        `;
        div.addEventListener('click', function() {
          currentContact = this.dataset.contact;
          const c = contacts.find(x => x.id === currentContact);
          if (c) c.unread = 0;
          renderMessages();
          openChat(currentContact);
        });
        list.appendChild(div);
      });
      document.getElementById('msgNavBadge').textContent = totalUnread > 0 ? totalUnread : '0';
      document.getElementById('msgNavBadge').style.display = totalUnread > 0 ? 'inline-block' : 'none';
      if (currentContact) openChat(currentContact);
    }
  
    function openChat(contactId) {
      const contact = contacts.find(c => c.id === contactId);
      if (!contact) return;
      const msgs = messages[contactId] || [];
      document.getElementById('chatName').textContent = contact.name;
      document.getElementById('chatStatus').textContent = contact.online ? 'online' : 'offline';
      document.querySelector('.chat-avatar').textContent = contact.avatar;
      const container = document.getElementById('msgMessages');
      container.innerHTML = '';
      if (msgs.length === 0) {
        container.innerHTML = `<div class="msg-empty"><i class="fas fa-comment-dots"></i><p>No messages yet.</p></div>`;
      } else {
        msgs.forEach(msg => {
          const div = document.createElement('div');
          div.className = 'msg-bubble ' + (msg.from === 'me' ? 'self' : 'other');
          let content = msg.text || '';
          if (msg.type === 'file' && msg.fileData) {
            if (msg.fileType && msg.fileType.startsWith('image/')) content = `<img src="${msg.fileData}" alt="${msg.fileName}">`;
            else content = `📎 ${msg.fileName}`;
          }
          div.innerHTML = `${content} <span class="msg-time">${msg.time || 'now'}</span>`;
          container.appendChild(div);
        });
        container.scrollTop = container.scrollHeight;
      }
      document.getElementById('msgInput').disabled = false;
      document.getElementById('msgSendBtn').disabled = false;
    }
  
    function sendMessage() {
      if (!currentContact) { alert('Select a contact!'); return; }
      const input = document.getElementById('msgInput');
      const text = input.value.trim();
      if (!text && !msgFile) { alert('Write something!'); return; }
      if (!messages[currentContact]) messages[currentContact] = [];
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (msgFile) {
        const reader = new FileReader();
        reader.onload = function(e) {
          const msgObj = { from: 'me', time: timeStr, type: 'file', fileData: e.target.result, fileName: msgFile.name, fileType: msgFile.type };
          if (text) msgObj.text = text;
          messages[currentContact].push(msgObj);
          saveMessages();
          input.value = '';
          msgFile = null;
          msgFileInput.value = '';
          document.getElementById('msgFileBtn').innerHTML = '<i class="fas fa-paperclip"></i>';
          openChat(currentContact);
        };
        reader.readAsDataURL(msgFile);
        return;
      }
      messages[currentContact].push({ from: 'me', text, time: timeStr, type: 'text' });
      saveMessages();
      input.value = '';
      openChat(currentContact);
      setTimeout(() => {
        const contact = contacts.find(c => c.id === currentContact);
        if (contact && contact.online) {
          const replies = ['🔥 Awesome!', '👍 Nice!', 'Cool!', 'Tell me more!', 'Great!'];
          const reply = replies[Math.floor(Math.random() * replies.length)];
          messages[currentContact].push({ from: currentContact, text: reply, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), type: 'text' });
          saveMessages();
          if (messagesView.classList.contains('active')) openChat(currentContact);
        }
      }, 800);
    }
  
    document.getElementById('msgSendBtn').addEventListener('click', sendMessage);
    document.getElementById('msgInput').addEventListener('keypress', function(e) { if (e.key === 'Enter') sendMessage(); });
  
    // ============================================================
    // 12. VIDEOS
    // ============================================================
    let videos = JSON.parse(localStorage.getItem(getUserKey('videos'))) || [];
    function saveVideos() { localStorage.setItem(getUserKey('videos'), JSON.stringify(videos)); }
  
    function getEmbedUrl(url) {
      if (!url) return null;
      const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
      if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
      const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
      if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
      return null;
    }
  
    function renderVideos() {
      const grid = document.getElementById('videosGrid');
      grid.innerHTML = '';
      if (videos.length === 0) {
        grid.innerHTML = `<div class="empty-videos"><i class="fas fa-video-slash"></i><h3>No videos uploaded</h3></div>`;
        return;
      }
      videos.forEach((video, index) => {
        const card = document.createElement('div');
        card.className = 'video-card';
        const isOwner = video.uploader === currentUser;
        const embedUrl = getEmbedUrl(video.url);
        card.innerHTML = `
          <div class="video-wrapper">
            ${embedUrl ? `<iframe src="${embedUrl}" allowfullscreen loading="lazy"></iframe>` : `<video controls src="${video.url}"></video>`}
          </div>
          <div class="video-title">${video.title}</div>
          <div class="video-meta">
            <span><i class="fas fa-user"></i> ${video.uploader || 'Anonymous'}</span>
            <span><i class="fas fa-clock"></i> ${video.uploadedAt || 'Just now'}</span>
          </div>
          ${video.description ? `<div class="video-desc">${video.description}</div>` : ''}
          <div class="video-actions">
            <button class="video-like"><i class="far fa-heart"></i> Like</button>
            <button class="video-share"><i class="fas fa-share-alt"></i> Share</button>
            ${isOwner ? `<button class="delete-video" data-index="${index}"><i class="fas fa-trash-alt"></i> Delete</button>` : ''}
          </div>
        `;
        grid.appendChild(card);
      });
      document.querySelectorAll('.delete-video').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          if (confirm(`Delete "${videos[idx].title}"?`)) {
            videos.splice(idx, 1);
            saveVideos();
            renderVideos();
          }
        });
      });
      document.querySelectorAll('.video-like').forEach(btn => {
        btn.addEventListener('click', function() {
          const icon = this.querySelector('i');
          if (icon.classList.contains('far')) {
            icon.classList.remove('far'); icon.classList.add('fas'); icon.style.color = 'var(--accent)';
            this.innerHTML = '<i class="fas fa-heart" style="color:var(--accent);"></i> Liked';
          } else {
            icon.classList.remove('fas'); icon.classList.add('far'); icon.style.color = '';
            this.innerHTML = '<i class="far fa-heart"></i> Like';
          }
        });
      });
    }
  
    const videoModal = document.getElementById('uploadVideoModal');
    const uploadVideoBtn = document.getElementById('uploadVideoBtn');
    const closeVideoModal = document.getElementById('closeVideoModal');
    const videoForm = document.getElementById('uploadVideoForm');
    const videoFileInput = document.getElementById('videoFileInput');
    const videoLinkInput = document.getElementById('videoLinkInput');
    const videoFileName = document.getElementById('videoFileName');
    const videoDropZone = document.getElementById('videoDropZone');
    let videoUploadMode = 'file';
  
    uploadVideoBtn.addEventListener('click', () => videoModal.classList.add('active'));
    closeVideoModal.addEventListener('click', () => videoModal.classList.remove('active'));
    videoModal.addEventListener('click', function(e) { if (e.target === this) videoModal.classList.remove('active'); });
    document.getElementById('videoFileOption').addEventListener('click', function() {
      document.getElementById('videoFileOption').classList.add('active');
      document.getElementById('videoLinkOption').classList.remove('active');
      document.getElementById('videoFileSection').style.display = 'block';
      document.getElementById('videoLinkSection').style.display = 'none';
      videoUploadMode = 'file';
    });
    document.getElementById('videoLinkOption').addEventListener('click', function() {
      document.getElementById('videoLinkOption').classList.add('active');
      document.getElementById('videoFileOption').classList.remove('active');
      document.getElementById('videoFileSection').style.display = 'none';
      document.getElementById('videoLinkSection').style.display = 'block';
      videoUploadMode = 'link';
    });
    videoFileInput.addEventListener('change', function() {
      if (this.files && this.files[0]) {
        videoFileName.textContent = this.files[0].name;
        videoDropZone.style.borderColor = 'var(--accent)';
      }
    });
    videoDropZone.addEventListener('dragover', function(e) { e.preventDefault(); this.style.borderColor = 'var(--accent)'; });
    videoDropZone.addEventListener('dragleave', function(e) { e.preventDefault(); this.style.borderColor = ''; });
    videoDropZone.addEventListener('drop', function(e) {
      e.preventDefault();
      this.style.borderColor = '';
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        videoFileInput.files = e.dataTransfer.files;
        videoFileName.textContent = e.dataTransfer.files[0].name;
        videoDropZone.style.borderColor = 'var(--accent)';
      }
    });
    videoDropZone.addEventListener('click', function() { videoFileInput.click(); });
  
    videoForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const title = document.getElementById('videoTitle').value.trim();
      if (!title) { alert('Enter a title.'); return; }
      let videoUrl = '';
      if (videoUploadMode === 'file') {
        const file = videoFileInput.files[0];
        if (!file) { alert('Select a video file.'); return; }
        videoUrl = URL.createObjectURL(file);
      } else {
        const link = videoLinkInput.value.trim();
        if (!link) { alert('Enter a video link.'); return; }
        videoUrl = link;
      }
      videos.unshift({
        id: Date.now(),
        title,
        description: document.getElementById('videoDesc').value.trim(),
        url: videoUrl,
        type: videoUploadMode,
        uploader: currentUser,
        uploadedAt: new Date().toLocaleDateString()
      });
      saveVideos();
      renderVideos();
      videoForm.reset();
      videoFileName.textContent = 'No file selected';
      videoDropZone.style.borderColor = '';
      videoModal.classList.remove('active');
      addNotification('video', 'Video Uploaded', `"${title}" was shared`, '#videos');
    });
  
    // ============================================================
    // 13. POSTS
    // ============================================================
    const postInput = document.getElementById('postInput');
    const publishBtn = document.getElementById('publishBtn');
    const postsContainer = document.getElementById('postsContainer');
    const fileUpload = document.getElementById('fileUpload');
    let uploadedPostFile = null;
    const samplePosts = [
      { user: 'Mike_K', avatar: 'MK', badge: 'tuner', time: '2h ago', location: 'Nürburgring', tags: ['#e30', '#m52'], text: 'Just finished the engine swap on my E30. M52B28 with ITBs — the sound is pure ❤️.', media: '4 photos · 1 clip', likes: 47, comments: 22, shares: 8 },
      { user: 'Ari_RS', avatar: 'AR', badge: 'pro', time: '5h ago', location: 'Tokyo', tags: ['#rx7', '#rotary'], text: 'Spotted this FD3S in Roppongi. Absolutely pristine Spirit R.', media: '2 photos', likes: 89, comments: 31, shares: 15 },
      { user: 'Chris_P', avatar: 'CP', badge: 'mechanic', time: '8h ago', location: 'LA', tags: ['#mustang', '#foxbody'], text: 'Foxbody love. Just finished a 331 stroker build.', media: '⚙️ dyno sheet', likes: 33, comments: 14, shares: 8 }
    ];
  
    async function loadPosts() {
      if (USE_SUPABASE) {
        const { data, error } = await supabase.from('posts').select('*').order('created_at', { ascending: false });
        if (!error && data) renderPosts(data);
      } else {
        const userPosts = JSON.parse(localStorage.getItem(getUserKey('posts'))) || [];
        const allPosts = [...samplePosts, ...userPosts];
        renderPosts(allPosts);
      }
    }
  
    function renderPosts(allPosts) {
      postsContainer.innerHTML = '';
      allPosts.forEach((p, idx) => {
        const post = document.createElement('div');
        post.className = 'post';
        const isOwner = p.user === currentUser || p.user === 'JD';
        post.innerHTML = `
          <div class="post-header">
            <div class="post-avatar">${p.avatar || 'JD'}</div>
            <div>
              <div class="post-user">${p.user} <span class="post-badge">${p.badge || 'enthusiast'}</span></div>
              <div class="text-muted">${p.time || 'Just now'} · ${p.location || 'Garage'}</div>
            </div>
          </div>
          <div class="post-content">
            ${p.tags ? p.tags.map(t => `<span class="car-tag">${t}</span>`).join(' ') : ''}
            <p>${p.text}</p>
          </div>
          ${p.media ? `<div class="post-media"><i class="fas fa-image"></i> ${p.media}</div>` : ''}
          <div class="post-stats">
            <span class="like-count"><i class="fas fa-heart" style="color:var(--accent);"></i> ${p.likes || 0}</span>
            <span class="comment-count"><i class="fas fa-comment"></i> ${p.comments || 0}</span>
            <span class="share-count"><i class="fas fa-share-alt"></i> ${p.shares || 0}</span>
          </div>
          <div class="post-actions">
            <button class="action-btn like-btn"><i class="far fa-heart"></i> Like</button>
            <button class="action-btn comment-toggle"><i class="far fa-comment"></i> Comment</button>
            <button class="action-btn share-btn"><i class="fas fa-retweet"></i> Share</button>
            <button class="action-btn save-btn"><i class="far fa-bookmark"></i> Save</button>
            ${!isOwner ? `<button class="follow-btn" data-user="${p.user}">+ Follow</button>` : ''}
            ${isOwner ? `<button class="delete-post-btn" data-idx="${idx}" style="color:#d93f21;"><i class="fas fa-trash-alt"></i></button>` : ''}
          </div>
          <div class="comment-section" style="display:none;">
            <div class="comment-input-wrap">
              <input type="text" class="comment-input" placeholder="Write a comment...">
              <button class="comment-submit">Post</button>
            </div>
            <div class="comment-list"></div>
          </div>
        `;
        postsContainer.appendChild(post);
      });
      attachPostEvents();
    }
  
    function attachPostEvents() {
      document.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', function() {
          const icon = this.querySelector('i');
          if (icon.classList.contains('far')) {
            icon.classList.remove('far'); icon.classList.add('fas'); icon.style.color = 'var(--accent)';
            this.innerHTML = '<i class="fas fa-heart" style="color:var(--accent);"></i> Liked';
          } else {
            icon.classList.remove('fas'); icon.classList.add('far'); icon.style.color = '';
            this.innerHTML = '<i class="far fa-heart"></i> Like';
          }
        });
      });
      document.querySelectorAll('.comment-toggle').forEach(btn => {
        btn.addEventListener('click', function() {
          const section = this.closest('.post').querySelector('.comment-section');
          section.style.display = section.style.display === 'none' ? 'block' : 'none';
        });
      });
      document.querySelectorAll('.comment-submit').forEach(btn => {
        btn.addEventListener('click', function() {
          const input = this.closest('.comment-input-wrap').querySelector('.comment-input');
          const text = input.value.trim();
          if (!text) return;
          const list = this.closest('.post').querySelector('.comment-list');
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          list.insertAdjacentHTML('beforeend', `
            <div class="comment-item">
              <div class="comment-avatar">${currentUser.charAt(0)}</div>
              <div class="comment-body">
                <span class="comment-user">${currentUser} <span class="comment-time">${timeStr}</span></span>
                <div class="comment-text">${text}</div>
              </div>
            </div>
          `);
          input.value = '';
        });
      });
    }
  
    fileUpload.addEventListener('change', function() {
      if (this.files && this.files[0]) {
        uploadedPostFile = this.files[0];
        document.querySelector('.upload-btn').innerHTML = '<i class="fas fa-check-circle" style="color:var(--accent);"></i>';
        setTimeout(() => document.querySelector('.upload-btn').innerHTML = '<i class="fas fa-camera"></i>', 2500);
      }
    });
  
    publishBtn.addEventListener('click', async function() {
      const text = postInput.value.trim();
      if (!text) { alert('Write something!'); return; }
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      let mediaUrl = '';
      if (uploadedPostFile) {
        if (USE_SUPABASE) {
          const fileExt = uploadedPostFile.name.split('.').pop();
          const fileName = `${Date.now()}.${fileExt}`;
          const { data, error } = await supabase.storage.from('uploads').upload(`posts/${fileName}`, uploadedPostFile);
          if (!error && data) mediaUrl = `${SUPABASE_URL}/storage/v1/object/public/uploads/posts/${fileName}`;
        } else {
          mediaUrl = URL.createObjectURL(uploadedPostFile);
        }
      }
      if (USE_SUPABASE && supabaseUser) {
        const { error } = await supabase.from('posts').insert({
          user_id: supabaseUser.id,
          username: currentUser,
          avatar: currentUser.charAt(0).toUpperCase(),
          badge: 'enthusiast',
          content: text,
          media_url: mediaUrl,
          likes: 0,
          comments: 0,
          shares: 0
        });
        if (!error) {
          postInput.value = '';
          uploadedPostFile = null;
          fileUpload.value = '';
          document.querySelector('.upload-btn').innerHTML = '<i class="fas fa-camera"></i>';
          addNotification('system', 'New Post', `Shared: "${text.substring(0, 30)}..."`, '#feed');
          loadPosts();
        }
      } else {
        const userPosts = JSON.parse(localStorage.getItem(getUserKey('posts'))) || [];
        userPosts.unshift({
          user: currentUser,
          avatar: currentUser.charAt(0).toUpperCase(),
          badge: 'enthusiast',
          time: timeStr + ' ago',
          location: 'Garage',
          tags: [],
          text: text,
          media: mediaUrl ? '📷 Media' : '',
          likes: 0,
          comments: 0,
          shares: 0
        });
        localStorage.setItem(getUserKey('posts'), JSON.stringify(userPosts));
        postInput.value = '';
        uploadedPostFile = null;
        fileUpload.value = '';
        document.querySelector('.upload-btn').innerHTML = '<i class="fas fa-camera"></i>';
        addNotification('system', 'New Post', `Shared: "${text.substring(0, 30)}..."`, '#feed');
        loadPosts();
      }
    });
  
    postInput.addEventListener('keypress', function(e) { if (e.key === 'Enter') publishBtn.click(); });
  
    // ============================================================
    // 14. SEARCH
    // ============================================================
    const carCompanies = [
      { name: "Toyota", country: "Japan", founded: 1937, desc: "Reliable and innovative.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/9jPzF_XP0CY", models: ["Corolla", "Camry", "RAV4", "Supra", "Land Cruiser"] },
      { name: "BMW", country: "Germany", founded: 1916, desc: "Ultimate Driving Machine.", image: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/S5zIvDp9E4g", models: ["3 Series", "M3", "X5", "7 Series"] },
      { name: "Porsche", country: "Germany", founded: 1931, desc: "Sports car benchmark.", image: "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/3g9S12X7e-E", models: ["911", "Cayenne", "Taycan", "Panamera"] },
      { name: "Ford", country: "USA", founded: 1903, desc: "American icon.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/RfXy4c3wqHk", models: ["Mustang", "F-150", "GT", "Bronco"] },
      { name: "Ferrari", country: "Italy", founded: 1939, desc: "Prancing horse.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/0P9Guz8B1r8", models: ["LaFerrari", "488", "SF90", "Roma"] },
      { name: "Nissan", country: "Japan", founded: 1933, desc: "Innovation that excites.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/zgD2N1XmRKc", models: ["GT-R", "Z", "Skyline", "Leaf"] },
      { name: "Lamborghini", country: "Italy", founded: 1963, desc: "Raging bull.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/zsB1gLZvI7w", models: ["Aventador", "Huracán", "Urus", "Revuelto"] },
      { name: "Mercedes-Benz", country: "Germany", founded: 1926, desc: "Luxury and performance.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/2eFfn4w0QcE", models: ["S-Class", "E-Class", "AMG GT", "G-Class"] },
      { name: "Honda", country: "Japan", founded: 1948, desc: "Engineering excellence.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/7v8LhI_8BxU", models: ["Civic", "Accord", "NSX", "CR-V"] },
      { name: "Chevrolet", country: "USA", founded: 1911, desc: "American muscle.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/2t28bHZz6uM", models: ["Corvette", "Camaro", "Silverado", "Tahoe"] },
      { name: "Tesla", country: "USA", founded: 2003, desc: "Electric pioneer.", image: "https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/Tw7zys4mLlA", models: ["Model S", "Model 3", "Model X", "Cybertruck"] },
      { name: "Subaru", country: "Japan", founded: 1953, desc: "AWD and boxer engines.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/Vl6bH5-7hDk", models: ["WRX", "Outback", "Forester", "BRZ"] },
      { name: "Mazda", country: "Japan", founded: 1920, desc: "Jinba Ittai.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/5iP1QdZzD7A", models: ["MX-5 Miata", "RX-7", "Mazda3", "CX-5"] },
      { name: "Audi", country: "Germany", founded: 1909, desc: "Vorsprung durch Technik.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/6z8F-9k4tbs", models: ["A4", "A6", "Q5", "R8"] },
      { name: "Lexus", country: "Japan", founded: 1989, desc: "Japanese luxury.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/slGmC7QbtIQ", models: ["IS", "ES", "RX", "LC 500"] },
      { name: "Hyundai", country: "South Korea", founded: 1967, desc: "Affordable innovation.", image: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=400&h=200&fit=crop&auto=format", video: "https://www.youtube.com/embed/6z8F-9k4tbs", models: ["Elantra", "Sonata", "Ioniq 5", "Kona N"] }
    ];
  
    function renderSearchResults(results) {
      const grid = document.getElementById('searchGrid');
      const googleSection = document.getElementById('googleSearchSection');
      const searchInputVal = document.getElementById('searchInput').value.trim();
      grid.innerHTML = '';
      if (results.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px;"><i class="fas fa-search"></i><h3>No companies found</h3></div>`;
        document.getElementById('resultCount').innerHTML = 'No results';
      } else {
        document.getElementById('resultCount').innerHTML = `Showing <strong>${results.length}</strong> companies`;
      }
      if (searchInputVal) {
        googleSection.style.display = 'flex';
        document.getElementById('googleGoBtn').innerHTML = `<i class="fab fa-google"></i> Search "${searchInputVal}" on Google`;
      } else {
        googleSection.style.display = 'none';
      }
      results.forEach((company, index) => {
        const card = document.createElement('div');
        card.className = 'search-card';
        const imageHtml = company.image ? `<img src="${company.image}" alt="${company.name}">` : `<div class="placeholder-icon"><i class="fas fa-car"></i></div>`;
        const isYouTube = company.video && company.video.includes('youtube.com/embed');
        const videoHtml = company.video ? `<div class="company-video">${isYouTube ? `<iframe src="${company.video}" allowfullscreen loading="lazy"></iframe>` : `<video controls src="${company.video}"></video>`}</div>` : '';
        card.innerHTML = `
          <div class="company-image">${imageHtml}</div>
          <div class="company-name">${company.name}</div>
          <div class="company-country"><i class="fas fa-map-marker-alt"></i> ${company.country} · Founded ${company.founded}</div>
          <div class="company-desc">${company.desc}</div>
          ${videoHtml}
          <div class="company-models">
            <button class="models-toggle" data-index="${index}">
              <i class="fas fa-car"></i> <span id="modelsLabel_${index}">Show ${company.models.length} Models</span>
              <i class="fas fa-chevron-down" id="modelsIcon_${index}"></i>
            </button>
            <div class="models-list" id="modelsList_${index}">
              ${company.models.map(m => `<span class="model-tag" data-model="${m}" data-brand="${company.name}">${m}</span>`).join('')}
            </div>
          </div>
          <div class="company-stats"><span><i class="fas fa-car"></i> ${company.models.length} models</span></div>
          <div class="company-actions">
            <button class="follow-company"><i class="far fa-heart"></i> Follow</button>
          </div>
        `;
        grid.appendChild(card);
      });
      document.querySelectorAll('.models-toggle').forEach(btn => {
        btn.addEventListener('click', function() {
          const idx = parseInt(this.dataset.index);
          const list = document.getElementById(`modelsList_${idx}`);
          const icon = document.getElementById(`modelsIcon_${idx}`);
          const label = document.getElementById(`modelsLabel_${idx}`);
          if (list.classList.contains('open')) {
            list.classList.remove('open');
            icon.style.transform = 'rotate(0deg)';
            label.textContent = `Show ${carCompanies[idx].models.length} Models`;
          } else {
            list.classList.add('open');
            icon.style.transform = 'rotate(180deg)';
            label.textContent = `Hide Models`;
          }
        });
      });
      document.querySelectorAll('.model-tag').forEach(tag => {
        tag.addEventListener('click', function() {
          const modelName = this.dataset.model;
          const brandName = this.dataset.brand;
          alert(`Model: ${modelName}\nBrand: ${brandName}\n\n(Full specs coming soon!)`);
        });
      });
    }
  
    function debounce(func, wait) {
      let timeout;
      return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
      };
    }
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    const debouncedSearch = debounce(function() {
      const query = searchInput.value.trim().toLowerCase();
      if (!query) { renderSearchResults(carCompanies); return; }
      const results = carCompanies.filter(c => {
        const searchable = [c.name.toLowerCase(), c.country.toLowerCase(), c.desc.toLowerCase(), ...c.models.map(m => m.toLowerCase())].join(' ');
        return searchable.includes(query);
      });
      renderSearchResults(results);
    }, 300);
    searchInput.addEventListener('input', debouncedSearch);
    searchBtn.addEventListener('click', function() {
      const query = searchInput.value.trim().toLowerCase();
      if (!query) { renderSearchResults(carCompanies); return; }
      const results = carCompanies.filter(c => {
        const searchable = [c.name.toLowerCase(), c.country.toLowerCase(), c.desc.toLowerCase(), ...c.models.map(m => m.toLowerCase())].join(' ');
        return searchable.includes(query);
      });
      renderSearchResults(results);
    });
    document.getElementById('googleSearchBtn').addEventListener('click', function() {
      const query = searchInput.value.trim();
      if (query) window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}+car`, '_blank');
    });
    document.getElementById('googleGoBtn').addEventListener('click', function() {
      const query = searchInput.value.trim();
      if (query) window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}+car`, '_blank');
    });
  
    document.getElementById('closeModelModal').addEventListener('click', function() {
      document.getElementById('modelModal').classList.remove('active');
    });
    document.getElementById('modelModal').addEventListener('click', function(e) {
      if (e.target === this) this.classList.remove('active');
    });
  
    // ============================================================
    // 15. SETTINGS
    // ============================================================
    let settings = JSON.parse(localStorage.getItem(getUserKey('settings'))) || {
      displayName: currentUser,
      bio: 'Building dreams one bolt at a time 🏎️',
      avatarUrl: '',
      private: false,
      online: true,
      push: true,
      email: false
    };
  
    function saveSettings() {
      localStorage.setItem(getUserKey('settings'), JSON.stringify(settings));
      applySettings();
    }
  
    function applySettings() {
      const name = settings.displayName || currentUser;
      const preview = document.getElementById('profilePicPreview');
      const navAvatar = document.getElementById('navAvatar');
      const postAvatar = document.getElementById('postAvatar');
      if (settings.avatarUrl) {
        preview.innerHTML = `<img src="${settings.avatarUrl}" alt="Avatar">`;
        navAvatar.innerHTML = `<img src="${settings.avatarUrl}" alt="Avatar" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
        postAvatar.innerHTML = `<img src="${settings.avatarUrl}" alt="Avatar" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
      } else {
        preview.textContent = name.charAt(0).toUpperCase();
        navAvatar.textContent = name.charAt(0).toUpperCase();
        postAvatar.textContent = name.charAt(0).toUpperCase();
      }
      document.getElementById('displayNameInput').value = name;
      document.getElementById('bioInput').value = settings.bio || '';
      document.getElementById('avatarUrlInput').value = settings.avatarUrl || '';
      updateToggle('privateToggle', settings.private, 'privateStatus', 'Private', 'Public');
      updateToggle('onlineToggle', settings.online, 'onlineStatus', 'Online', 'Offline');
      updateToggle('pushToggle', settings.push, 'pushStatus', 'Enabled', 'Disabled');
      updateToggle('emailToggle', settings.email, 'emailStatus', 'Enabled', 'Disabled');
      const ytKey = localStorage.getItem('carDic_youtubeApiKey') || '';
      document.getElementById('youtubeApiKey').value = ytKey;
      const serpKey = localStorage.getItem('carDic_serpApiKey') || '';
      document.getElementById('serpApiKey').value = serpKey;
    }
  
    function updateToggle(toggleId, isActive, statusId, onLabel, offLabel) {
      const toggle = document.getElementById(toggleId);
      const status = document.getElementById(statusId);
      if (isActive) { toggle.classList.add('active'); status.textContent = onLabel; status.className = 'status-badge success'; }
      else { toggle.classList.remove('active'); status.textContent = offLabel; status.className = 'status-badge warning'; }
    }
  
    document.querySelectorAll('.toggle-switch').forEach(toggle => {
      toggle.addEventListener('click', function() {
        const id = this.id;
        let settingKey = '', statusId = '', onLabel = '', offLabel = '';
        if (id === 'privateToggle') { settingKey = 'private'; statusId = 'privateStatus'; onLabel = 'Private'; offLabel = 'Public'; }
        else if (id === 'onlineToggle') { settingKey = 'online'; statusId = 'onlineStatus'; onLabel = 'Online'; offLabel = 'Offline'; }
        else if (id === 'pushToggle') { settingKey = 'push'; statusId = 'pushStatus'; onLabel = 'Enabled'; offLabel = 'Disabled'; }
        else if (id === 'emailToggle') { settingKey = 'email'; statusId = 'emailStatus'; onLabel = 'Enabled'; offLabel = 'Disabled'; }
        if (settingKey) {
          settings[settingKey] = !settings[settingKey];
          saveSettings();
          updateToggle(id, settings[settingKey], statusId, onLabel, offLabel);
        }
      });
    });
  
    document.getElementById('saveDisplayName').addEventListener('click', function() {
      const val = document.getElementById('displayNameInput').value.trim();
      if (val) { settings.displayName = val; saveSettings(); alert('Display name updated!'); }
    });
    document.getElementById('saveBio').addEventListener('click', function() {
      settings.bio = document.getElementById('bioInput').value.trim(); saveSettings(); alert('Bio updated!');
    });
  
    document.getElementById('uploadAvatarBtn').addEventListener('click', function() {
      const fileInput = document.getElementById('avatarFileInput');
      const file = fileInput.files[0];
      if (!file) { alert('Please select an image file first.'); return; }
      if (!file.type.startsWith('image/')) { alert('Please select a valid image.'); return; }
      const reader = new FileReader();
      reader.onload = function(e) {
        const dataUrl = e.target.result;
        settings.avatarUrl = dataUrl;
        saveSettings();
        alert('Profile picture updated!');
        fileInput.value = '';
      };
      reader.readAsDataURL(file);
    });
  
    document.getElementById('saveAvatar').addEventListener('click', function() {
      const url = document.getElementById('avatarUrlInput').value.trim();
      if (url) { settings.avatarUrl = url; saveSettings(); alert('Profile picture updated!'); }
      else { alert('Please enter a valid URL.'); }
    });
  
    document.getElementById('resetAvatar').addEventListener('click', function() {
      settings.avatarUrl = ''; saveSettings(); document.getElementById('avatarUrlInput').value = ''; alert('Reset to default.');
    });
  
    document.getElementById('saveYoutubeKey').addEventListener('click', function() {
      const key = document.getElementById('youtubeApiKey').value.trim();
      if (key) {
        localStorage.setItem('carDic_youtubeApiKey', key);
        youtubeApiKey = key;
        alert('YouTube API key saved!');
      } else {
        localStorage.removeItem('carDic_youtubeApiKey');
        youtubeApiKey = '';
        alert('API key removed.');
      }
    });
  
    document.getElementById('testYoutubeKey').addEventListener('click', function() {
      const key = document.getElementById('youtubeApiKey').value.trim();
      if (!key) { alert('Please paste a key first.'); return; }
      fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&q=test&type=video&key=${key}`)
        .then(res => res.json())
        .then(data => {
          if (data.error) alert('Invalid key: ' + data.error.message);
          else alert('Key is valid!');
        })
        .catch(() => alert('Error testing key.'));
    });
  
    document.getElementById('saveSerpKey').addEventListener('click', function() {
      const key = document.getElementById('serpApiKey').value.trim();
      if (key) {
        localStorage.setItem('carDic_serpApiKey', key);
        serpApiKey = key;
        alert('SerpAPI key saved! AI will now use Google Search automatically.');
      } else {
        localStorage.removeItem('carDic_serpApiKey');
        serpApiKey = '';
        alert('SerpAPI key removed. AI will fall back to Wikipedia.');
      }
    });
  
    document.getElementById('savePassword').addEventListener('click', function() {
      const newPw = document.getElementById('newPassword').value;
      const confirmPw = document.getElementById('confirmPassword').value;
      if (!newPw || !confirmPw) { alert('Fill in both fields.'); return; }
      if (newPw !== confirmPw) { alert('Passwords do not match!'); return; }
      if (newPw.length < 6) { alert('Min 6 chars.'); return; }
      if (USE_SUPABASE && supabaseUser) {
        supabase.auth.updateUser({ password: newPw }).then(() => alert('Password updated.'));
      } else {
        if (users[currentUser]) { users[currentUser].password = newPw; saveUsers(); }
        alert('Password updated.');
      }
      document.getElementById('newPassword').value = '';
      document.getElementById('confirmPassword').value = '';
    });
  
    document.getElementById('deleteAccountBtn').addEventListener('click', async function() {
      if (confirm('Delete your account forever?')) {
        if (USE_SUPABASE) {
          alert('Please contact support to delete your account.');
          return;
        }
        const keys = Object.keys(localStorage).filter(k => k.includes(currentUser));
        keys.forEach(k => localStorage.removeItem(k));
        delete users[currentUser];
        saveUsers();
        alert('Account deleted.');
        authSignOut();
      }
    });
  
    // ============================================================
    // 16. REAL-TIME SUBSCRIPTIONS (Supabase)
    // ============================================================
    function setupRealtime() {
      if (!USE_SUPABASE || !supabase) return;
      const channel = supabase.channel('db-changes');
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => loadPosts());
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'cars' }, () => loadGarage());
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'showcase' }, () => renderShowcase());
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'meets' }, () => loadMeets());
      channel.subscribe();
    }
  
    // ============================================================
    // 17. INIT APP
    // ============================================================
    function initApp() {
      applySettings();
      loadPosts();
      loadGarage();
      renderShowcase();
      renderMessages();
      loadMeets();
      renderRaces(currentFilter);
      renderVideos();
      updateNotifUI();
      renderSearchResults(carCompanies);
    }
  
    // ============================================================
    // STARTUP
    // ============================================================
    document.addEventListener('DOMContentLoaded', function() {
      initSupabase();
    });
  
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      initSupabase();
    }
  
  })();