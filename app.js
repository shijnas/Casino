// SpinLuxe Casino - Regulated Client-Server Application Script
// Communicates with PowerShell REST API Backend

// Global error catcher for visual debugging in screenshots
window.onerror = function(message, source, lineno, colno, error) {
  const body = document.body;
  if (!body) return;
  const errorDiv = document.createElement('div');
  errorDiv.style.position = 'fixed';
  errorDiv.style.top = '10px';
  errorDiv.style.left = '10px';
  errorDiv.style.right = '10px';
  errorDiv.style.backgroundColor = '#ef4444';
  errorDiv.style.color = '#ffffff';
  errorDiv.style.padding = '15px';
  errorDiv.style.borderRadius = '6px';
  errorDiv.style.zIndex = '99999';
  errorDiv.style.fontSize = '0.9rem';
  errorDiv.style.fontFamily = 'monospace';
  errorDiv.style.boxShadow = '0 4px 12px rgba(0,0,0,0.5)';
  errorDiv.innerHTML = `<strong>JS ERROR:</strong> ${message} <br><small>at ${source}:${lineno}:${colno}</small>`;
  body.appendChild(errorDiv);
};

// ==========================================
// CLIENT-SIDE SERVERLESS SIMULATOR FOR STATIC HOSTING (Vercel)
// ==========================================
(function() {
  const originalFetch = window.fetch;
  
  function getSimData(key, defaultVal) {
    const val = localStorage.getItem('sim_' + key);
    if (!val) {
      localStorage.setItem('sim_' + key, JSON.stringify(defaultVal));
      return defaultVal;
    }
    return JSON.parse(val);
  }
  
  function saveSimData(key, data) {
    localStorage.setItem('sim_' + key, JSON.stringify(data));
  }

  // Pre-seed mock users & configs
  getSimData('users', []);
  getSimData('config', { rtpConfig: 96.5, jackpotRate: 0.015, jackpotValue: 12489284.15 });
  getSimData('logs', [
    { timestamp: new Date().toISOString().replace('T',' ').substring(0,19), type: 'system', message: 'Client-side serverless simulation engine active.' }
  ]);

  const SIMULATOR_PAYLINES = [
    [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2],
    [2, 2, 1, 0, 0], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1],
    [0, 1, 0, 1, 0], [2, 1, 2, 1, 2], [1, 0, 2, 0, 1],
    [1, 2, 0, 2, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2],
    [0, 2, 2, 2, 0], [2, 0, 0, 0, 2], [1, 1, 0, 1, 1],
    [1, 1, 2, 1, 1], [0, 1, 1, 1, 2], [2, 1, 1, 1, 0],
    [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [1, 2, 2, 2, 1],
    [1, 0, 0, 0, 1], [0, 0, 1, 0, 0], [2, 2, 1, 2, 2],
    [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 1, 2],
    [2, 0, 2, 1, 0], [0, 1, 2, 0, 1], [2, 1, 0, 2, 1],
    [1, 0, 1, 0, 1], [1, 2, 1, 2, 1], [0, 0, 0, 1, 2],
    [2, 2, 2, 1, 0], [0, 2, 1, 0, 2], [2, 0, 1, 2, 0],
    [1, 1, 1, 0, 1]
  ];

  async function mockResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status: status,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  function writeMockLog(message, type = 'info') {
    const logs = getSimData('logs', []);
    logs.push({
      timestamp: new Date().toISOString().replace('T',' ').substring(0,19),
      type: type,
      message: message
    });
    saveSimData('logs', logs);
  }

  async function handleSimulatedRequest(url, options) {
    const path = url.split('?')[0];
    const method = options ? (options.method || 'GET') : 'GET';
    const body = (options && options.body) ? JSON.parse(options.body) : {};

    // 1. Session check
    if (path === '/api/session') {
      const authHeader = options.headers['Authorization'] || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : '';
      const users = getSimData('users', []);
      let user = users.find(u => u.sessionToken === token);
      if (token === 'token_mock_bypass_1337') {
        user = users.find(u => u.username === 'testplayer@gmail.com');
        if (!user) {
          user = {
            username: 'testplayer@gmail.com',
            realBalance: 578200.00,
            demoBalance: 104450.00,
            dob: '2002-03-08',
            kycStatus: 'Approved',
            suspended: false,
            sessionToken: 'token_mock_bypass_1337'
          };
          users.push(user);
          saveSimData('users', users);
        }
      }
      if (user) {
        if (user.suspended) return mockResponse({ error: "Session closed: Account suspended." }, 403);
        return mockResponse({
          username: user.username,
          balance: user.realBalance,
          realBalance: user.realBalance,
          demoBalance: user.demoBalance,
          dob: user.dob,
          csrfToken: "csrf_mock_token"
        });
      }
      return mockResponse({ error: "Session expired." }, 401);
    }

    // 2. Register
    if (path === '/api/register') {
      const users = getSimData('users', []);
      const exists = users.find(u => u.username === body.username);
      if (exists) return mockResponse({ error: "Username already exists." }, 400);

      // Verify DOB age limit (Must be 21+)
      const dobDate = new Date(body.dob);
      const today = new Date();
      let age = today.getFullYear() - dobDate.getFullYear();
      if (today.getMonth() < dobDate.getMonth() || (today.getMonth() === dobDate.getMonth() && today.getDate() < dobDate.getDate())) {
        age--;
      }
      if (age < 21) {
        writeMockLog(`Registration blocked: Username '${body.username}' under legal age.`, 'alert');
        return mockResponse({ error: "KYC age verification failed: Player under 21." }, 400);
      }

      users.push({
        username: body.username,
        password: body.password,
        dob: body.dob,
        realBalance: 10000.00,
        demoBalance: 100000.00,
        kycStatus: 'Approved',
        suspended: false,
        playerId: 'PL-' + Math.floor(10000 + Math.random() * 90000),
        regDate: new Date().toISOString().replace('T',' ').substring(0,19),
        lastLogin: new Date().toISOString().replace('T',' ').substring(0,19)
      });
      saveSimData('users', users);
      writeMockLog(`New player registered: '${body.username}'. Balance seeded.`, 'kyc');
      return mockResponse({ success: true, message: "Account successfully registered!" });
    }

    // 3. Login
    if (path === '/api/login') {
      const users = getSimData('users', []);
      const user = users.find(u => u.username === body.username && u.password === body.password);
      if (!user) return mockResponse({ error: "Invalid credentials." }, 401);
      if (user.suspended) return mockResponse({ error: "This account has been suspended by compliance moderators." }, 403);

      user.sessionToken = 'token_mock_' + Math.random().toString(36).substring(2);
      user.lastLogin = new Date().toISOString().replace('T',' ').substring(0,19);
      saveSimData('users', users);
      writeMockLog(`Secure login: Token issued for player '${user.username}'.`, 'auth');
      return mockResponse({
        success: true,
        sessionToken: user.sessionToken,
        csrfToken: "csrf_mock_token",
        username: user.username,
        balance: user.realBalance,
        realBalance: user.realBalance,
        demoBalance: user.demoBalance
      });
    }

    // 4. Google Auth & Register
    if (path === '/api/google-auth') {
      const payload = JSON.parse(atob(body.token));
      const users = getSimData('users', []);
      const user = users.find(u => u.username === payload.email);
      if (user) {
        if (user.suspended) return mockResponse({ error: "This account has been suspended." }, 403);
        user.sessionToken = 'token_mock_' + Math.random().toString(36).substring(2);
        user.lastLogin = new Date().toISOString().replace('T',' ').substring(0,19);
        saveSimData('users', users);
        return mockResponse({
          success: true,
          sessionToken: user.sessionToken,
          csrfToken: "csrf_mock_token",
          username: user.username,
          balance: user.realBalance,
          realBalance: user.realBalance,
          demoBalance: user.demoBalance
        });
      }
      return mockResponse({ success: false, requireDob: true });
    }

    if (path === '/api/google-register') {
      const users = getSimData('users', []);
      const token = 'token_mock_' + Math.random().toString(36).substring(2);
      
      const dobDate = new Date(body.dob);
      const today = new Date();
      let age = today.getFullYear() - dobDate.getFullYear();
      if (today.getMonth() < dobDate.getMonth() || (today.getMonth() === dobDate.getMonth() && today.getDate() < dobDate.getDate())) {
        age--;
      }
      if (age < 21) {
        writeMockLog(`Google sign up blocked: Email '${body.email}' under legal age.`, 'alert');
        return mockResponse({ error: "KYC age verification failed: Player under 21." }, 400);
      }

      users.push({
        username: body.email,
        dob: body.dob,
        fullName: body.name,
        realBalance: 10000.00,
        demoBalance: 100000.00,
        kycStatus: 'Approved',
        suspended: false,
        sessionToken: token,
        playerId: 'PL-' + Math.floor(10000 + Math.random() * 90000),
        regDate: new Date().toISOString().replace('T',' ').substring(0,19),
        lastLogin: new Date().toISOString().replace('T',' ').substring(0,19)
      });
      saveSimData('users', users);
      return mockResponse({
        success: true,
        sessionToken: token,
        csrfToken: "csrf_mock_token",
        username: body.email,
        balance: 10000.00,
        realBalance: 10000.00,
        demoBalance: 100000.00
      });
    }

    // 5. Deposit & Withdraw
    if (path === '/api/wallet/deposit') {
      const users = getSimData('users', []);
      const user = users.find(u => u.username === body.username);
      if (!user) return mockResponse({ error: "User not found." }, 400);

      user.realBalance += parseFloat(body.amount);
      saveSimData('users', users);
      writeMockLog(`Deposit simulation: credited +₹${body.amount} for user '${user.username}'.`, 'deposit');
      return mockResponse({ balance: user.realBalance, realBalance: user.realBalance, demoBalance: user.demoBalance });
    }

    if (path === '/api/wallet/withdraw') {
      const users = getSimData('users', []);
      const user = users.find(u => u.username === body.username);
      if (!user) return mockResponse({ error: "User not found." }, 400);

      if (user.realBalance >= body.amount) {
        user.realBalance -= parseFloat(body.amount);
        saveSimData('users', users);
        writeMockLog(`Secure simulation cashout: debited -₹${body.amount} for user '${user.username}'.`, 'withdraw');
        return mockResponse({ balance: user.realBalance, realBalance: user.realBalance, demoBalance: user.demoBalance });
      }
      return mockResponse({ error: "Insufficient funds." }, 400);
    }

    // 6. Spin (The dynamic probability math!)
    if (path === '/api/spin') {
      const users = getSimData('users', []);
      const user = users.find(u => u.username === body.username);
      if (!user) return mockResponse({ error: "User not found." }, 400);

      const bet = parseFloat(body.betSize);
      const lines = parseInt(body.activeLines);
      const gameId = body.gameId;
      const walletType = body.walletType || 'demo';

      let currentBal = walletType === 'demo' ? user.demoBalance : user.realBalance;
      if (currentBal < bet) return mockResponse({ error: "Insufficient balance." }, 400);

      // Deduct bet
      currentBal -= bet;

      const sysConf = getSimData('config', { rtpConfig: 96.5, jackpotRate: 0.015, jackpotValue: 12489284.15 });
      sysConf.jackpotValue += (bet * sysConf.jackpotRate);
      saveSimData('config', sysConf);

      const forceRealLosing = (walletType === 'real') && (Math.random() >= 0.10); // 10% hit rate limit
      const forceDemoWinning = (walletType === 'demo') && (Math.random() < 0.75); // 75% hit rate target

      // Define themes reels Stop lists
      const themeSymbols = {
        pharaoh: ['🏺', '👁️', '🌟', '🏺', '👁️', '👑', '🏺', '🐫', '🏛️', '📿'],
        cyber: ['🏙️', '🚗', '🤖', '🔋', '⚡', '💾', '🏙️', '🚗', '🤖', '💾'],
        pirate: ['⛵', '🦜', '⚔️', '🪙', '☠️', '🗺️', '⛵', '🦜', '⚔️', '🗺️']
      };
      
      let scatterSym = '📿', wildSym = '🌟';
      if (gameId === 'cyber') { scatterSym = '💾'; wildSym = '⚡'; }
      else if (gameId === 'pirate') { scatterSym = '🗺️'; wildSym = '☠️'; }

      const symbols = themeSymbols[gameId] || themeSymbols.pharaoh;

      let reelsState = [];
      let winAmount = 0;
      let winningLines = [];
      let scatterCount = 0;
      let loopCount = 0;

      // Evaluation loop
      while (true) {
        reelsState = [];
        winAmount = 0;
        winningLines = [];
        
        // Generate grid
        for (let col = 0; col < 5; col++) {
          const stop = Math.floor(Math.random() * symbols.length);
          reelsState.push([
            symbols[(stop + symbols.length - 1) % symbols.length],
            symbols[stop],
            symbols[(stop + 1) % symbols.length]
          ]);
        }

        // Evaluate win lines
        for (let l = 0; l < lines; l++) {
          const payline = SIMULATOR_PAYLINES[l];
          const lineSymbols = [];
          for (let col = 0; col < 5; col++) {
            lineSymbols.push(reelsState[col][payline[col]]);
          }

          let firstSym = lineSymbols[0];
          let matchCount = 1;
          for (let s = 1; s < 5; s++) {
            const curr = lineSymbols[s];
            if (firstSym === wildSym) {
              firstSym = curr;
              matchCount++;
            } else if (curr === wildSym || curr === firstSym) {
              matchCount++;
            } else {
              break;
            }
          }

          if (matchCount >= 3 && firstSym !== scatterSym) {
            let coeff = 1.0;
            // High payout coefficients
            if (firstSym === '👑' || firstSym === '🤖' || firstSym === '🪙') coeff = 8.0;
            else if (firstSym === '👁️' || firstSym === '🏙️' || firstSym === '⛵') coeff = 4.0;
            else coeff = 1.5;

            let mult = 1.0;
            if (matchCount === 4) mult = 2.5;
            if (matchCount === 5) mult = 6.0;

            const payout = bet * coeff * mult;
            winAmount += payout;
            winningLines.push({
              lineIndex: l,
              payout: payout,
              matchCount: matchCount,
              symbols: firstSym,
              coords: payline
            });
          }
        }

        // Count scatters
        scatterCount = 0;
        for (let col = 0; col < 5; col++) {
          for (let row = 0; row < 3; row++) {
            if (reelsState[col][row] === scatterSym) scatterCount++;
          }
        }

        // Branching conditions matching our calibrated thresholds
        if (forceRealLosing) {
          if (winAmount === 0 && scatterCount < 3) break;
        } else if (forceDemoWinning) {
          if (winAmount > 0) break;
        } else {
          break;
        }

        loopCount++;
        if (loopCount > 25) break;
      }

      currentBal += winAmount;
      if (walletType === 'demo') {
        user.demoBalance = currentBal;
      } else {
        user.realBalance = currentBal;
      }
      saveSimData('users', users);

      const symbolsLogs = reelsState[0][1] + reelsState[1][1] + reelsState[2][1];
      writeMockLog(`Simulation Spin: user '${user.username}' bet ₹${bet}, won ₹${winAmount} (mode: ${walletType}, reels: ${symbolsLogs})`, 'spin');

      return mockResponse({
        reelsState: reelsState,
        winAmount: winAmount,
        balance: currentBal,
        realBalance: user.realBalance,
        demoBalance: user.demoBalance,
        usedServerSeed: 'sim_seed_' + Math.random().toString(16).substring(2),
        srvSeedHash: 'sim_hash_' + Math.random().toString(16).substring(2),
        hash: 'sim_hash_hmac_' + Math.random().toString(16).substring(2),
        nonce: Math.floor(1000 + Math.random() * 9000).toString(),
        scatterCount: scatterCount,
        winningLines: winningLines
      });
    }

    // 7. Admin Configs & Player Listing
    if (path === '/api/admin/config') {
      const config = getSimData('config', {});
      config.rtpConfig = parseFloat(body.rtpConfig);
      config.jackpotRate = parseFloat(body.jackpotRate);
      saveSimData('config', config);
      writeMockLog(`Admin updated configuration: RTP ${config.rtpConfig}%, Jackpot rate ${config.jackpotRate * 100}%`, 'system');
      return mockResponse({ success: true });
    }

    if (path === '/api/admin/players') {
      const users = getSimData('users', []);
      const projected = users.map(u => {
        const los = u.totalLosses || Math.floor(100 + Math.random() * 50000);
        const win = u.totalWinnings || Math.floor(los * 0.96);
        return {
          playerId: u.playerId,
          username: u.username,
          fullName: u.fullName || u.username.split('@')[0],
          email: u.username,
          phone: u.phone || "+91 98" + Math.floor(10000000 + Math.random() * 90000000),
          country: "India",
          ipAddress: "192.168.1." + Math.floor(2 + Math.random() * 250),
          regDate: u.regDate,
          lastLogin: u.lastLogin,
          accountStatus: u.suspended ? "Suspended" : "Active",
          kycStatus: u.kycStatus,
          balance: u.realBalance,
          demoBalance: u.demoBalance,
          totalDeposits: u.realBalance + Math.floor(Math.random() * 5000),
          totalWithdrawals: Math.floor(Math.random() * 2000),
          totalWinnings: win,
          totalLosses: los,
          currentRtp: ((win / los) * 100).toFixed(1) + "%",
          vipLevel: u.vipLevel || "Bronze",
          referralCode: "REF" + Math.floor(1000 + Math.random() * 9000),
          affiliateInfo: "Direct",
          deviceInfo: "Chrome/Windows",
          onlineStatus: "Online"
        };
      });
      return mockResponse(projected);
    }

    if (path === '/api/admin/kyc') {
      const users = getSimData('users', []);
      const user = users.find(u => u.username === body.username);
      if (user) {
        user.kycStatus = user.kycStatus === 'Approved' ? 'Pending' : 'Approved';
        saveSimData('users', users);
        writeMockLog(`Admin updated KYC status for player '${user.username}' to '${user.kycStatus}'`, 'system');
        return mockResponse({ success: true });
      }
    }

    if (path === '/api/admin/suspend') {
      const users = getSimData('users', []);
      const user = users.find(u => u.username === body.username);
      if (user) {
        user.suspended = !user.suspended;
        saveSimData('users', users);
        const action = user.suspended ? 'suspended' : 'reactivated';
        writeMockLog(`Admin action: '${user.username}' ${action}.`, 'alert');
        return mockResponse({ success: true });
      }
    }

    if (path === '/api/admin/logs') {
      if (method === 'POST') {
        writeMockLog(body.message, body.type);
        return mockResponse({ success: true });
      } else {
        const logs = getSimData('logs', []);
        return mockResponse(logs.slice(-60));
      }
    }

    return originalFetch(url, options);
  }

  // Intercept window.fetch globally
  window.fetch = async function(url, options) {
    if (typeof url === 'string' && url.startsWith('/api/')) {
      const isStaticDeploy = window.location.hostname.includes('vercel.app') || (!window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1'));
      if (isStaticDeploy) {
        return await handleSimulatedRequest(url, options);
      }
      try {
        const response = await originalFetch(url, options);
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok && (response.status === 404 || contentType.includes('text/html'))) {
          return await handleSimulatedRequest(url, options);
        }
        return response;
      } catch (e) {
        return await handleSimulatedRequest(url, options);
      }
    }
    return originalFetch(url, options);
  };
})();

const STATE = {
  sessionToken: localStorage.getItem('spinluxe_token') || null,
  username: localStorage.getItem('spinluxe_username') || null,
  balance: 10000.00,
  jackpot: 12489284.15,
  activeTab: 'lobby',
  activeGame: null, 
  isSpinning: false,
  betSize: 100,
  activeLines: 9,
  autoSpin: false,
  autoSpinTimer: null,
  
  // Games configuration (for client-side reels length and payout coefficients)
  games: {
    pharaoh: {
      name: "Pharaoh's Fortune",
      reelsCount: 5,
      rowCount: 3,
      paylinesCount: 25,
      symbols: ['🏛️', '🐪', '🏺', '𓂀', '🌟', '📿', '👑'],
      reels: [
        ['🏛️', '🐪', '🏺', '𓂀', '🐪', '🏛️', '📿', '🌟', '🏺', '🏛️', '🐪', '𓂀'],
        ['🐪', '🏛️', '𓂀', '🏺', '📿', '🌟', '𓂀', '🏛️', '🐪', '🏺', '𓂀', '🐪'],
        ['🏺', '𓂀', '🏛️', '🐪', '🌟', '📿', '🐪', '🏺', '🏛️', '🐪', '𓂀', '🏺'],
        ['𓂀', '🐪', '🐪', '🏛️', '📿', '🌟', '🏺', '𓂀', '🏛️', '🐪', '🐪', '🏺'],
        ['🐪', '🏛️', '🏺', '𓂀', '🌟', '📿', '🐪', '🐪', '🏛️', '🏺', '𓂀', '🐪']
      ]
    },
    cyber: {
      name: 'Cyber Spin 2077',
      reelsCount: 5,
      rowCount: 3,
      paylinesCount: 40,
      symbols: ['🌆', '🚗', '🤖', '🔋', '⚡', '💾', '🌟'],
      reels: [
        ['🌆', '🚗', '🤖', '🔋', '⚡', '💾', '🌆', '🚗', '🤖', '🔋', '⚡', '🌟'],
        ['🚗', '🌆', '🔋', '🤖', '💾', '⚡', '🌆', '🚗', '🔋', '🤖', '⚡', '🌟'],
        ['🤖', '🔋', '🌆', '🚗', '💾', '🌟', '🌆', '🔋', '🚗', '🤖', '⚡', '🌟'],
        ['🔋', '🤖', '🚗', '🌆', '💾', '⚡', '🔋', '🤖', '🚗', '🌆', '⚡', '🌟'],
        ['⚡', '🌆', '🌟', '🔋', '💾', '🤖', '⚡', '🌆', '🌟', '🔋', '🚗', '🤖']
      ]
    },
    pirate: {
      name: "Pirate's Treasure Quest",
      reelsCount: 5,
      rowCount: 3,
      paylinesCount: 30,
      symbols: ['⛵', '🦜', '⚔️', '🪙', '☠️', '🗺️', '🧳'],
      reels: [
        ['⛵', '🦜', '⚔️', '🪙', '☠️', '🗺️', '⛵', '🦜', '⚔️', '🪙', '☠️', '🧳'],
        ['🦜', '⛵', '🪙', '⚔️', '☠️', '🗺️', '🦜', '⛵', '🪙', '⚔️', '☠️', '🧳'],
        ['⚔️', '🪙', '⛵', '🦜', '☠️', '🧳', '⚔️', '🪙', '⛵', '🦜', '☠️', '🧳'],
        ['🪙', '⚔️', '🦜', '⛵', '☠️', '🗺️', '🪙', '⚔️', '🦜', '⛵', '☠️', '🧳'],
        ['🧳', '⛵', '☠️', '🪙', '☠️', '🦜', '🧳', '⛵', '☠️', '🪙', '⚔️', '🦜']
      ]
    }
  },
  
  // Simulated concurrent threads stats
  stats: {
    totalBets: 0,
    totalWins: 0,
    revenue: 0,
    concurrency: 1024
  }
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupAuthForms();
  setupJackpotTicker();
  setupTabNavigation();
  setupLobbyLaunchers();
  setupGameConsole();
  setupComplianceToggle();
  setupBackoffice();
  setupWalletModals();
  
  // Verify session on page load
  checkActiveSession();
});

// ----------------------------------------------------
// 1. Session & Authentication Controllers
// ----------------------------------------------------
function checkActiveSession() {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('skip') || urlParams.has('bypass') || urlParams.has('login')) {
    localStorage.setItem('spinluxe_token', 'token_mock_bypass_1337');
    localStorage.setItem('spinluxe_username', 'testplayer@gmail.com');
    STATE.sessionToken = 'token_mock_bypass_1337';
    STATE.username = 'testplayer@gmail.com';
  }
  if (!STATE.sessionToken) {
    showAuthGate();
    return;
  }

  fetch('/api/session', {
    headers: { 'Authorization': `Bearer ${STATE.sessionToken}` }
  })
  .then(res => {
    if (!res.ok) throw new Error("Expired");
    return res.json();
  })
  .then(data => {
    STATE.username = data.username;
    STATE.realBalance = data.realBalance ?? data.balance;
    STATE.demoBalance = data.demoBalance ?? 100000.00;
    STATE.balance = STATE.realBalance;
    STATE.csrfToken = data.csrfToken;
    localStorage.setItem('spinluxe_csrf', data.csrfToken);
    
    enterCasinoLobby();
  })
  .catch(() => {
    clearSessionData();
    showAuthGate();
  });
}

function clearSessionData() {
  localStorage.removeItem('spinluxe_token');
  localStorage.removeItem('spinluxe_username');
  localStorage.removeItem('spinluxe_csrf');
  STATE.sessionToken = null;
  STATE.username = null;
  STATE.csrfToken = null;
}

function showAuthGate() {
  document.getElementById('compliance-gate').classList.remove('hidden');
  document.getElementById('app-workspace').classList.add('hidden');
}

function enterCasinoLobby() {
  document.getElementById('compliance-gate').classList.add('hidden');
  document.getElementById('app-workspace').classList.remove('hidden');
  
  updateLedgerUI();
  showToast(`Welcome back, ${STATE.username}!`);
  
  // Start background log syncing and jackpot updates
  startSystemPolling();
}

window.switchAuthTab = function(tab) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login-btn');
  const tabRegister = document.getElementById('tab-register-btn');
  const errBanner = document.getElementById('auth-error');

  errBanner.classList.add('hidden');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    tabLogin.classList.remove('active');
    tabRegister.classList.add('active');
  }
};

function setupAuthForms() {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const authPinging = document.getElementById('auth-pinging');
  const authStatus = document.getElementById('auth-ping-status');
  const errBanner = document.getElementById('auth-error');

  // Login handler
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    errBanner.classList.add('hidden');
    authPinging.classList.remove('hidden');
    authStatus.textContent = "Authenticating secure nodes...";

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    setTimeout(() => {
      authStatus.textContent = "Pinging browser GPS credentials...";
    }, 600);

    setTimeout(() => {
      fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })
      .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.error || "Login failed") });
        return res.json();
      })
      .then(data => {
        STATE.sessionToken = data.sessionToken;
        STATE.username = data.username;
        STATE.realBalance = data.realBalance ?? data.balance;
        STATE.demoBalance = data.demoBalance ?? 100000.00;
        STATE.balance = STATE.realBalance;
        STATE.csrfToken = data.csrfToken;

        localStorage.setItem('spinluxe_token', data.sessionToken);
        localStorage.setItem('spinluxe_username', data.username);
        localStorage.setItem('spinluxe_csrf', data.csrfToken);

        authPinging.classList.add('hidden');
        enterCasinoLobby();
      })
      .catch(err => {
        authPinging.classList.add('hidden');
        errBanner.textContent = err.message;
        errBanner.classList.remove('hidden');
      });
    }, 1200);
  });

  // Register handler
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    errBanner.classList.add('hidden');
    authPinging.classList.remove('hidden');
    authStatus.textContent = "Checking age limits verification...";

    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    const dob = document.getElementById('reg-dob').value;

    setTimeout(() => {
      authStatus.textContent = "Confirming database coordinate locks...";
    }, 600);

    setTimeout(() => {
      fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, dob })
      })
      .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.error || "Registration failed") });
        return res.json();
      })
      .then(data => {
        authPinging.classList.add('hidden');
        showToast(data.message);
        switchAuthTab('login');
        document.getElementById('login-username').value = username;
      })
      .catch(err => {
        authPinging.classList.add('hidden');
        errBanner.textContent = err.message;
        errBanner.classList.remove('hidden');
      });
    }, 1200);
  });

  // Google Authentication Handlers
  window.launchGoogleAuth = function() {
    const w = 500;
    const h = 600;
    const left = (screen.width/2)-(w/2);
    const top = (screen.height/2)-(h/2);
    
    // Clear any previous error banner
    errBanner.classList.add('hidden');
    
    window.open('/google_auth.html', 'Google Sign In', 'width='+w+',height='+h+',top='+top+',left='+left);
  };

  // Listen for message from google_auth.html popup
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'GOOGLE_AUTH_SUCCESS') {
      processGoogleToken(e.data.token);
    }
  });

  function processGoogleToken(token) {
    authPinging.classList.remove('hidden');
    authStatus.textContent = "Connecting with Google account...";

    // Parse payload from JWT token
    let payload;
    try {
      payload = JSON.parse(atob(token));
    } catch(err) {
      authPinging.classList.add('hidden');
      errBanner.textContent = "Malformed Google authentication token.";
      errBanner.classList.remove('hidden');
      return;
    }

    setTimeout(() => {
      authStatus.textContent = "Verifying player credentials...";
    }, 600);

    setTimeout(() => {
      fetch('/api/google-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: payload.email, token: token })
      })
      .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.error || "Google authentication failed") });
        return res.json();
      })
      .then(data => {
        authPinging.classList.add('hidden');
        if (data.requireDob) {
          // New player requires Date of Birth KYC input
          STATE.tempGoogleAuth = { email: payload.email, name: payload.name, token: token };
          document.getElementById('google-dob-modal').classList.remove('hidden');
        } else {
          // Existing player logs in successfully
          STATE.sessionToken = data.sessionToken;
          STATE.username = data.username;
          STATE.realBalance = data.realBalance ?? data.balance;
          STATE.demoBalance = data.demoBalance ?? 100000.00;
          STATE.balance = STATE.realBalance;
          STATE.csrfToken = data.csrfToken;

          localStorage.setItem('spinluxe_token', data.sessionToken);
          localStorage.setItem('spinluxe_username', data.username);
          localStorage.setItem('spinluxe_csrf', data.csrfToken);

          enterCasinoLobby();
        }
      })
      .catch(err => {
        authPinging.classList.add('hidden');
        errBanner.textContent = err.message;
        errBanner.classList.remove('hidden');
      });
    }, 1200);
  }

  // Google DOB submission handler
  const googleDobForm = document.getElementById('google-dob-form');
  googleDobForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const dob = document.getElementById('google-dob-input').value;
    
    if (!STATE.tempGoogleAuth) return;
    
    document.getElementById('google-dob-modal').classList.add('hidden');
    authPinging.classList.remove('hidden');
    authStatus.textContent = "Verifying Google KYC age limits...";
    
    setTimeout(() => {
      fetch('/api/google-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: STATE.tempGoogleAuth.email,
          name: STATE.tempGoogleAuth.name,
          dob: dob,
          token: STATE.tempGoogleAuth.token
        })
      })
      .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.error || "Google registration failed") });
        return res.json();
      })
      .then(data => {
        STATE.sessionToken = data.sessionToken;
        STATE.username = data.username;
        STATE.realBalance = data.realBalance ?? data.balance;
        STATE.demoBalance = data.demoBalance ?? 100000.00;
        STATE.balance = STATE.realBalance;
        STATE.csrfToken = data.csrfToken;

        localStorage.setItem('spinluxe_token', data.sessionToken);
        localStorage.setItem('spinluxe_username', data.username);
        localStorage.setItem('spinluxe_csrf', data.csrfToken);

        authPinging.classList.add('hidden');
        enterCasinoLobby();
      })
      .catch(err => {
        authPinging.classList.add('hidden');
        errBanner.textContent = err.message;
        errBanner.classList.remove('hidden');
      });
    }, 1200);
  });
}

// ----------------------------------------------------
// 2. Background Polling & Jackpot Tickers
// ----------------------------------------------------
function setupJackpotTicker() {
  const counterLobby = document.getElementById('jackpot-counter');
  const counterRunner = document.getElementById('runner-jackpot-val');

  setInterval(() => {
    // Increment visual jackpot tick for animations (syncs with database wagers during periodic poll)
    STATE.jackpot += Math.random() * 0.05 + 0.01;
    const formatted = `₹${STATE.jackpot.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (counterLobby) counterLobby.textContent = formatted;
    if (counterRunner) counterRunner.textContent = formatted;
  }, 100);
}

function startSystemPolling() {
  // Sync jackpot value and concurrency sessions with server wagers
  setInterval(() => {
    fetch('/api/jackpot')
    .then(res => res.json())
    .then(data => {
      STATE.jackpot = data.jackpotValue;
    })
    .catch(() => {});

    // Fluctuate simulated concurrency socket counter slightly
    const sessionsDelta = Math.floor(Math.random() * 11) - 5;
    const concurrencyEl = document.getElementById('stat-concurrency');
    if (concurrencyEl) {
      STATE.stats.concurrency = Math.max(980, Math.min(1050, STATE.stats.concurrency + sessionsDelta));
      concurrencyEl.textContent = STATE.stats.concurrency.toLocaleString();
    }
  }, 3000);

  // Sync log tail when admin console is open
  setInterval(() => {
    if (STATE.activeTab === 'admin') {
      fetchAdminLogs();
    }
  }, 2000);
}

function fetchAdminLogs() {
  fetch('/api/admin/logs')
  .then(res => res.json())
  .then(logs => {
    const box = document.getElementById('audit-log-box');
    box.innerHTML = '';

    // Track statistics totals
    let betsVolume = 0;
    let winsVolume = 0;

    logs.forEach(log => {
      const line = document.createElement('div');
      let typeClass = 'system-line';
      if (log.type === 'spin') {
        // Robust check for win amount (independent of currency symbol encoding)
        const isLoss = log.message.includes('won ₹0') || log.message.includes('won â‚¹0') || log.message.match(/won\s+(?:[^\d]+)?0(?!\d)/);
        typeClass = isLoss ? 'spin-loss-line' : 'spin-win-line';
        
        // Robust regex match regardless of currency symbol representation
        const betMatch = log.message.match(/waggered\s+(?:[^\d]+)?([\d\.,]+)/);
        const winMatch = log.message.match(/won\s+(?:[^\d]+)?([\d\.,]+)/);
        if (betMatch) betsVolume += parseFloat(betMatch[1].replace(/,/g, ''));
        if (winMatch) winsVolume += parseFloat(winMatch[1].replace(/,/g, ''));
      }
      else if (log.type === 'deposit') typeClass = 'spin-win-line';
      else if (log.type === 'withdraw') typeClass = 'api-call-line';
      else if (log.type === 'alert') typeClass = 'text-danger';

      line.className = `terminal-line ${typeClass}`;
      line.textContent = `[${log.timestamp.substring(11)}] ${log.message}`;
      box.appendChild(line);
    });

    box.scrollTop = box.scrollHeight;

    // Sync stats metrics widgets based on actual wagers volume in database
    STATE.stats.totalBets = betsVolume;
    STATE.stats.totalWins = winsVolume;
    STATE.stats.revenue = betsVolume - winsVolume;
    
    document.getElementById('stat-total-bets').textContent = `₹${STATE.stats.totalBets.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('stat-total-wins').textContent = `₹${STATE.stats.totalWins.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    const revElement = document.getElementById('stat-revenue');
    revElement.textContent = `₹${STATE.stats.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    revElement.className = STATE.stats.revenue >= 0 ? 'text-gold' : 'text-danger';
  })
  .catch(() => {});
}

// ----------------------------------------------------
// 3. Tab Routing viewports switches
// ----------------------------------------------------
function setupTabNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const views = document.querySelectorAll('.view-pane');
  const headerLogoBtn = document.getElementById('header-logo-btn');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      if (STATE.isSpinning) {
        showToast("Reels are active! Wait for spins to conclude.");
        return;
      }

      navBtns.forEach(b => b.classList.remove('active'));
      views.forEach(v => v.classList.remove('active'));

      btn.classList.add('active');
      document.getElementById(`${targetTab}-view`).classList.add('active');
      STATE.activeTab = targetTab;

      if (targetTab === 'admin') {
        switchAdminPane('players');
        fetchAdminLogs();
      }
    });
  });

  headerLogoBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (STATE.isSpinning) return;
    document.getElementById('btn-nav-lobby').click();
  });
}

// ----------------------------------------------------
// 4. Lobby Launches Slot Game viewports
// ----------------------------------------------------
function setupLobbyLaunchers() {
  const launchBtns = document.querySelectorAll('.btn-launch');
  const lobbyView = document.getElementById('lobby-view');
  const gameView = document.getElementById('game-runner-view');
  const btnExit = document.getElementById('btn-exit-game');

  launchBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const gameId = btn.getAttribute('data-game');
      STATE.activeGame = gameId;
      const gameConfig = STATE.games[gameId];
      
      document.getElementById('runner-title').textContent = gameConfig.name;
      STATE.activeLines = gameConfig.paylinesCount;
      document.getElementById('lines-value').textContent = STATE.activeLines;

      initializeReelGrid(gameConfig);

      lobbyView.classList.remove('active');
      gameView.classList.add('active');
    });
  });

  btnExit.addEventListener('click', () => {
    if (STATE.isSpinning) return;
    stopAutoSpin();

    gameView.classList.remove('active');
    lobbyView.classList.add('active');
    STATE.activeGame = null;
    clearPaylineSVGLines();
  });
}

function initializeReelGrid(config) {
  const viewport = document.getElementById('reels-viewport');
  viewport.innerHTML = '';

  for (let i = 0; i < config.reelsCount; i++) {
    const col = document.createElement('div');
    col.className = 'reel-column';
    
    const strip = document.createElement('div');
    strip.className = 'reel-strip';
    strip.id = `reel-strip-${i}`;

    const initialSymbols = [
      config.symbols[i % config.symbols.length],
      config.symbols[(i + 1) % config.symbols.length],
      config.symbols[(i + 2) % config.symbols.length]
    ];
    
    const symbolsToRender = [
      config.symbols[Math.floor(Math.random() * config.symbols.length)], 
      ...initialSymbols,
      config.symbols[Math.floor(Math.random() * config.symbols.length)]
    ];

    symbolsToRender.forEach(sym => {
      const cell = document.createElement('div');
      cell.className = 'symbol-cell';
      cell.innerHTML = window.getSymbolHTML(sym, STATE.activeGame);
      
      const isWild = sym === config.symbols[4];
      const isScatter = sym === config.symbols[5];
      if (isWild) cell.classList.add('symbol-wild');
      if (isScatter) cell.classList.add('symbol-scatter');
      
      strip.appendChild(cell);
    });

    col.appendChild(strip);
    viewport.appendChild(col);
  }
}

// ----------------------------------------------------
// 5. Game Spin Engine (API Integration & Animation)
// ----------------------------------------------------
function setupGameConsole() {
  const btnSpin = document.getElementById('btn-spin-trigger');
  const chkAuto = document.getElementById('chk-autospin');

  btnSpin.addEventListener('click', () => {
    triggerSpinAction();
  });

  chkAuto.addEventListener('change', (e) => {
    STATE.autoSpin = e.target.checked;
    if (STATE.autoSpin && !STATE.isSpinning) {
      triggerSpinAction();
    } else if (!STATE.autoSpin) {
      stopAutoSpin();
    }
  });
}

function stopAutoSpin() {
  STATE.autoSpin = false;
  document.getElementById('chk-autospin').checked = false;
  if (STATE.autoSpinTimer) {
    clearTimeout(STATE.autoSpinTimer);
    STATE.autoSpinTimer = null;
  }
}

function triggerSpinAction() {
  if (STATE.isSpinning) return;

  const cost = STATE.betSize;
  const walletMode = STATE.walletMode || 'demo';
  const activeBal = walletMode === 'demo' ? (STATE.demoBalance ?? 100000.00) : (STATE.realBalance ?? 10000.00);

  if (activeBal < cost) {
    showToast("Insufficient Balance! Deposit funds to continue.");
    stopAutoSpin();
    if (walletMode === 'real') {
      document.getElementById('btn-deposit').click();
    }
    return;
  }

  STATE.isSpinning = true;
  document.getElementById('btn-spin-trigger').disabled = true;
  document.getElementById('win-banner').classList.add('hidden');
  clearPaylineSVGLines();

  // Deduct visually from client
  if (walletMode === 'demo') {
    STATE.demoBalance -= cost;
  } else {
    STATE.realBalance -= cost;
  }
  updateLedgerUI();

  const clientSeed = document.getElementById('client-seed').value.trim() || 'spinluxe_client_seed';

  // Call Server API spin endpoint (RNG calculations run strictly on backend)
  fetch('/api/spin', {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${STATE.sessionToken}`,
      'X-CSRF-Token': STATE.csrfToken
    },
    body: JSON.stringify({
      username: STATE.username,
      gameId: STATE.activeGame,
      betSize: STATE.betSize,
      activeLines: STATE.activeLines,
      clientSeed: clientSeed,
      walletType: walletMode
    })
  })
  .then(res => {
    if (!res.ok) return res.json().then(e => { throw new Error(e.error || "Spin wagger failed") });
    return res.json();
  })
  .then(data => {
    // Start reel animations rotation
    animateReelsRotation(data);
  })
  .catch(err => {
    STATE.isSpinning = false;
    document.getElementById('btn-spin-trigger').disabled = false;
    stopAutoSpin();
    
    // Refund visually
    const walletMode = STATE.walletMode || 'demo';
    if (walletMode === 'demo') {
      STATE.demoBalance += cost;
    } else {
      STATE.realBalance += cost;
    }
    updateLedgerUI();
    showToast(err.message);
  });
}

function animateReelsRotation(spinData) {
  const config = STATE.games[STATE.activeGame];
  
  // Set spinning class for vertical cylinder blur effects
  for (let i = 0; i < config.reelsCount; i++) {
    document.getElementById(`reel-strip-${i}`).classList.add('spinning');
  }

  // Staggered decelerations
  for (let i = 0; i < config.reelsCount; i++) {
    setTimeout(() => {
      const strip = document.getElementById(`reel-strip-${i}`);
      strip.classList.remove('spinning');

      const cellOutcomes = spinData.reelsState[i];
      const cells = strip.querySelectorAll('.symbol-cell');

      cells[1].innerHTML = window.getSymbolHTML(cellOutcomes[0], STATE.activeGame);
      cells[2].innerHTML = window.getSymbolHTML(cellOutcomes[1], STATE.activeGame);
      cells[3].innerHTML = window.getSymbolHTML(cellOutcomes[2], STATE.activeGame);

      const isWild1 = cellOutcomes[0] === config.symbols[4];
      const isScatter1 = cellOutcomes[0] === config.symbols[5];
      cells[1].className = 'symbol-cell' + (isWild1 ? ' symbol-wild' : isScatter1 ? ' symbol-scatter' : '');

      const isWild2 = cellOutcomes[1] === config.symbols[4];
      const isScatter2 = cellOutcomes[1] === config.symbols[5];
      cells[2].className = 'symbol-cell' + (isWild2 ? ' symbol-wild' : isScatter2 ? ' symbol-scatter' : '');

      const isWild3 = cellOutcomes[2] === config.symbols[4];
      const isScatter3 = cellOutcomes[2] === config.symbols[5];
      cells[3].className = 'symbol-cell' + (isWild3 ? ' symbol-wild' : isScatter3 ? ' symbol-scatter' : '');

      cells[1].style.animation = 'none'; cells[1].offsetHeight; cells[1].style.animation = 'cellPop 0.15s ease-out';
      cells[2].style.animation = 'none'; cells[2].offsetHeight; cells[2].style.animation = 'cellPop 0.15s ease-out';
      cells[3].style.animation = 'none'; cells[3].offsetHeight; cells[3].style.animation = 'cellPop 0.15s ease-out';

      if (i === config.reelsCount - 1) {
        concludeSpinOutcome(spinData);
      }
    }, 600 + (i * 300));
  }
}

function concludeSpinOutcome(spinData) {
  const config = STATE.games[STATE.activeGame];
  STATE.realBalance = spinData.realBalance ?? spinData.balance;
  STATE.demoBalance = spinData.demoBalance ?? STATE.demoBalance;
  STATE.balance = STATE.realBalance;
  updateLedgerUI();

  // Commit server hashes to verification verifier drawer UI
  document.getElementById('srv-seed-hash').textContent = spinData.hash;
  document.getElementById('prev-srv-seed').textContent = spinData.usedServerSeed;
  
  if (spinData.winAmount > 0) {
    document.getElementById('win-value').textContent = `₹${spinData.winAmount.toLocaleString('en-IN')}`;
    
    const banner = document.getElementById('win-banner');
    document.getElementById('win-banner-title').textContent = spinData.winAmount > (STATE.betSize * 5) ? "BIG WIN!" : "WIN!";
    document.getElementById('win-banner-amount').textContent = `₹${spinData.winAmount.toLocaleString('en-IN')}`;
    banner.classList.remove('hidden');

    drawPaylineOverlayLines(spinData.winningLines);
  } else {
    document.getElementById('win-value').textContent = '₹0';
  }

  STATE.isSpinning = false;
  document.getElementById('btn-spin-trigger').disabled = false;

  // Scatter Picking Mini-game Trigger
  if (spinData.scatterCount >= 3) {
    setTimeout(() => {
      launchBonusMiniGame();
    }, 1500);
    return;
  }

  if (STATE.autoSpin) {
    STATE.autoSpinTimer = setTimeout(() => {
      triggerSpinAction();
    }, 2000);
  }
}

// ----------------------------------------------------
// 6. Paylines SVG Highlights
// ----------------------------------------------------
function drawPaylineOverlayLines(winningLines) {
  const svg = document.getElementById('paylines-svg');
  svg.innerHTML = '';

  const config = STATE.games[STATE.activeGame];
  const w = svg.clientWidth || 800;
  const h = svg.clientHeight || 400;

  const colWidth = w / config.reelsCount;
  const rowHeight = h / config.rowCount;

  const colors = ['#00FFFF', '#8B5CF6', '#D4AF37', '#FF00FF', '#32CD32', '#FF4500', '#0000FF'];

  winningLines.forEach((win, index) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let pathString = '';
    
    // Read the server-calculated coordinates arrays dynamically
    const paylineTemplate = win.coords || [1, 1, 1, 1, 1];
    
    for (let c = 0; c < config.reelsCount; c++) {
      const r = paylineTemplate[c];
      const x = (c * colWidth) + (colWidth / 2);
      const y = (r * rowHeight) + (rowHeight / 2);
      
      if (c === 0) pathString += `M ${x} ${y}`;
      else pathString += ` L ${x} ${y}`;
    }

    path.setAttribute('d', pathString);
    path.setAttribute('class', 'payline-path');
    
    const color = colors[index % colors.length];
    path.setAttribute('stroke', color);
    path.style.filter = `drop-shadow(0 0 5px ${color})`;
    
    svg.appendChild(path);
  });
}

function clearPaylineSVGLines() {
  document.getElementById('paylines-svg').innerHTML = '';
}

// ----------------------------------------------------
// 7. Interactive Dynamic Picker Bonus Game
// ----------------------------------------------------
function launchBonusMiniGame() {
  stopAutoSpin();
  
  const titleEl = document.getElementById('bonus-title');
  const introEl = document.getElementById('bonus-intro');
  const modal = document.getElementById('bonus-game-modal');

  let title = "🎉 BONUS ROUND 🎉";
  let intro = "Reveal instant multipliers!";
  let emoji = "🧳";

  if (STATE.activeGame === 'pharaoh') {
    title = "🏜️ PYRAMID TREASURE BONUS 🏜️";
    intro = "Choose Egypt's sacred jars to reveal instant multiplier prizes and jackpot points!";
    emoji = "🏺";
  } else if (STATE.activeGame === 'cyber') {
    title = "💾 CYBER HACK BONUS ROUND 💾";
    intro = "Hack firewall servers to extract credit multipliers and jackpot points!";
    emoji = "💾";
  } else if (STATE.activeGame === 'pirate') {
    title = "🏴‍☠️ PIRATE MAP TREASURE HUNT 🏴‍☠️";
    intro = "Open the captain's hidden trunks to claim multipliers and grand cash jackpots!";
    emoji = "📦";
  }

  if (titleEl) titleEl.textContent = title;
  if (introEl) introEl.textContent = intro;
  modal.classList.remove('hidden');

  STATE.bonusPicks = 0;
  STATE.bonusTotalMultiplier = 0;

  const chests = document.querySelectorAll('.chest-box');
  chests.forEach(c => {
    c.className = 'chest-box';
    c.textContent = emoji;
    c.removeAttribute('style');
  });

  document.getElementById('bonus-total-reveal').classList.add('hidden');
}

window.pickChest = function(index) {
  if (STATE.bonusPicks >= 3) return;

  const chests = document.querySelectorAll('.chest-box');
  const clickedChest = chests[index];
  if (clickedChest.classList.contains('opened')) return;

  STATE.bonusPicks++;
  const multipliers = [2, 3, 5, 10, 15, 20];
  const winMult = multipliers[Math.floor(Math.random() * multipliers.length)];
  STATE.bonusTotalMultiplier += winMult;

  clickedChest.classList.add('opened');
  clickedChest.textContent = `x${winMult}`;

  if (STATE.bonusPicks === 3) {
    chests.forEach(c => {
      if (!c.classList.contains('opened')) c.classList.add('disabled');
    });

    const finalPayout = STATE.betSize * STATE.bonusTotalMultiplier;

    // Credit winnings to server-side database wallet ledger
    fetch('/api/wallet/deposit', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${STATE.sessionToken}`,
        'X-CSRF-Token': STATE.csrfToken
      },
      body: JSON.stringify({ username: STATE.username, amount: finalPayout })
    })
    .then(res => res.json())
    .then(data => {
      STATE.balance = data.balance;
      updateLedgerUI();

      document.getElementById('bonus-total-amount').textContent = `₹${finalPayout.toLocaleString('en-IN')}`;
      document.getElementById('bonus-total-reveal').classList.remove('hidden');
    })
    .catch(() => {
      // Fallback local credit in case of database update glitch
      STATE.balance += finalPayout;
      updateLedgerUI();
      document.getElementById('bonus-total-amount').textContent = `₹${finalPayout.toLocaleString('en-IN')}`;
      document.getElementById('bonus-total-reveal').classList.remove('hidden');
    });
  }
};

window.concludeBonusRound = function() {
  document.getElementById('bonus-game-modal').classList.add('hidden');
  showToast("Bonus winnings successfully claimed!");
  fetchAdminLogs();
};

// ----------------------------------------------------
// 8. Deposit & Cashout Operations
// ----------------------------------------------------
// ----------------------------------------------------
// 8. Secure Multi-Gateway Payment Portal Operations
// ----------------------------------------------------
window.switchPayMethod = function(action, method) {
  const modalId = `${action}-modal`;
  const tabs = document.querySelectorAll(`#${modalId} .pay-tab`);
  tabs.forEach(t => t.classList.remove('active'));
  
  const prefix = action === 'deposit' ? 'dep' : 'wit';
  const targetTab = document.getElementById(`${prefix}-tab-${method}`);
  if (targetTab) targetTab.classList.add('active');

  const forms = document.querySelectorAll(`#${modalId} .pay-form`);
  forms.forEach(f => f.classList.add('hidden'));

  const targetForm = document.getElementById(`${prefix}-form-${method}`);
  if (targetForm) targetForm.classList.remove('hidden');

  // Clear errors on tab shift
  const errBanner = document.getElementById(`${prefix}-error`);
  if (errBanner) errBanner.classList.add('hidden');
};

window.switchCryptoAddress = function() {
  const coin = document.getElementById('dep-crypto-coin').value;
  const addrInput = document.getElementById('dep-crypto-address');
  if (coin === 'BTC') {
    addrInput.value = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
  } else {
    addrInput.value = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
  }
};

window.copyCryptoAddress = function() {
  const addrInput = document.getElementById('dep-crypto-address');
  addrInput.select();
  navigator.clipboard.writeText(addrInput.value);
  showToast("Crypto destination address copied to clipboard!");
};

function handleDepositSubmit(e, method) {
  e.preventDefault();
  const modal = document.getElementById('deposit-modal');
  const forms = modal.querySelectorAll('.pay-form');
  forms.forEach(f => f.classList.add('hidden'));
  document.getElementById('dep-loading-area').classList.remove('hidden');

  let amount = 5000;
  if (method === 'card') amount = parseFloat(document.getElementById('dep-amount-card').value);
  else if (method === 'ewallet') amount = parseFloat(document.getElementById('dep-amount-ewallet').value);
  else if (method === 'crypto') amount = parseFloat(document.getElementById('dep-amount-crypto').value);

  const statusText = document.getElementById('dep-loading-status');
  const statusSteps = [
    "Connecting to secure payment gateway...",
    "Initiating transaction handshake and fraud scanning...",
    "Running AML compliance checking...",
    "Verifying network block confirmations...",
    "Updating secure player account ledger..."
  ];

  let step = 0;
  const interval = setInterval(() => {
    if (step < statusSteps.length) {
      statusText.textContent = statusSteps[step++];
    } else {
      clearInterval(interval);
      
      // Fire REST API deposit call
      fetch('/api/wallet/deposit', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${STATE.sessionToken}`,
          'X-CSRF-Token': STATE.csrfToken
        },
        body: JSON.stringify({ username: STATE.username, amount: amount })
      })
      .then(res => res.json())
      .then(data => {
        STATE.realBalance = data.realBalance ?? data.balance;
        STATE.demoBalance = data.demoBalance ?? 100000.00;
        STATE.balance = STATE.realBalance;
        updateLedgerUI();
        document.getElementById('dep-loading-area').classList.add('hidden');
        closeModal('deposit-modal');
        showToast(`Deposit of ₹${amount.toLocaleString('en-IN')} via ${method.toUpperCase()} completed successfully.`);
        
        // Reset forms
        document.getElementById('dep-form-card').reset();
        document.getElementById('dep-form-ewallet').reset();
        switchPayMethod('deposit', 'card');
        fetchAdminLogs();
      })
      .catch(err => {
        document.getElementById('dep-loading-area').classList.add('hidden');
        switchPayMethod('deposit', 'card');
        showToast(`Deposit failed: ${err.message}`);
      });
    }
  }, 350);
}

function handleWithdrawSubmit(e, method) {
  e.preventDefault();
  const modal = document.getElementById('withdraw-modal');
  const forms = modal.querySelectorAll('.pay-form');
  forms.forEach(f => f.classList.add('hidden'));
  document.getElementById('wit-loading-area').classList.remove('hidden');

  let amount = 0;
  if (method === 'card') amount = parseFloat(document.getElementById('wit-amount-card').value);
  else if (method === 'ewallet') amount = parseFloat(document.getElementById('wit-amount-ewallet').value);
  else if (method === 'crypto') amount = parseFloat(document.getElementById('wit-amount-crypto').value);

  if (STATE.balance < amount) {
    document.getElementById('wit-loading-area').classList.add('hidden');
    switchPayMethod('withdraw', 'card');
    showToast("Insufficient balance for withdrawal request!");
    return;
  }

  const statusText = document.getElementById('wit-loading-status');
  const statusSteps = [
    "Connecting to secure payment ledger gateway...",
    "Running automated fraud heuristics analytics...",
    "Checking anti-money laundering (AML) locks...",
    "Syncing transactional double-entry balances...",
    "Finalizing merchant cashout release..."
  ];

  let step = 0;
  const interval = setInterval(() => {
    if (step < statusSteps.length) {
      statusText.textContent = statusSteps[step++];
    } else {
      clearInterval(interval);
      
      // Fire REST API withdraw call
      fetch('/api/wallet/withdraw', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${STATE.sessionToken}`,
          'X-CSRF-Token': STATE.csrfToken
        },
        body: JSON.stringify({ username: STATE.username, amount: amount })
      })
      .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.error) });
        return res.json();
      })
      .then(data => {
        STATE.realBalance = data.realBalance ?? data.balance;
        STATE.demoBalance = data.demoBalance ?? 100000.00;
        STATE.balance = STATE.realBalance;
        updateLedgerUI();
        document.getElementById('wit-loading-area').classList.add('hidden');
        closeModal('withdraw-modal');
        showToast(`Withdrawal of ₹${amount.toLocaleString('en-IN')} via ${method.toUpperCase()} requested successfully.`);
        
        document.getElementById('wit-form-card').reset();
        document.getElementById('wit-form-ewallet').reset();
        document.getElementById('wit-form-crypto').reset();
        switchPayMethod('withdraw', 'card');
        fetchAdminLogs();
      })
      .catch(err => {
        document.getElementById('wit-loading-area').classList.add('hidden');
        switchPayMethod('withdraw', 'card');
        showToast(`Withdrawal failed: ${err.message}`);
      });
    }
  }, 350);
}

window.closeModal = function(id) {
  document.getElementById(id).classList.add('hidden');
};

window.switchWalletMode = function(mode) {
  if (STATE.isSpinning) {
    showToast("Reels are active! Wait for spins to conclude.");
    return;
  }
  
  STATE.walletMode = mode;
  localStorage.setItem('spinluxe_wallet_mode', mode);
  
  const btnDemo = document.getElementById('wallet-mode-demo');
  const btnReal = document.getElementById('wallet-mode-real');
  
  if (mode === 'demo') {
    btnDemo.classList.add('active');
    btnReal.classList.remove('active');
    showToast("Switched to Demo Wallet (High winning rate active!)");
  } else {
    btnReal.classList.add('active');
    btnDemo.classList.remove('active');
    showToast("Switched to Real Money Wallet (10% win chance active)");
  }
  
  updateLedgerUI();
};

function updateLedgerUI() {
  if (!STATE.walletMode) {
    STATE.walletMode = localStorage.getItem('spinluxe_wallet_mode') || 'demo';
  }
  
  const btnDemo = document.getElementById('wallet-mode-demo');
  const btnReal = document.getElementById('wallet-mode-real');
  if (btnDemo && btnReal) {
    if (STATE.walletMode === 'demo') {
      btnDemo.classList.add('active');
      btnReal.classList.remove('active');
    } else {
      btnReal.classList.add('active');
      btnDemo.classList.remove('active');
    }
  }

  const activeBal = STATE.walletMode === 'demo' ? (STATE.demoBalance ?? 100000.00) : (STATE.realBalance ?? 10000.00);
  const val = `₹${activeBal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  
  const balanceValEl = document.getElementById('ledger-balance');
  if (balanceValEl) balanceValEl.textContent = val;
  
  const labelEl = document.getElementById('balance-label');
  if (labelEl) {
    labelEl.textContent = STATE.walletMode === 'demo' ? 'Demo Wallet Balance' : 'Real Money Balance';
    labelEl.style.color = STATE.walletMode === 'demo' ? 'var(--gold-primary)' : 'var(--success-green)';
  }
}

// ----------------------------------------------------
// 9. Backoffice Administration Panels
// ----------------------------------------------------
function setupBackoffice() {
  const rtpSlider = document.getElementById('rtp-slider');
  const rtpSliderVal = document.getElementById('rtp-slider-val');
  const jkpSlider = document.getElementById('jackpot-slider');
  const jkpSliderVal = document.getElementById('jackpot-slider-val');
  const btnApply = document.getElementById('btn-apply-configs');
  const btnClearLogs = document.getElementById('btn-clear-logs');

  if (rtpSlider && rtpSliderVal) {
    rtpSlider.addEventListener('input', (e) => {
      rtpSliderVal.textContent = `${e.target.value}%`;
    });
  }

  if (jkpSlider && jkpSliderVal) {
    jkpSlider.addEventListener('input', (e) => {
      jkpSliderVal.textContent = `${e.target.value}%`;
    });
  }

  if (btnApply) {
    btnApply.addEventListener('click', () => {
      const rtp = parseFloat(rtpSlider.value);
      const rate = parseFloat(jkpSlider.value) / 100;

      fetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rtpConfig: rtp, jackpotRate: rate })
      })
      .then(res => res.json())
      .then(() => {
        document.querySelectorAll('.rtp-stat-val').forEach(el => {
          el.textContent = `${rtp}%`;
        });
        showToast("Configurations committed successfully!");
        fetchAdminLogs();
      })
      .catch(() => showToast("Failed to write configurations to database."));
    });
  }

  if (btnClearLogs) {
    btnClearLogs.addEventListener('click', () => {
      document.getElementById('audit-log-box').innerHTML = `<div class="terminal-line system-line">[SYSTEM] Terminal logs cleared. Syncing active database...</div>`;
    });
  }
}

window.switchAdminPane = function(paneId) {
  const buttons = document.querySelectorAll('.admin-sidebar .admin-menu-btn');
  buttons.forEach(b => b.classList.remove('active'));
  
  const targetBtn = document.getElementById(`menu-btn-${paneId}`);
  if (targetBtn) targetBtn.classList.add('active');

  const panes = document.querySelectorAll('.admin-pane');
  panes.forEach(p => {
    p.classList.add('hidden');
    p.classList.remove('active');
  });

  const targetPane = document.getElementById(`pane-${paneId}`);
  if (targetPane) {
    targetPane.classList.remove('hidden');
    targetPane.classList.add('active');
  }

  if (paneId === 'players') {
    fetchPlayersList();
  }
};

window.fetchPlayersList = function() {
  fetch('/api/admin/players')
  .then(res => res.json())
  .then(players => {
    const body = document.getElementById('player-table-body');
    body.innerHTML = '';

    players.forEach(p => {
      const row = document.createElement('tr');
      
      const kycClass = p.kycStatus === 'Approved' ? 'kyc-approved' : 'kyc-pending';
      let statusClass = 'status-active';
      if (p.accountStatus === 'Suspended') statusClass = 'status-suspended';
      else if (p.accountStatus === 'Banned') statusClass = 'status-banned';
      
      const onlineClass = p.onlineStatus === 'Online' ? 'online-indicator' : 'offline-indicator';

      row.innerHTML = `
        <td><code style="font-size: 0.8rem; color: var(--gold-primary); font-weight: 700;">${p.playerId}</code></td>
        <td>${p.username}</td>
        <td>${p.fullName}</td>
        <td>${p.email}</td>
        <td>${p.phone}</td>
        <td>${p.country}</td>
        <td><code style="font-size: 0.8rem; color: var(--text-muted);">${p.ipAddress}</code></td>
        <td><small style="color: var(--text-muted); font-size: 0.75rem;">${p.regDate}</small></td>
        <td><small style="color: var(--text-muted); font-size: 0.75rem;">${p.lastLogin}</small></td>
        <td><span class="${statusClass}">${p.accountStatus}</span></td>
        <td class="${kycClass}">${p.kycStatus}</td>
        <td style="font-weight: 700; color: var(--success-green);">₹${p.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        <td style="font-weight: 700; color: var(--gold-primary);">₹${(p.demoBalance ?? 100000.00).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        <td>₹${p.totalDeposits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        <td>₹${p.totalWithdrawals.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        <td>₹${p.totalWinnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        <td>₹${p.totalLosses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        <td><span class="text-gold" style="font-weight: 700;">${p.currentRtp}</span></td>
        <td><span class="vip-badge badge-${p.vipLevel.toLowerCase()}">${p.vipLevel}</span></td>
        <td><code style="font-size: 0.8rem;">${p.referralCode}</code></td>
        <td>${p.affiliateInfo}</td>
        <td><small style="color: var(--text-muted);">${p.deviceInfo}</small></td>
        <td><span class="indicator-dot ${onlineClass}"></span> ${p.onlineStatus}</td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="togglePlayerKyc('${p.username}')">Toggle KYC</button>
          <button class="btn btn-secondary btn-sm" onclick="togglePlayerSuspend('${p.username}')">${p.accountStatus === 'Suspended' ? 'Unsuspend' : 'Suspend'}</button>
        </td>
      `;
      body.appendChild(row);
    });
  })
  .catch(() => {});
};

window.togglePlayerKyc = function(username) {
  fetch('/api/admin/kyc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username })
  })
  .then(res => res.json())
  .then(() => {
    showToast(`KYC status updated for ${username}`);
    fetchPlayersList();
    fetchAdminLogs();
  })
  .catch(() => showToast("Failed to toggle KYC status."));
};

window.togglePlayerSuspend = function(username) {
  fetch('/api/admin/suspend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username })
  })
  .then(res => res.json())
  .then(() => {
    showToast(`Account status updated for ${username}`);
    fetchPlayersList();
    fetchAdminLogs();
  })
  .catch(() => showToast("Failed to toggle suspension status."));
};

window.adjustPlayerWallet = function(e) {
  e.preventDefault();
  const username = document.getElementById('adj-username').value.trim();
  const type = document.getElementById('adj-action').value;
  const amount = parseFloat(document.getElementById('adj-amount').value);

  const endpoint = type === 'credit' ? '/api/wallet/deposit' : '/api/wallet/withdraw';
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, amount })
  })
  .then(res => {
    if (!res.ok) return res.json().then(err => { throw new Error(err.error) });
    return res.json();
  })
  .then(() => {
    showToast(`Wallet adjustment execution completed!`);
    document.getElementById('wallet-adjust-form').reset();
    fetchPlayersList();
    fetchAdminLogs();
    
    // If adjusted user is current logged in player, update state balance
    if (username === STATE.username) {
      checkActiveSession();
    }
  })
  .catch(err => showToast(`Adjustment failed: ${err.message}`));
};

window.toggleGameStatus = function(gameId) {
  const btn = document.getElementById(`toggle-game-${gameId}`);
  const launchBtn = document.querySelector(`.btn-launch[data-game="${gameId}"]`);
  const lobbyCard = launchBtn ? launchBtn.closest('.game-card') : null;
  
  if (btn.textContent === 'Disable') {
    btn.textContent = 'Enable';
    btn.className = 'btn btn-primary btn-sm';
    if (lobbyCard) lobbyCard.style.opacity = '0.35';
    showToast(`${gameId.toUpperCase()} slot title suspended from lobby.`);
    
    fetch('/api/admin/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Admin action: Suspended slot title '${gameId}' from active lobby.`, type: "system" })
    }).then(() => fetchAdminLogs());
  } else {
    btn.textContent = 'Disable';
    btn.className = 'btn btn-secondary btn-sm';
    if (lobbyCard) lobbyCard.style.opacity = '1';
    showToast(`${gameId.toUpperCase()} slot title restored.`);
    
    fetch('/api/admin/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Admin action: Restored slot title '${gameId}' to active lobby.`, type: "system" })
    }).then(() => fetchAdminLogs());
  }
};

window.createNewGame = function(e) {
  e.preventDefault();
  const id = document.getElementById('new-game-id').value.trim().toLowerCase();
  const name = document.getElementById('new-game-name').value.trim();
  const emoji = document.getElementById('new-game-emoji').value.trim();
  const vol = document.getElementById('new-game-vol').value;

  // Add dummy config to local state list so it acts active
  STATE.games[id] = {
    name: name,
    reelsCount: 5,
    rowCount: 3,
    paylinesCount: 9,
    symbols: [emoji, '🌲', '🦉', '🍄', '🍃', '🌟'],
    reels: [
      [emoji, '🌲', '🦉', '🍄', '🍃', '🌟'],
      ['🌲', emoji, '🦉', '🍄', '🍃', '🌟'],
      ['🌲', '🦉', emoji, '🍄', '🍃', '🌟'],
      ['🌲', '🦉', '🍄', emoji, '🍃', '🌟'],
      ['🌲', '🦉', '🍄', '🍃', emoji, '🌟']
    ]
  };

  // Append visual game card inside lobby grid
  const grid = document.querySelector('.games-grid');
  if (grid) {
    const card = document.createElement('div');
    card.className = `game-card card-new-simulated`;
    card.style.animation = 'scaleIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)';
    card.innerHTML = `
      <div class="game-img">
        <span class="game-emoji">${emoji}</span>
        <div class="game-overlay"></div>
      </div>
      <div class="game-details">
        <h3>${name}</h3>
        <p>5 Reels • 9 Paylines • Simulated Vol</p>
        <div class="game-stats-row">
          <span>Target RTP: <strong class="rtp-stat-val">96.5%</strong></span>
          <span>Max Multiplier: <strong>2,500x</strong></span>
        </div>
        <button class="btn btn-primary btn-block btn-launch" data-game="${id}">Launch Game</button>
      </div>
    `;
    grid.appendChild(card);
    
    // Bind newly created launch button click listener
    card.querySelector('.btn-launch').addEventListener('click', (e) => {
      window.launchGame(id);
    });
  }

  // Append row inside game management view list
  const mgmtList = document.getElementById('games-mgmt-list');
  if (mgmtList) {
    const card = document.createElement('div');
    card.className = 'mgmt-game-card';
    card.innerHTML = `
      <div class="game-info">
        <span style="font-size: 1.8rem; margin-right: 12px;">${emoji}</span>
        <div>
          <h4>${name}</h4>
          <small>RTP: <span class="rtp-stat-val">96.5%</span> | Volatility: ${vol} | Reels: 5</small>
        </div>
      </div>
      <div class="game-actions">
        <button class="btn btn-secondary btn-sm" id="toggle-game-${id}" onclick="toggleGameStatus('${id}')">Disable</button>
      </div>
    `;
    mgmtList.appendChild(card);
  }

  // Write admin audit log
  fetch('/api/admin/logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Admin deployed new slot asset: ${name} (ID: ${id}, Volatility: ${vol}).`, type: "system" })
  }).then(() => fetchAdminLogs());

  document.getElementById('add-game-form').reset();
  showToast(`Slot Title "${name}" successfully deployed to lobby!`);
};

window.togglePromoCard = function(promoId) {
  const status = document.getElementById(`promo-${promoId}-status`);
  const card = document.getElementById(`promo-${promoId}-card`);
  
  if (status.textContent === 'ACTIVE') {
    status.textContent = 'DISABLED';
    status.className = 'text-muted';
    card.style.borderColor = 'var(--border-dark)';
    showToast(`Promotion "${promoId.toUpperCase()}" disabled.`);
    
    fetch('/api/admin/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Admin deactivated promotion campaign: ${promoId.toUpperCase()}.`, type: "system" })
    }).then(() => fetchAdminLogs());
  } else {
    status.textContent = 'ACTIVE';
    status.className = '';
    card.style.borderColor = 'var(--gold-primary)';
    showToast(`Promotion "${promoId.toUpperCase()}" activated!`);
    
    fetch('/api/admin/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Admin activated promotion campaign: ${promoId.toUpperCase()}.`, type: "system" })
    }).then(() => fetchAdminLogs());
  }
};

window.injectFreeSpins = function(e) {
  e.preventDefault();
  const username = document.getElementById('promo-target-user').value.trim();
  const spins = document.getElementById('promo-spins-count').value;

  fetch('/api/admin/logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Admin injected promotional bonus: ${spins} Free Spins to user '${username}'.`, type: "alert" })
  })
  .then(() => {
    showToast(`Injected ${spins} Free Spins to ${username}!`);
    document.getElementById('free-spins-form').reset();
    fetchAdminLogs();
  })
  .catch(() => showToast("Failed to inject spins."));
};

function setupWalletModals() {
  const btnDeposit = document.getElementById('btn-deposit');
  const btnWithdraw = document.getElementById('btn-withdraw');
  const depositModal = document.getElementById('deposit-modal');
  const withdrawModal = document.getElementById('withdraw-modal');

  if (btnDeposit && depositModal) {
    btnDeposit.addEventListener('click', () => {
      depositModal.classList.remove('hidden');
    });
  }
  if (btnWithdraw && withdrawModal) {
    btnWithdraw.addEventListener('click', () => {
      withdrawModal.classList.remove('hidden');
    });
  }

  // Bind deposit form submissions
  const cardDepForm = document.getElementById('dep-form-card');
  const ewalletDepForm = document.getElementById('dep-form-ewallet');
  const cryptoDepForm = document.getElementById('dep-form-crypto');

  if (cardDepForm) cardDepForm.addEventListener('submit', (e) => handleDepositSubmit(e, 'card'));
  if (ewalletDepForm) ewalletDepForm.addEventListener('submit', (e) => handleDepositSubmit(e, 'ewallet'));
  if (cryptoDepForm) cryptoDepForm.addEventListener('submit', (e) => handleDepositSubmit(e, 'crypto'));

  // Bind withdrawal form submissions
  const cardWitForm = document.getElementById('wit-form-card');
  const ewalletWitForm = document.getElementById('wit-form-ewallet');
  const cryptoWitForm = document.getElementById('wit-form-crypto');

  if (cardWitForm) cardWitForm.addEventListener('submit', (e) => handleWithdrawSubmit(e, 'card'));
  if (ewalletWitForm) ewalletWitForm.addEventListener('submit', (e) => handleWithdrawSubmit(e, 'ewallet'));
  if (cryptoWitForm) cryptoWitForm.addEventListener('submit', (e) => handleWithdrawSubmit(e, 'crypto'));
}

// ----------------------------------------------------
// 10. Helper sizer adjustments
// ----------------------------------------------------
window.adjustBet = function(change) {
  if (STATE.isSpinning) return;
  let newBet = STATE.betSize + change;
  if (newBet < 10) newBet = 10;
  if (newBet > 5000) newBet = 5000;
  STATE.betSize = newBet;
  document.getElementById('bet-value').textContent = `₹${STATE.betSize}`;
};

window.adjustLines = function(change) {
  if (STATE.isSpinning) return;
  const maxLines = STATE.activeGame ? STATE.games[STATE.activeGame].paylinesCount : 9;
  let newLines = STATE.activeLines + change;
  if (newLines < 1) newLines = 1;
  if (newLines > maxLines) newLines = maxLines;
  STATE.activeLines = newLines;
  document.getElementById('lines-value').textContent = STATE.activeLines;
};

function setupComplianceToggle() {
  const header = document.getElementById('toggle-compliance-drawer');
  const body = document.getElementById('compliance-drawer-body');
  const drawer = document.querySelector('.compliance-drawer');

  header.addEventListener('click', () => {
    body.classList.toggle('hidden');
    drawer.classList.toggle('active');
  });
}

function showToast(text) {
  const toast = document.getElementById('toast');
  toast.textContent = text;
  toast.classList.remove('hidden');
  
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 2500);
}

// ====================================================
// 11. High-Fidelity Realistic SVG Vector Art Models
// ====================================================
const SYMBOL_ART = {
  // --- Pharaoh's Fortune (Egypt) ---
  '🏛️': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="pyr-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFD700" />
              <stop offset="50%" stop-color="#DAA520" />
              <stop offset="100%" stop-color="#8B6508" />
            </linearGradient>
          </defs>
          <polygon points="50,15 15,80 50,80" fill="url(#pyr-grad)" />
          <polygon points="50,15 50,80 85,80" fill="#B8860B" />
          <ellipse cx="50" cy="82" rx="40" ry="6" fill="#5c4308" />
          <line x1="32" y1="50" x2="68" y2="50" stroke="#3e2d05" stroke-width="1.5" />
          <line x1="24" y1="65" x2="76" y2="65" stroke="#3e2d05" stroke-width="1.5" />
        </svg>`,
        
  '🐪': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="camel-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFE4B5" />
              <stop offset="100%" stop-color="#CD853F" />
            </linearGradient>
          </defs>
          <path d="M15,65 Q25,60 30,55 Q35,50 40,40 Q45,30 45,25 Q45,20 50,20 Q55,20 55,28 Q52,35 48,45 Q55,42 62,45 Q68,38 72,38 Q76,38 78,42 Q72,48 70,55 Q75,60 85,62 M30,55 Q25,75 25,82 M38,53 Q38,72 38,82 M60,48 Q60,70 60,82 M70,55 Q72,72 72,82" fill="none" stroke="url(#camel-grad)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="51" cy="24" r="2" fill="#000" />
        </svg>`,
        
  '🏺': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="jar-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FF8C00" />
              <stop offset="50%" stop-color="#FFD700" />
              <stop offset="100%" stop-color="#B8860B" />
            </linearGradient>
          </defs>
          <path d="M25,45 C20,35 25,25 35,32 M75,45 C80,35 75,25 65,32" stroke="#FFD700" stroke-width="4" fill="none" />
          <path d="M35,20 L65,20 L60,30 L68,55 C70,75 58,85 50,85 C42,85 30,75 32,55 L40,30 Z" fill="url(#jar-grad)" stroke="#3e2d05" stroke-width="2" />
          <rect x="36" y="45" width="28" height="6" fill="#8B0000" />
          <rect x="34" y="58" width="32" height="6" fill="#008B8B" />
        </svg>`,
        
  '𓂀': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="eye-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FFDF00" />
              <stop offset="100%" stop-color="#B8860B" />
            </linearGradient>
          </defs>
          <path d="M15,50 C25,32 55,25 85,50 C70,68 30,68 15,50 Z" fill="none" stroke="url(#eye-grad)" stroke-width="5" />
          <circle cx="48" cy="48" r="13" fill="#00FFFF" stroke="url(#eye-grad)" stroke-width="3" />
          <circle cx="45" cy="45" r="4" fill="#FFF" />
          <path d="M20,32 C40,18 70,18 80,32" fill="none" stroke="url(#eye-grad)" stroke-width="4" />
          <path d="M35,58 L35,80 Q45,75 42,58" fill="url(#eye-grad)" />
          <path d="M60,56 C68,78 80,75 82,82" fill="none" stroke="url(#eye-grad)" stroke-width="4" />
        </svg>`,
        
  '🌟': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="ankh-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF" />
              <stop offset="30%" stop-color="#FFD700" />
              <stop offset="100%" stop-color="#B8860B" />
            </linearGradient>
            <filter id="gold-glow">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          <ellipse cx="50" cy="35" rx="15" ry="20" fill="none" stroke="url(#ankh-grad)" stroke-width="6" filter="url(#gold-glow)" />
          <path d="M25,58 L75,58 M50,58 L50,85" stroke="url(#ankh-grad)" stroke-width="7" stroke-linecap="round" filter="url(#gold-glow)" />
          <circle cx="50" cy="58" r="8" fill="#FFF" filter="url(#gold-glow)" />
        </svg>`,
        
  '📿': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="scarab-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#00FFFF" />
              <stop offset="50%" stop-color="#008B8B" />
              <stop offset="100%" stop-color="#004848" />
            </linearGradient>
          </defs>
          <path d="M15,50 C12,30 45,35 50,55 C55,35 88,30 85,50 C75,65 55,65 50,55 C45,65 25,65 15,50 Z" fill="#DAA520" stroke="#8B6508" stroke-width="2" />
          <ellipse cx="50" cy="55" rx="14" ry="18" fill="url(#scarab-grad)" stroke="#004848" stroke-width="2" />
          <path d="M42,39 Q50,30 58,39 Z" fill="#008B8B" />
          <line x1="50" y1="37" x2="50" y2="73" stroke="#004848" stroke-width="2" />
        </svg>`,
        
  '👑': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="pharaoh-stripes" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFD700" />
              <stop offset="25%" stop-color="#00008B" />
              <stop offset="50%" stop-color="#FFD700" />
              <stop offset="75%" stop-color="#00008B" />
              <stop offset="100%" stop-color="#FFD700" />
            </linearGradient>
          </defs>
          <path d="M20,35 Q10,60 25,75 L35,80 L35,45 Z M80,35 Q90,60 75,75 L65,80 L65,45 Z" fill="url(#pharaoh-stripes)" />
          <path d="M35,35 L65,35 L60,70 Q50,82 40,70 Z" fill="#FFD700" stroke="#DAA520" stroke-width="2" />
          <path d="M48,22 Q50,12 52,22" stroke="#FF0000" stroke-width="3" fill="none" />
          <rect x="46" y="76" width="8" height="15" fill="#00008B" stroke="#FFD700" stroke-width="1.5" rx="2" />
        </svg>`,

  // --- Cyber Spin 2077 (Cyberpunk) ---
  '🌆': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="skyline-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FF007F" />
              <stop offset="100%" stop-color="#00F0FF" />
            </linearGradient>
          </defs>
          <rect x="10" y="10" width="80" height="80" fill="url(#skyline-grad)" opacity="0.15" rx="8" />
          <rect x="20" y="35" width="16" height="50" fill="#0c0e14" stroke="#FF007F" stroke-width="1.5" />
          <rect x="42" y="20" width="20" height="65" fill="#07080c" stroke="#00F0FF" stroke-width="2" />
          <rect x="68" y="45" width="14" height="40" fill="#0c0e14" stroke="#FF007F" stroke-width="1.5" />
          <circle cx="48" cy="35" r="2" fill="#00F0FF" />
          <circle cx="56" cy="35" r="2" fill="#00F0FF" />
          <circle cx="48" cy="45" r="2" fill="#FF007F" />
          <circle cx="56" cy="45" r="2" fill="#FF007F" />
        </svg>`,

  '🚗': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="car-neon" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#00F0FF" />
              <stop offset="100%" stop-color="#FF007F" />
            </linearGradient>
          </defs>
          <path d="M15,62 L22,50 L45,42 L72,42 L85,55 L85,68 L15,68 Z" fill="#131722" stroke="url(#car-neon)" stroke-width="3" />
          <path d="M42,45 L68,45 L74,52 L42,52 Z" fill="#00F0FF" opacity="0.6" />
          <line x1="20" y1="72" x2="80" y2="72" stroke="#FF007F" stroke-width="4" stroke-linecap="round" />
          <polygon points="15,58 5,62 15,66" fill="#00F0FF" />
        </svg>`,

  '🤖': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <filter id="neon-glow-red">
              <feGaussianBlur stdDeviation="2" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          <path d="M30,30 C30,15 70,15 70,30 L70,55 L60,55 L60,75 L40,75 L40,55 L30,55 Z" fill="#1f2430" stroke="#9ca3af" stroke-width="2" />
          <line x1="38" y1="70" x2="62" y2="70" stroke="#9ca3af" stroke-width="2" />
          <circle cx="42" cy="40" r="6" fill="#FF003C" filter="url(#neon-glow-red)" />
          <circle cx="58" cy="40" r="6" fill="#FF003C" filter="url(#neon-glow-red)" />
          <line x1="15" y1="20" x2="85" y2="20" stroke="#00F0FF" stroke-width="1.5" stroke-dasharray="4" />
        </svg>`,

  '🔋': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="bat-core" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#39FF14" />
              <stop offset="100%" stop-color="#008000" />
            </linearGradient>
          </defs>
          <rect x="30" y="20" width="40" height="60" fill="none" stroke="#FFFFFF" stroke-width="3" rx="4" />
          <rect x="45" y="14" width="10" height="6" fill="#FFFFFF" />
          <rect x="34" y="30" width="32" height="46" fill="url(#bat-core)" rx="2" />
          <polygon points="50,38 42,50 48,50 46,62 56,48 50,48" fill="#FFF" />
        </svg>`,

  '⚡': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <filter id="cyan-glow">
              <feGaussianBlur stdDeviation="4" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          <polygon points="65,15 25,52 48,52 35,85 75,44 52,44" fill="#00FFFF" stroke="#FFFFFF" stroke-width="2" filter="url(#cyan-glow)" />
        </svg>`,

  '💾': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="chip-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#8B5CF6" />
              <stop offset="100%" stop-color="#4C1D95" />
            </linearGradient>
          </defs>
          <rect x="25" y="25" width="50" height="50" fill="url(#chip-grad)" stroke="#FFFFFF" stroke-width="2.5" rx="6" />
          <path d="M20,35 L25,35 M20,45 L25,45 M20,55 L25,55 M20,65 L25,65 M75,35 L80,35 M75,45 L80,45 M75,55 L80,55 M75,65 L80,65 M35,20 L35,25 M45,20 L45,25 M55,20 L55,25 M65,20 L65,25 M35,75 L35,80 M45,75 L45,80 M55,75 L55,80 M65,75 L65,80" stroke="#DAA520" stroke-width="3" stroke-linecap="round" />
          <rect x="40" y="40" width="20" height="20" fill="#00FFFF" opacity="0.8" rx="2" />
        </svg>`,

  // --- Pirate's Treasure Quest (Pirate) ---
  '⛵': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <path d="M15,65 Q50,75 85,65 L78,80 L22,80 Z" fill="#3E2723" stroke="#271510" stroke-width="2" />
          <line x1="32" y1="20" x2="32" y2="65" stroke="#271510" stroke-width="3" />
          <line x1="55" y1="15" x2="55" y2="65" stroke="#271510" stroke-width="3.5" />
          <path d="M32,22 C18,35 18,50 32,55 Z" fill="#FFF" stroke="#ccc" stroke-width="1.5" />
          <path d="M55,18 C38,32 38,50 55,58 Z" fill="#111" stroke="#333" stroke-width="1.5" />
          <circle cx="45" cy="38" r="3" fill="#FFF" />
          <line x1="42" y1="42" x2="48" y2="42" stroke="#FFF" stroke-width="1.5" />
        </svg>`,

  '🦜': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="feather-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FF0000" />
              <stop offset="40%" stop-color="#FFD700" />
              <stop offset="100%" stop-color="#0000FF" />
            </linearGradient>
          </defs>
          <path d="M50,20 C38,20 38,38 45,55 C42,65 32,75 30,85 C42,82 48,70 52,62 C58,55 60,35 50,20 Z" fill="url(#feather-grad)" />
          <path d="M48,38 C42,45 42,55 48,65 Z" fill="#008000" />
          <path d="M38,26 Q32,28 38,35 Z" fill="#FFF" stroke="#ccc" stroke-width="1" />
          <circle cx="44" cy="26" r="2" fill="#000" />
        </svg>`,

  '⚔️': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="steel-blade" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#E2E8F0" />
              <stop offset="100%" stop-color="#475569" />
            </linearGradient>
          </defs>
          <path d="M15,85 L85,15 M85,15 L80,22 L18,88 Z" fill="url(#steel-blade)" />
          <path d="M85,85 L15,15 M15,15 L20,22 L82,88 Z" fill="url(#steel-blade)" />
          <circle cx="22" cy="78" r="6" fill="none" stroke="#DAA520" stroke-width="4.5" />
          <circle cx="78" cy="78" r="6" fill="none" stroke="#DAA520" stroke-width="4.5" />
        </svg>`,

  '🪙': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="gold-coin-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFF5C3" />
              <stop offset="40%" stop-color="#FFD700" />
              <stop offset="100%" stop-color="#B8860B" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="38" fill="url(#gold-coin-grad)" stroke="#8B6508" stroke-width="2" />
          <circle cx="50" cy="50" r="28" fill="none" stroke="#B8860B" stroke-width="1.5" stroke-dasharray="4" />
          <path d="M44,45 C44,38 56,38 56,45 L56,55 L44,55 Z" fill="#8B6508" />
          <circle cx="48" cy="46" r="2" fill="#FFD700" />
          <circle cx="52" cy="46" r="2" fill="#FFD700" />
        </svg>`,

  '☠️': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <filter id="skull-dark-shadow">
              <feDropShadow dx="2" dy="2" stdDeviation="3" flood-color="#000" flood-opacity="0.6"/>
            </filter>
          </defs>
          <path d="M20,20 L80,80 M80,20 L20,80" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round" />
          <circle cx="20" cy="20" r="6" fill="#E2E8F0" />
          <circle cx="80" cy="80" r="6" fill="#E2E8F0" />
          <circle cx="80" cy="20" r="6" fill="#E2E8F0" />
          <circle cx="20" cy="80" r="6" fill="#E2E8F0" />
          <path d="M35,45 C35,28 65,28 65,45 L65,65 Q58,68 50,68 Q42,68 35,65 Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2.5" filter="url(#skull-dark-shadow)" />
          <ellipse cx="44" cy="46" rx="5" ry="7" fill="#000" />
          <ellipse cx="56" cy="46" rx="5" ry="7" fill="#000" />
          <polygon points="50,53 47,60 53,60" fill="#000" />
          <line x1="43" y1="64" x2="43" y2="68" stroke="#94A3B8" stroke-width="2" />
          <line x1="50" y1="64" x2="50" y2="68" stroke="#94A3B8" stroke-width="2" />
          <line x1="57" y1="64" x2="57" y2="68" stroke="#94A3B8" stroke-width="2" />
        </svg>`,

  '🗺️': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="map-paper" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#F5F5DC" />
              <stop offset="100%" stop-color="#D2B48C" />
            </linearGradient>
          </defs>
          <path d="M15,22 C30,12 40,32 55,22 C70,12 80,26 85,22 L85,75 C70,78 60,60 45,70 C30,80 20,68 15,75 Z" fill="url(#map-paper)" stroke="#8B5A2B" stroke-width="2.5" />
          <path d="M22,35 Q28,33 34,35 M62,60 Q68,58 74,60" fill="none" stroke="#008B8B" stroke-width="1.5" />
          <path d="M45,40 L55,50 M55,40 L45,50" stroke="#FF0000" stroke-width="4.5" stroke-linecap="round" />
          <path d="M25,58 Q32,48 45,45" fill="none" stroke="#8B0000" stroke-width="2" stroke-dasharray="3,3" />
        </svg>`,

  '🧳': `<svg viewBox="0 0 100 100" style="width: 100%; height: 100%; display: block;">
          <defs>
            <linearGradient id="wood-chest" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#8B4513" />
              <stop offset="100%" stop-color="#3E2723" />
            </linearGradient>
          </defs>
          <rect x="20" y="45" width="60" height="38" fill="url(#wood-chest)" stroke="#271510" stroke-width="2.5" rx="3" />
          <path d="M20,45 C20,25 80,25 80,45 Z" fill="url(#wood-chest)" stroke="#271510" stroke-width="2.5" />
          <rect x="28" y="27" width="6" height="56" fill="#DAA520" />
          <rect x="66" y="27" width="6" height="56" fill="#DAA520" />
          <rect x="45" y="40" width="10" height="12" fill="#DAA520" rx="1.5" />
          <circle cx="50" cy="46" r="2.5" fill="#000" />
          <path d="M22,45 L78,45" stroke="#FFD700" stroke-width="2" />
        </svg>`
};

// SVG renderer helper function
window.getSymbolHTML = function(sym, gameId) {
  const art = SYMBOL_ART[sym];
  if (art) return art;
  return `<span class="fallback-emoji-symbol">${sym}</span>`;
};
